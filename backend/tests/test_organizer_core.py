"""Saved behavior through the native organizer interface; no personal data/network."""
import asyncio
import json
import sqlite3

import httpx
import pytest

from backend.app.features.organizer.providers import ConfiguredProviders, ProviderFailure
from backend.app.features.organizer.service import InputError, Organizer, Upload
from backend.app.features.organizer.store import Store, empty_workspace


class FixtureProviders:
    configured = True

    def __init__(self):
        self.failure = None
        self.analysis = {"items": [], "links": []}
        self.calls = 0

    async def transcribe(self, file, name):
        self.calls += 1
        if self.failure:
            raise self.failure
        return {"text": "I chose to build a garden. தண்ணீர் தேவை.", "segments": [{"text": "I chose to build a garden.", "start": 0, "end": 4}]}

    async def analyze(self, sources, context, items, mode, feedback, topics):
        if self.failure:
            raise self.failure
        return self.analysis


def test_existing_singleton_contract_survives_open_and_rollback(tmp_path):
    directory = tmp_path / "saved"
    directory.mkdir()
    state = empty_workspace()
    state.update(revision=19, baseline={"ready": True, "markedAt": "2026-10-01"})
    state["sources"].append(dict(id="legacy-id", title="Original", type="journal", origin="historical", text="Saved Tamil தமிழ்",
                            digest="original-digest", createdAt="2026-10-01", segments=[], status="ready", sourceVersion=1))
    db = sqlite3.connect(directory / "workspace.sqlite")
    db.execute("CREATE TABLE workspace(id INTEGER PRIMARY KEY CHECK(id=1),content TEXT NOT NULL)")
    db.execute("INSERT INTO workspace VALUES(1,?)", (json.dumps(state),))
    db.commit()
    db.close()
    store = Store(directory)
    Organizer(store, FixtureProviders())
    assert store.read() == state

    def invalid(s):
        s["sources"][0]["text"] = "changed"
        raise InputError("rollback")
    with pytest.raises(InputError):
        store.update(invalid)
    assert store.read() == state
    store.close()


def test_interrupted_jobs_recover_once_without_discarding_saved_transcript(tmp_path):
    store = Store(tmp_path)
    store.update(lambda s: s["sources"].append(dict(id="interrupted", title="Saved", type="journal",
                 origin="historical", text="already saved", digest="digest", segments=[], status="analyzing")))
    Organizer(store, FixtureProviders())
    state = store.read()
    assert state["sources"][0]["status"] == "failed"
    assert state["sources"][0]["text"] == "already saved"
    Organizer(store, FixtureProviders())
    assert store.read() == state
    store.close()


def test_audio_failure_retry_keeps_exact_original_and_saves_transcription_timestamps(tmp_path):
    async def run():
        store, provider = Store(tmp_path), FixtureProviders()
        app = Organizer(store, provider)
        provider.failure = ProviderFailure("Transcription", 401, "authentication")
        result = await app.upload([Upload("reflection.mp4", "video/mp4", b"original-recording")], "historical")
        source_id = result["sources"][0]["id"]
        await app.idle()
        failed = app.source(source_id)
        assert failed["status"] == "failed"
        assert "HTTP 401" in failed["error"]
        original = store.directory / "audio" / failed["audioFile"]
        assert original.read_bytes() == b"original-recording"
        provider.failure = None
        app.retry(source_id)
        await app.idle()
        ready = app.source(source_id)
        assert ready["status"] == "ready" and "தண்ணீர்" in ready["text"]
        assert ready["segments"][0]["start"] == 0
        assert original.read_bytes() == b"original-recording"
        assert provider.calls == 2
        store.close()
    asyncio.run(run())


