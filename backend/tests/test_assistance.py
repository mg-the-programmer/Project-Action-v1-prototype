"""Consent and versioned evidence through the assistance and memory interfaces."""
import asyncio
from contextlib import closing
import pytest
import json
import httpx

from backend.app.features.organizer.assistance import AssistanceEvidence
from backend.app.features.organizer.memory import Memory, ConfiguredMemory
from backend.app.features.organizer.store import Store
from backend.app.core.errors import InputError


def source(identifier, text, **extra):
    return dict(id=identifier, title="Journal", type="journal", origin="historical",
                text=text, digest=identifier, createdAt="2026-10-01", status="ready",
                sourceVersion=1, segments=[]) | extra


def item(identifier, kind="example", **extra):
    return dict(id=identifier, kind=kind, title="Picnic", description="A saved moment",
                status="confirmed", history=[], createdAt="2026-10-01", **extra)


def test_reflection_withholds_current_and_historical_wording_from_every_evidence_channel(tmp_path):
    async def run():
        with closing(Store(tmp_path)) as store:
            def saved(state):
                state["sources"] = [source("current", "Planning a picnic."), source("old", "PRIVATE picnic. A shared garden.",
                    segments=[dict(text="PRIVATE picnic.", start=0, end=2), dict(text="A shared garden.", start=2, end=4)])]
                state["items"] = [item("private", reuseEligible=False, event="Private picnic.")]
                state["items"][0]["history"] = [dict(quote="# Earlier private picnic.")]
                state["links"] = [dict(id="feedback", **{"from": "current", "to": "old"}, status="irrelevant",
                    label="Earlier private picnic.", reason="Private picnic.", comments=[dict(text="Private picnic.")])]
                state["topics"] = [dict(id="topic", title="Private picnic.", description="Earlier private picnic.")]
            store.update(saved)
            prepared = await AssistanceEvidence(store).reflection([source("current", "Planning a picnic.")])
            assert prepared.items == []
            assert prepared.sources[0]["text"] == "[Memory withheld from assistance] A shared garden."
            assert prepared.sources[0]["segments"] == [dict(text="A shared garden.", start=2, end=4)]
            assert prepared.feedback[0]["label"] == "[Memory withheld from assistance]"
            assert prepared.feedback[0]["comments"][0]["text"] == "[Memory withheld from assistance]"
            assert prepared.topics[0]["description"] == "[Memory withheld from assistance]"
    asyncio.run(run())


def test_memory_never_returns_a_corrected_passage_ranked_using_the_old_transcript(tmp_path):
    async def run():
        with closing(Store(tmp_path)) as store:
            store.update(lambda s: s["sources"].append(source("old", "The garden grew.")))

            class ChangingRanking:
                configured = True

                async def rank(self, query, candidates):
                    store.update(lambda s: s["sources"][0].update(text="A completely different corrected memory.", segments=[]))
                    return [dict(id="old", score=1)]

            context = await Memory(store, ChangingRanking()).context("garden")
            assert context["sources"] == []
            assert context["citations"] == []
    asyncio.run(run())


def test_reflection_supplies_only_cited_preserved_versions_and_rejects_late_consent_change(tmp_path):
    async def run():
        with closing(Store(tmp_path)) as store:
            def saved(state):
                state["sources"] = [source("current", "I will grow another garden."),
                    source("old", "I grew herbs.", sourceVersion=2, versions=[
                        dict(version=1, text="I grew a garden.", segments=[]),
                        dict(version=0, text="Private earlier memory.", segments=[])])]
                state["items"] = [item("achievement", "achievement", sourceId="old", sourceVersion=1, quote="I grew a garden.")]
            store.update(saved)

            class Ranking:
                async def select(self, query, candidates):
                    return dict(ids=[candidate["id"] for candidate in candidates], method="fixture ranking")

            prepared = await AssistanceEvidence(store).reflection([source("current", "I will grow another garden.")], Ranking())
            assert prepared.sources[0]["versions"] == [dict(version=1, text="I grew a garden.", segments=[])]
            assert [i["id"] for i in prepared.items] == ["achievement"]
            prepared.require_current(store.read())
            store.update(lambda s: s["items"].append(item("withheld", event="I grew a garden.", reuseEligible=False)))
            with pytest.raises(InputError, match="changed during analysis"):
                prepared.accept_analysis({"items": [], "links": []}, store.read(), "organize")
    asyncio.run(run())


def test_answer_acceptance_requires_permitted_citations_and_current_owner_permission(tmp_path):
    async def run():
        with closing(Store(tmp_path)) as store:
            store.update(lambda s: s["items"].append(item("known", event="The garden picnic.")))

            class Ranking:
                async def select(self, query, candidates):
                    return dict(ids=["known"], method="fixture ranking")

            prepared = await AssistanceEvidence(store).memory("picnic", Ranking())
            with pytest.raises(ValueError, match="citations"):
                prepared.accept_answer({"answer": "A remembered picnic.", "citationIds": ["invented"]}, store.read())
            assert prepared.accept_answer({"answer": "A remembered picnic.", "citationIds": ["known"]}, store.read()) == "A remembered picnic."
            store.update(lambda s: s["items"][0].update(reuseEligible=False))
            with pytest.raises(InputError, match="changed during analysis"):
                prepared.accept_answer({"answer": "The garden picnic.", "citationIds": ["known"]}, store.read())
    asyncio.run(run())