def test_upload_validates_whole_selection_and_preserves_conflicting_companion(tmp_path):
    async def run():
        store, provider = Store(tmp_path), FixtureProviders()
        app = Organizer(store, provider)
        with pytest.raises(InputError):
            await app.upload([Upload("good.txt", "text/plain", b"A saved thought."), Upload("bad.exe", "binary", b"bad")], "historical")
        assert not store.read()["sources"]
        audio = Upload("journal.m4a", "audio/mp4", b"fixture-recording")
        result = await app.upload([audio, Upload("journal.txt", "text/plain", b"Original companion.")], "historical")
        await app.idle()
        with pytest.raises(InputError) as failure:
            await app.upload([audio, Upload("journal.txt", "text/plain", b"Changed companion.")], "historical")
        assert failure.value.status == 409
        assert len(store.read()["sources"]) == 1
        assert app.source(result["sources"][0]["id"])["text"] == "Original companion."
        store.close()
    asyncio.run(run())


def test_current_journal_requires_finished_reflection_before_owner_review(tmp_path):
    async def run():
        store, provider = Store(tmp_path), FixtureProviders()
        app = Organizer(store, provider)
        thread = app.createThread("Garden reflection")
        uploaded = await app.upload([], "current", thread["id"], text="I chose to build a garden.")
        await app.idle()
        source = app.source(uploaded["sources"][0]["id"])
        patch = dict(kind="project", title="Garden",
                     sourceId=source["id"], quote="I chose to build a garden.")
        with pytest.raises(InputError):
            app.addItem(patch)
        app.finish(thread["id"], manual=True)
        item = app.addItem(patch)
        assert item["status"] == "confirmed"
        with pytest.raises(InputError):
            app.editSource(source["id"], {"text": "Changed original."})
        assert app.source(source["id"])["text"] == source["text"]
        store.close()
    asyncio.run(run())


def test_project_task_and_review_history_remain_consistent(tmp_path):
    store = Store(tmp_path)
    app = Organizer(store, FixtureProviders())
    project = app.addItem(dict(kind="project", title="Garden", outcome="A planted garden"))
    task = app.addItem(dict(kind="task", title="Choose seeds", parentId=project["id"]))
    app.editItem(project["id"], {"nextTaskId": task["id"]})
    app.editItem(task["id"], {"done": True})
    saved = store.read()
    assert not next(i for i in saved["items"] if i["id"] == project["id"]).get("nextTaskId")
    assert next(i for i in saved["items"] if i["id"] == task["id"])["history"][0]["done"] is False
    with pytest.raises(InputError):
        app.editItem(project["id"], {"status": "dismissed"})
    store.close()


def test_reanalysis_preserves_reviewed_legacy_identity_and_rejects_invented_quote(tmp_path):
    async def run():
        store, provider = Store(tmp_path), FixtureProviders()
        app = Organizer(store, provider)
        upload = await app.upload([], "historical", text="I learned to plant seeds. Water helps them grow.")
        await app.idle()
        source = app.source(upload["sources"][0]["id"])
        item = app.addItem(dict(kind="learning", title="Seeds",
                           sourceId=source["id"], quote="I learned to plant seeds."))
        app.editItem(item["id"], {"title": "My chosen wording"})
        provider.analysis = {"items": [dict(kind="learning", title="AI revision", description="new", sourceId=source["id"], quote="learned to plant seeds"), dict(
            kind="achievement", title="Imaginary win", description="unsupported", sourceId=source["id"], quote="I won a competition.")], "links": []}
        app.retry(source["id"])
        await app.idle()
        assert len(store.read()["items"]) == 1
        assert store.read()["items"][0]["id"] == item["id"]
        assert store.read()["items"][0]["title"] == "My chosen wording"
        store.close()
    asyncio.run(run())


def test_markdown_versions_keep_confirmed_old_evidence(tmp_path):
    async def run():
        store, provider = Store(tmp_path), FixtureProviders()
        app = Organizer(store, provider)
        page = "0123456789abcdef0123456789abcdef"
        upload = await app.upload([Upload(f"Note {page}.md", "text/markdown", b"# Journal\nI planted seeds.")], "historical")
        await app.idle()
        source = app.source(upload["sources"][0]["id"])
        item = app.addItem(dict(kind="learning", title="Seeds",
                           sourceId=source["id"], quote="I planted seeds."))
        updated = await app.upload([Upload(f"Note {page}.md", "text/markdown", b"# Journal\nI planted herbs.")], "historical")
        await app.idle()
        assert updated["sources"][0]["id"] == source["id"]
        assert app.source(source["id"])["sourceVersion"] == 2
        assert app.editItem(item["id"], {"title": "Old seed lesson"})["sourceVersion"] == 1
        old = store.directory / "originals" / source["originalFile"]
        assert old.read_bytes().endswith(b"I planted seeds.")
        store.close()
    asyncio.run(run())


def test_scribe_uses_elevenlabs_key_and_outbound_m4a_without_mutating_bytes():
    async def run():
        requests = []

        def transport(request):
            requests.append(request)
            return httpx.Response(200, json={"text": "Tamil தமிழ்", "words": [{"text": "Tamil", "start": 0, "end": 1, "type": "word"}, {"text": " ", "start": 1, "end": 1, "type": "spacing"}, {"text": "தமிழ்", "start": 1, "end": 2, "type": "word"}, {"text": "bad", "start": -1, "end": 3}]})
        provider = ConfiguredProviders(httpx.MockTransport(transport), {
                                       "OPENAI_API_KEY": "unused", "ELEVENLABS_API_KEY": "fixture-key", "OPENAI_TRANSCRIPTION_MODEL": "unused"})
        data = b"\x00\x00\x00\x18ftypM4A fixture"
        original = Upload("original.mp4", "video/mp4", data)
        result = await provider.transcribe(original)
        request = requests[0]
        body = request.content
        assert str(request.url) == "https://api.elevenlabs.io/v1/speech-to-text"
        assert request.headers["xi-api-key"] == "fixture-key"
        assert "Authorization" not in request.headers
        assert b'filename="original.m4a"' in body and b"audio/mp4" in body
        assert b"scribe_v2" in body and b"timestamps_granularity" in body and b"unused" not in body
        assert original.name == "original.mp4" and original.data == data
        assert result["text"] == "Tamil தமிழ்"
        assert result["segments"] == [{"text": "Tamil தமிழ்", "start": 0, "end": 2, "wordStarts": [0, 1]}]
    asyncio.run(run())


def test_scribe_error_is_safe_and_never_falls_back_to_openai():
    async def run():
        calls = []

        def transport(request):
            calls.append(request)
            return httpx.Response(400, json={"error": {"param": "file", "message": "PRIVATE SOURCE fixture-key"}})
        provider = ConfiguredProviders(httpx.MockTransport(transport), {
                                       "ELEVENLAB_API_KEY": "fixture-key", "OPENAI_API_KEY": "unused"})
        with pytest.raises(ProviderFailure) as failure:
            await provider.transcribe(Upload("fixture.mp3", "audio/mpeg", b"fixture"))
        assert failure.value.reason == "format" and len(calls) == 1
        assert "PRIVATE" not in str(failure.value) and "fixture-key" not in str(failure.value)
        assert str(calls[0].url) == "https://api.elevenlabs.io/v1/speech-to-text"
        disabled = ConfiguredProviders(env={"OPENAI_API_KEY": "unused"})
        assert not disabled.transcriptionConfigured
        with pytest.raises(RuntimeError):
            await disabled.transcribe(Upload("fixture.mp3", "audio/mpeg", b"fixture"))
    asyncio.run(run())


def test_scribe_configuration_is_independent_of_analysis_and_legacy_model_overrides():
    provider = ConfiguredProviders(env={"ELEVENLAB_API_KEY": "fixture", "OPENAI_TRANSCRIPTION_MODEL": "whisper-1"})
    assert provider.transcriptionConfigured and not provider.analysisConfigured
    assert ConfiguredProviders(env={"OPENAI_API_KEY": "fixture"}).analysisConfigured
    assert not ConfiguredProviders(env={"OPENAI_API_KEY": "fixture"}).transcriptionConfigured