def test_memory_discards_generated_answer_when_example_permission_changes_during_generation(tmp_path):
    async def run():
        with closing(Store(tmp_path)) as store:
            store.update(lambda s: s["items"].append(item("known", event="The garden picnic.")))

            class ChangingAnswer:
                configured = True

                async def rank(self, query, candidates):
                    return [dict(id="known", score=1)]

                async def answer(self, question, context):
                    store.update(lambda s: s["items"][0].update(reuseEligible=False))
                    return {"answer": "You remembered the garden picnic.", "citationIds": ["known"]}

            result = await Memory(store, ChangingAnswer()).ask("picnic")
            assert result["citations"] == []
            assert result["noPersonalExample"] is True
            assert "garden picnic" not in result["answer"]
            assert "changed" in result["error"]
    asyncio.run(run())


def test_reflection_stops_before_second_provider_request_after_consent_changes(tmp_path):
    async def run():
        with closing(Store(tmp_path)) as store:
            def saved(state):
                state["sources"] = [source("current", "The garden picnic."), source("old", "The garden grew.")]
                state["items"] = [item("example", event="The garden picnic."), item("achievement", "achievement", quote="The garden grew.")]
            store.update(saved)

            class ChangingRanking:
                calls = 0

                async def select(self, query, candidates):
                    self.calls += 1
                    store.update(lambda s: s["items"][0].update(reuseEligible=False))
                    return dict(ids=[], method="fixture ranking")

            ranking = ChangingRanking()
            with pytest.raises(InputError, match="changed during analysis"):
                await AssistanceEvidence(store).reflection([source("current", "The garden picnic.")], ranking)
            assert ranking.calls == 1
    asyncio.run(run())


def test_memory_does_not_embed_withdrawn_evidence_after_translation_await(tmp_path):
    async def run():
        with closing(Store(tmp_path)) as store:
            store.update(lambda s: s["items"].append(item("private", event="PRIVATE garden picnic.")))
            requests = []

            async def transport(request):
                body = json.loads(request.content)
                requests.append((request.url.path, body))
                if request.url.path.endswith("chat/completions"):
                    store.update(lambda s: s["items"][0].update(reuseEligible=False))
                    return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps({"queries": ["Garden", "Garden Tamil"]})}}]})
                return httpx.Response(200, json={"data": [{"index": i, "embedding": [1., 0.]} for i, _ in enumerate(body["input"])]})

            provider = ConfiguredMemory(httpx.MockTransport(transport), {"OPENAI_API_KEY": "test-key"})
            context = await Memory(store, provider).context("garden")
            assert context["citations"] == []
            assert [path for path, _ in requests] == ["/v1/chat/completions"]
    asyncio.run(run())


def test_reflection_does_not_send_later_embedding_batches_after_consent_changes(tmp_path):
    async def run():
        with closing(Store(tmp_path)) as store:
            def saved(state):
                state["sources"] = [source("current", "Planning a picnic.")] + [source(str(i), f"Garden {i}.") for i in range(70)]
                state["items"] = [item("private", event="Garden 69.")]
            store.update(saved)
            requests = []

            async def transport(request):
                body = json.loads(request.content)
                requests.append(request.url.path)
                if request.url.path.endswith("chat/completions"):
                    return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps({"queries": ["Garden", "Garden Tamil"]})}}]})
                store.update(lambda s: s["items"][0].update(reuseEligible=False))
                return httpx.Response(200, json={"data": [{"index": i, "embedding": [1., 0.]} for i, _ in enumerate(body["input"])]})

            provider = ConfiguredMemory(httpx.MockTransport(transport), {"OPENAI_API_KEY": "test-key"})
            with pytest.raises(InputError, match="changed during analysis"):
                await AssistanceEvidence(store).reflection([source("current", "Planning a picnic.")], Memory(store, provider))
            assert requests == ["/v1/chat/completions", "/v1/embeddings"]
    asyncio.run(run())


def test_review_and_memory_use_local_word_timing_without_adding_it_to_prompts(tmp_path):
    async def run():
        with closing(Store(tmp_path)) as store:
            journal = source("voice", "Before deep down", audioFile="voice.m4a", segments=[
                dict(text="Before deep down", start=230, end=232, wordStarts=[230, 231.58, 231.89])])
            store.update(lambda state: state["sources"].append(journal))
            evidence = AssistanceEvidence(store)
            prepared = await evidence.reflection([journal])
            assert "wordStarts" not in prepared.current[0]["segments"][0]
            raw = {"items": [dict(kind="belief", sourceId="voice", quote="deep down",
                                  title="A thought", description="Reflection")]}
            suggestion = prepared.accept_analysis(raw, store.read(), "organize")["items"][0]
            assert suggestion["start"] == 231.58
            store.update(lambda state: state["items"].append({**suggestion, "status": "confirmed"}))
            context = evidence.prepare_recall().memory_context()
            assert context["citations"][0]["startSeconds"] == 231.58
            assert "wordStarts" not in context["sources"][0]["segments"][0]
    asyncio.run(run())