def test_scribe_timestamps_locate_bilingual_passages_across_pauses():
    from backend.shared.transcription import normalize_transcript
    from backend.app.features.organizer.evidence import passage_start
    source = normalize_transcript({"text": "Hello தமிழ். Workshop simulation.", "words": [
        {"text": "Hello", "start": 0, "end": 0.5}, {"text": "தமிழ்.", "start": 0.5, "end": 1},
        {"text": "Workshop", "start": 5, "end": 6}, {"text": "simulation.", "start": 6, "end": 7}]})
    assert passage_start(source, "Workshop simulation.") == 5
    assert passage_start(source, "தமிழ். Workshop") == 0
    assert [s["start"] for s in source["segments"]] == [0, 5]


def test_passage_start_uses_preserved_word_times_and_falls_back_for_legacy_segments():
    from backend.app.features.organizer.evidence import passage_start
    from backend.app.features.organizer.providers import clean_segments
    from backend.shared.transcription import normalize_transcript

    source = normalize_transcript({"text": "முன்பு deep down\nபண்ணி பார்த்தா", "words": [
        {"text": "முன்பு", "start": 230, "end": 231},
        {"text": "deep", "start": 231.58, "end": 231.89},
        {"text": "down", "start": 231.89, "end": 232.1},
        {"text": "பண்ணி", "start": 234, "end": 234.3},
        {"text": "பார்த்தா", "start": 234.3, "end": 235}]}, include_word_starts=True)
    source["segments"] = clean_segments(source["segments"])
    assert passage_start(source, "deep  down பண்ணி") == 231.58
    assert passage_start(source, "பார்த்தா") == 234.3
    assert passage_start(source, "missing") is None
    for invalid in ([230], [230, 235, 235], [230, 231.89, 231.58], [230, True, 231.89]):
        source["segments"][0]["wordStarts"] = invalid
        source["segments"] = clean_segments(source["segments"])
        assert "wordStarts" not in source["segments"][0]
        assert passage_start(source, "deep down") == 230


def test_bulk_retranscription_replaces_nonempty_text_and_preserves_reviewed_evidence(tmp_path):
    from backend.app.features.organizer.evidence import evidence_source, endpoint_evidence

    async def run():
        store, provider = Store(tmp_path), FixtureProviders()
        app = Organizer(store, provider)
        uploaded = await app.upload([Upload("one.mp3", "audio/mpeg", b"one"), Upload("two.mp3", "audio/mpeg", b"two")], "historical")
        await app.idle()
        note = await app.upload([], "historical", text="Text-only journal remains unchanged.")
        await app.idle()
        ids = [s["id"] for s in uploaded["sources"]]
        old = app.source(ids[0])["text"]
        item = app.addItem(dict(kind="learning", title="Original evidence", sourceId=ids[0], quote="I chose to build a garden."))
        async def new_transcript(file, name):
            provider.calls += 1
            return {"text": "A new bilingual transcript. தமிழ்", "segments": [{"text": "A new bilingual transcript. தமிழ்", "start": 1, "end": 3}]}
        provider.transcribe = new_transcript
        assert app.retranscribe_all()["queued"] == 2
        assert app.retranscribe_all()["alreadyRunning"]
        await app.idle()
        for source_id in ids:
            source = app.source(source_id)
            assert source["text"] == "A new bilingual transcript. தமிழ்" and source["status"] == "ready"
            assert source["sourceVersion"] == 2 and not source.get("retranscriptionPending")
            assert (store.directory / "audio" / source["audioFile"]).read_bytes() in (b"one", b"two")
            assert "originalFile" not in source["versions"][0]
        assert provider.calls == 4
        assert evidence_source(app.source(ids[0]), 1)["text"] == old
        assert endpoint_evidence(store.read(), item["id"], item["quote"], 1)
        assert app.source(note["sources"][0]["id"])["text"] == "Text-only journal remains unchanged."
        store.close()
    asyncio.run(run())


def test_failed_retranscription_retains_text_and_retry_retranscribes(tmp_path):
    async def run():
        store, provider = Store(tmp_path), FixtureProviders()
        app = Organizer(store, provider)
        uploaded = await app.upload([Upload("one.mp3", "audio/mpeg", b"one")], "historical")
        await app.idle()
        source_id = uploaded["sources"][0]["id"]
        old = app.source(source_id)
        provider.failure = ProviderFailure("Transcription", 401, "authentication")
        app.retranscribe_all()
        await app.idle()
        failed = app.source(source_id)
        assert failed["status"] == "failed" and failed["retranscriptionPending"]
        assert failed["text"] == old["text"] and failed["segments"] == old["segments"]
        assert not failed.get("versions")
        # A restart must retain the intent to re-transcribe, even with old text.
        app = Organizer(store, provider)
        provider.failure = None
        app.retry(source_id)
        await app.idle()
        assert provider.calls == 3 and app.source(source_id)["status"] == "ready"
        assert app.source(source_id)["sourceVersion"] == 2
        store.close()
    asyncio.run(run())


def test_scribe_only_refused_connection_recovers_once():
    async def run():
        calls = 0

        async def transport(url, **kwargs):
            nonlocal calls
            calls += 1
            if calls == 1:
                raise ConnectionRefusedError("fictional socket refusal")
            return httpx.Response(200, json={"text": "Recovered", "segments": []})
        provider = ConfiguredProviders(transport, {"ELEVENLAB_API_KEY": "fixture"})
        result = await provider.transcribe(Upload("fixture.mp3", "audio/mpeg", b"fixture"))
        assert result["text"] == "Recovered" and calls == 2
        calls = 0

        async def dns_failure(url, **kwargs):
            nonlocal calls
            calls += 1
            raise httpx.ConnectError("fictional DNS failure")
        provider.transport = dns_failure
        with pytest.raises(httpx.ConnectError):
            await provider.transcribe(Upload("fixture.mp3", "audio/mpeg", b"fixture"))
        assert calls == 1
    asyncio.run(run())


def test_whole_transcription_deadline_retains_original_and_safe_failure(tmp_path, monkeypatch):
    original_timeout = asyncio.timeout
    deadlines = []

    def accelerated_timeout(duration):
        deadlines.append(duration)
        return original_timeout(.01)

    async def transport(url, **kwargs):
        await asyncio.sleep(1)
        raise AssertionError("must cancel")

    async def run():
        store = Store(tmp_path)
        app = Organizer(store, ConfiguredProviders(transport, {"ELEVENLABS_API_KEY": "fixture"}))
        upload = await app.upload([Upload("fixture.m4a", "audio/mp4", b"kept recording")], "historical")
        await app.idle()
        failed = app.source(upload["sources"][0]["id"])
        assert failed["status"] == "failed" and "timed out" in failed["error"]
        assert (store.directory / "audio" / failed["audioFile"]).read_bytes() == b"kept recording"
        assert deadlines == [600]
        store.close()
    monkeypatch.setattr(asyncio, "timeout", accelerated_timeout)
    asyncio.run(run())


def test_processing_is_bounded_and_duplicate_jobs_are_not_run_twice(tmp_path):
    async def run():
        store = Store(tmp_path)
        app = Organizer(store, FixtureProviders())
        gate, started, active, maximum = asyncio.Event(), [], 0, 0

        async def work(key):
            nonlocal active, maximum
            started.append(key)
            active += 1
            maximum = max(maximum, active)
            await gate.wait()
            active -= 1
        for key in ("one", "two", "three", "one"):
            app.enqueue(key, lambda key=key: work(key))
        await asyncio.sleep(.01)
        assert len(started) == 2 and maximum == 2
        gate.set()
        await app.idle()
        assert set(started) == {"one", "two", "three"} and len(started) == 3
        store.close()
    asyncio.run(run())


@pytest.mark.parametrize("optional_value", [None, "not an array", 12, {"title": "wrong shape"}])
def test_analysis_optional_topic_arrays_cannot_discard_grounded_suggestion(tmp_path, optional_value):
    async def run():
        store, provider = Store(tmp_path), FixtureProviders()
        app = Organizer(store, provider)
        upload = await app.upload([], "historical", text="I could grow herbs in a planter.")
        await app.idle()
        source_id = upload["sources"][0]["id"]
        provider.analysis = {"items": [{"kind": "idea", "title": "Grow herbs", "description": "Explore a planter for herbs.", "sourceId": source_id,
                                        "quote": "I could grow herbs in a planter.", "topicIds": optional_value, "proposedTopics": optional_value}], "links": []}
        app.retry(source_id)
        await app.idle()
        assert app.source(source_id)["status"] == "ready"
        suggestion = store.read()["items"][0]
        assert suggestion["kind"] == "idea" and suggestion["quote"] == "I could grow herbs in a planter."
        assert suggestion["topicIds"] == [] and suggestion["proposedTopics"] == []
        store.close()
    asyncio.run(run())


@pytest.mark.parametrize("field,value", [("description", None), ("description", {"text": "wrong shape"}), ("quote", None), ("topic", ["wrong shape"])])
def test_manual_item_invalid_text_returns_input_error_without_mutation(tmp_path, field, value):
    store = Store(tmp_path)
    app = Organizer(store, FixtureProviders())
    before = store.read()
    with pytest.raises(InputError) as error:
        app.addItem({"kind": "idea", "title": "Grow herbs", field: value})
    assert error.value.status == 400
    assert store.read() == before
    store.close()


@pytest.mark.parametrize("field,value", [("description", None), ("topic", ["wrong shape"]), ("title", None)])
def test_edit_item_invalid_text_preserves_prior_record(tmp_path, field, value):
    store = Store(tmp_path)
    app = Organizer(store, FixtureProviders())
    item = app.addItem({"kind": "idea", "title": "Grow herbs"})
    before = store.read()
    with pytest.raises(InputError) as error:
        app.editItem(item["id"], {field: value})
    assert error.value.status == 400
    assert store.read() == before
    store.close()


@pytest.mark.parametrize("filename,mime", [("fixture.mp3", "audio/mpeg"), ("fixture.wav", "audio/wav"), ("fixture.webm", "audio/webm")])
def test_http_audio_pipeline_keeps_original_mime_for_scribe(tmp_path, filename, mime):
    from backend.app.features.organizer.runtime import create_application
    from types import SimpleNamespace

    async def run():
        requests = []

        def transport(request):
            requests.append(request)
            if request.url.path.endswith("speech-to-text"):
                return httpx.Response(200, json={"text": "I considered growing herbs.", "words": [{"text": "I considered growing herbs.", "start": 0, "end": 2}]})
            return httpx.Response(200, json={"choices": [{"message": {"content": '{"items":[],"links":[]}'}}]})
        provider = ConfiguredProviders(httpx.MockTransport(transport), {
                                       "OPENAI_API_KEY": "fixture", "ELEVENLABS_API_KEY": "scribe-fixture"})
        disabled = SimpleNamespace(configured=False)
        application = create_application(
            tmp_path, provider, {"memory": disabled, "images": disabled, "notion": disabled})
        try:
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=application), base_url="http://127.0.0.1:8000") as client:
                response = await client.post("/api/upload", data={"mode": "historical"}, files={"files": (filename, b"original fixture audio", mime)})
                assert response.status_code == 201
                source_id = response.json()["sources"][0]["id"]
                await application.state.organizer.idle()
                source = application.state.organizer.source(source_id)
                assert source["status"] == "ready"
                request = next(r for r in requests if r.url.path.endswith("speech-to-text"))
                assert f"Content-Type: {mime}\r\n".encode() in request.content
                assert source["audioType"] == mime
                audio = await client.get(f"/api/sources/{source_id}/audio")
                assert audio.content == b"original fixture audio" and audio.headers["content-type"] == mime
        finally:
            await application.state.organizer.close()
            application.state.store.close()
    asyncio.run(run())
