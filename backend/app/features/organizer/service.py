"""Journal intake, processing, evidence and owner review behind one interface."""
from __future__ import annotations

import asyncio
import copy
import hashlib
import json
import re
from dataclasses import dataclass
from datetime import date, datetime
from pathlib import Path
from uuid import uuid4

from backend.app.core.errors import InputError

from .evidence import endpoint_source, evidence_exists
from .knowledge import now
from .originals import safe_original
from .providers import ProviderFailure, clean_segments, diagnostic, failure_metadata
from .reviewed_knowledge import ReviewedKnowledge
from .assistance import AssistanceEvidence, KINDS
from .recovery import WorkspaceRecovery


@dataclass
class Upload:
    name: str
    content_type: str
    data: bytes


AUDIO = {".m4a", ".mp3", ".mp4", ".wav", ".webm", ".ogg", ".flac"}
EXTENSIONS = AUDIO | {".txt", ".md", ".json"}


def require_text_fields(patch, fields):
    if not isinstance(patch, dict):
        raise InputError("Provide the edited details as an object.")
    if any(key in patch and not isinstance(patch[key], str) for key in fields):
        raise InputError("Titles, descriptions and source passages must be text.")


def known_date(value):
    if not isinstance(value, str):
        return None
    value = value.strip().strip("\"'")
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?", value):
        return None
    try:
        date.fromisoformat(value[:10])
        datetime.fromisoformat(value.replace("Z", "+00:00"))
        return value
    except ValueError:
        return None


def markdown_identity(name, text, digest):
    pattern = r"(?:^|[^a-f0-9])([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}|[a-f0-9]{32})(?=$|[^a-f0-9])"
    front = re.search(r"^\ufeff?---\s*\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)", text)
    front = front[1] if front else ""
    metadata = re.search(
        r"^(?:notion_page_id|page_id|notion_url|source_url):\s*([^\n]+)$", front, re.I | re.M)
    file_id, metadata_id = re.search(pattern, name, re.I), re.search(
        pattern, metadata[1], re.I) if metadata else None
    file_id, metadata_id = file_id[1].replace(
        "-", "").lower() if file_id else None, metadata_id[1].replace("-", "").lower() if metadata_id else None
    conflict = file_id and metadata_id and file_id != metadata_id
    page_id = None if conflict else file_id or metadata_id
    result = {"importIdentity": "notion:" + page_id if page_id else "markdown:" + digest}
    if page_id:
        result.update(notionPageId=page_id, notionUrl="https://www.notion.so/" + page_id)
    else:
        result["identityWarning"] = "The filename and export metadata contain conflicting Notion page IDs. This note keeps a separate import identity until the export is corrected." if conflict else "This export has no Notion page ID. Identical content is reused; changed exports remain separate notes until their page identity is supplied."
    recorded = re.search(r"^(?:recorded_at|created_time):\s*([^\n]+)$", front, re.I | re.M)
    if recorded and known_date(recorded[1]):
        result["recordedAt"] = known_date(recorded[1])
    return result


def markdown_title(name, text):
    heading = re.search(r"^#\s+(.+)$", text, re.M)
    return (heading[1] if heading else re.sub(r"\s*[a-f0-9-]{32,36}(?=\.md$)", "", name, flags=re.I)[:-3])[:300]


class Organizer:
    def __init__(self, store, providers):
        self.store, self.providers, self.memory = store, providers, None
        self.assistance = AssistanceEvidence(store)
        self.jobs, self.tasks = set(), set()
        self._slots, self._uploads = asyncio.Semaphore(2), asyncio.Lock()

        WorkspaceRecovery(store).recover_interrupted()

    def enqueue(self, key, work):
        if key in self.jobs:
            return
        self.jobs.add(key)
        if any(s["id"] == key for s in self.store.read()["sources"]):
            diagnostic("source.queued", sourceId=key)

        async def run():
            try:
                async with self._slots:
                    await work()
            except Exception as error:
                # Each work operation owns its safe saved failure state.
                diagnostic("job.failed", **failure_metadata(error))
            finally:
                self.jobs.discard(key)
        task = asyncio.create_task(run())
        self.tasks.add(task)
        task.add_done_callback(self.tasks.discard)

    async def idle(self):
        while self.tasks:
            await asyncio.gather(*tuple(self.tasks), return_exceptions=True)

    async def close(self):
        for task in tuple(self.tasks):
            task.cancel()
        if self.tasks:
            await asyncio.gather(*tuple(self.tasks), return_exceptions=True)

    def source(self, source_id):
        source = next((s for s in self.store.read()["sources"] if s["id"] == source_id), None)
        if source is None:
            raise InputError("Journal or note not found.", 404)
        return source

    def batch_files(self, batch_id):
        state = self.store.read()
        batches = state["batches"]
        position = next((index for index, entry in enumerate(batches) if entry["id"] == batch_id), None)
        if position is None:
            raise InputError("Import batch was not found.", 404)
        batch = batches[position]
        if "files" in batch:
            return batch["files"]

        sources = {source["id"]: source for source in state["sources"]}
        originals = self.store.originals
        files = []
        for source_id in dict.fromkeys(batch["sourceIds"]):
            source = sources.get(source_id)
            if source is None:
                continue
            audio = source.get("audioFile")
            name = source.get("fileName") or source["title"]
            original = source.get("originalFile")
            if not audio and source.get("versions"):
                next_import = next((entry["createdAt"] for entry in batches[position + 1:]
                                    if source_id in entry["sourceIds"]), None)
                if next_import and source.get("importedAt", "") >= next_import:
                    version = max((entry for entry in source["versions"] if entry["at"] <= next_import),
                                  key=lambda entry: entry["version"], default={})
                    original = version.get("originalFile")
                    name = "Earlier imported note"
            assets = [(name, f"audio/{audio}" if audio else f"originals/{original or ''}", bool(audio))]
            if audio and source.get("transcriptFile"):
                assets.append(("Saved transcript", f"originals/{source['transcriptFile']}", False))
            for label, path, has_audio in assets:
                size = originals.size(path) if safe_original(path) and originals.exists(path) else None
                files.append({"name": label, "size": size, "sourceId": source_id, "hasAudio": has_audio})
        return files

    def createThread(self, title="New reflection"):
        if not isinstance(title, str):
            raise InputError("Give the reflection a title.")
        thread = {"id": str(uuid4()), "title": title.strip() or "New reflection",
                  "status": "reflecting", "createdAt": now()}
        self.store.update(lambda s: s["threads"].append(thread))
        return thread

    async def upload(self, files, mode, threadId=None, title=None, text=None, promptedBy=None, *, transcript_only=False):
        async with self._uploads:
            return await self._save_upload(files, mode, threadId, title, text, promptedBy, transcript_only)

    async def _save_upload(self, files, mode, threadId, title, text, promptedBy, transcript_only=False):
        if mode not in ("historical", "current"):
            raise InputError("Choose historical import or current journal.")
        if transcript_only and (mode != "current" or len(files) != 1 or Path(files[0].name).suffix.lower() not in AUDIO):
            raise InputError("Record or upload one audio note for transcription.")
        if len(files) > 30:
            raise InputError("Import up to 30 files at a time.")
        state = self.store.read()
        if mode == "current" and not any(t["id"] == threadId and t["status"] == "reflecting" and not t.get("busy") for t in state["threads"]):
            raise InputError("Open a reflection before adding its journals.")
        if promptedBy:
            prompt = self.source(promptedBy)
            prompt_thread = next(
                (t for t in state["threads"] if t["id"] == prompt.get("threadId")), {})
            if mode != "current" or prompt["origin"] == "current" and prompt.get("threadId") != threadId and prompt_thread.get("status") != "finished":
                raise InputError(
                    "Choose a source in this reflection or an earlier saved memory to prompt the follow-up.")
        if not files and not (text or "").strip():
            raise InputError("Choose files or add journal text.")
        inputs = files or [Upload((title or "Written journal").strip() +
                                  ".txt", "text/plain", text.encode())]
        if sum(len(f.data) for f in inputs) + (len((text or "").encode()) if files else 0) > 50 * 1024 * 1024:
            raise InputError("Import up to 50 MB in total at a time.")
        if any(Path(f.name).suffix.lower() not in EXTENSIONS for f in inputs):
            raise InputError("Supported files are audio, text, Markdown and transcript JSON.")
        if files and (text or "").strip() and (len(files) != 1 or Path(files[0].name).suffix.lower() not in AUDIO):
            raise InputError(
                "Save written reflection text on its own, or supply it as an audio transcript. Uploaded text files already contain their journal.")
        companions, consumed = {}, set()
        for file in inputs:
            if Path(file.name).suffix.lower() not in AUDIO:
                continue
            matches = [f for f in inputs if Path(f.name).suffix.lower() in (".json", ".txt") and Path(
                f.name).stem.lower() in (file.name.lower(), Path(file.name).stem.lower())]
            if len(matches) > 1 or matches and id(matches[0]) in consumed or file.name in companions:
                raise InputError(
                    "Transcript pairing is ambiguous. Give each audio recording one uniquely named transcript.")
            if matches:
                companions[file.name] = matches[0]
                consumed.add(id(matches[0]))
            if matches or (text or "").strip():
                digest = hashlib.sha256(file.data).hexdigest()
                existing = next(
                    (s for s in state["sources"] if s["digest"] == digest and s["type"] == "journal"), None)
                if existing:
                    path = "originals/" + existing.get("transcriptFile", "")
                    incoming = matches[0].data if matches else text.encode()
                    if not existing.get("transcriptFile") or not self.store.originals.exists(path) or self.store.originals.read(path) != incoming:
                        raise InputError(
                            "This existing recording has different or no saved transcript original. Open the existing recording and add or correct its transcript there; your new selection has not been saved.", 409)
        batch = {"id": str(uuid4()), "title": (title or "Historical import").strip(
        ), "createdAt": now(), "sourceIds": []} if mode == "historical" else None
        batch_file_sources = {}
        result = {"sources": [], "duplicates": 0}
        if batch:
            result["batchId"] = batch["id"]
        for file in inputs:
            if id(file) in consumed:
                continue
            extension, digest = Path(file.name).suffix.lower(
            ), hashlib.sha256(file.data).hexdigest()
            markdown = file.data.decode("utf-8", errors="replace") if extension == ".md" else None
            identity = markdown_identity(
                file.name, markdown, digest) if markdown is not None else {}
            state = self.store.read()
            prior = next((s for s in state["sources"] if s.get("notionPageId") == identity["notionPageId"]), None) if identity.get("notionPageId") else next(
                (s for s in state["sources"] if s["digest"] == digest and (s["type"] == "note" and not s.get("notionPageId") if identity else s["type"] == "journal")), None)
            if prior and identity and prior["digest"] != digest:
                if prior["id"] in self.jobs:
                    raise InputError(
                        "Wait for this note to finish processing before importing an updated version.")
                version = prior.get("sourceVersion", 1) + 1
                original = f"{prior['id']}.v{version}.md"
                self.store.originals.write("originals/" + original, file.data)

                def update(s):
                    source = next(x for x in s["sources"] if x["id"] == prior["id"])
                    source.setdefault("versions", []).append({"text": source["text"], "digest": source["digest"], "segments": source["segments"], "at": source.get(
                        "importedAt", source["createdAt"]), "originalFile": source.get("originalFile"), "version": source.get("sourceVersion", 1)})
                    source.update(identity)
                    source.update(text=markdown, digest=digest, sourceVersion=version, originalFile=original, title=markdown_title(
                        file.name, markdown), fileName=file.name, importedAt=now(), status="saved")
                    source.pop("error", None)
                    source.pop("analyzedDigest", None)
                    return source
                source = self.store.update(update)
            elif prior:
                result["duplicates"] += 1
                source = prior
            else:
                source = {"id": str(uuid4()), "digest": digest, "title": (title if title and len(inputs) == 1 else Path(file.name).stem)[
                    :300], "type": "note" if markdown is not None else "journal", "origin": "notion" if markdown is not None else mode, "text": "", "createdAt": now(), "segments": [], "status": "saved", "fileName": file.name, "sourceVersion": 1, "importedAt": now(), **identity}
                if batch:
                    source["batchId"] = batch["id"]
                if mode == "current":
                    source["threadId"] = threadId
                if promptedBy:
                    source["promptedBy"] = promptedBy
                if transcript_only:
                    source["transcriptOnly"] = True
                if markdown is not None:
                    source["title"] = markdown_title(file.name, markdown)
                if extension in AUDIO:
                    source.update(audioFile=source["id"] + extension,
                                  audioType=file.content_type or "application/octet-stream")
                    self.store.originals.write("audio/" + source["audioFile"], file.data)
                    companion = companions.get(file.name)
                    if companion:
                        source["transcriptFile"] = source["id"] + \
                            Path(companion.name).suffix.lower()
                        self.store.originals.write("originals/" + source["transcriptFile"], companion.data)
                        try:
                            self._transcript(source, companion.data, Path(
                                companion.name).suffix.lower() == ".json")
                        except (ValueError, TypeError, AttributeError):
                            source["error"] = "Companion transcript could not be read. Trying audio transcription instead."
                    elif (text or "").strip():
                        source.update(text=text.strip(), transcriptFile=source["id"] + ".txt")
                        self.store.originals.write("originals/" + source["transcriptFile"], text.encode("utf-8"))
                else:
                    source["originalFile"] = source["id"] + extension
                    self.store.originals.write("originals/" + source["originalFile"], file.data)
                    try:
                        self._transcript(source, file.data, extension == ".json")
                        if not source["text"] and extension == ".json":
                            raise ValueError()
                    except (ValueError, TypeError, AttributeError):
                        source.update(text=file.data.decode("utf-8", errors="replace"), status="failed",
                                      error="This JSON has no readable transcript text. Add or correct its transcript to continue.")
                self.store.update(lambda s: s["sources"].append(source))
            result["sources"].append(source)
            if batch:
                batch["sourceIds"].append(source["id"])
                batch_file_sources[id(file)] = source["id"]
                if file.name in companions:
                    batch_file_sources[id(companions[file.name])] = source["id"]
        if batch:
            batch["files"] = [
                {"name": file.name, "size": len(file.data), "sourceId": batch_file_sources[id(file)],
                 "hasAudio": Path(file.name).suffix.lower() in AUDIO}
                for file in inputs
            ]
            self.store.update(lambda s: s["batches"].append(batch))
        for source in result["sources"]:
            if source["status"] == "saved":
                self.enqueue(source["id"], lambda key=source["id"]: self.process(key))
        return result

    @staticmethod
    def _transcript(source, data, is_json):
        original = data.decode("utf-8", errors="replace")
        parsed = json.loads(original) if is_json else {"text": original}
        source["text"] = parsed.get("text") if isinstance(parsed.get("text"), str) else parsed.get(
            "content") if isinstance(parsed.get("content"), str) else ""
        source["segments"] = clean_segments(parsed.get("segments"))
        recorded = known_date(parsed.get("recorded_at") or parsed.get(
            "recordedAt") or parsed.get("created_time"))
        if recorded:
            source["recordedAt"] = recorded

    async def _analyze(self, current, mode):
        prepared = await self.assistance.reflection(current, self.memory)
        with prepared.requests(self.store.read):
            raw = await self.providers.analyze(prepared.current, prepared.sources,
                                               prepared.items, mode, prepared.feedback, prepared.topics)

        def save(state):
            valid = prepared.accept_analysis(raw, state, mode)
            state["items"].extend(valid["items"])
            state["links"].extend(valid["links"])
        self.store.update(save)
        return prepared.coverage

    async def process(self, source_id):
        from .assistance import eligible_sources
        try:
            source = self.source(source_id)
            if source.get("retranscriptionPending") or not source["text"].strip():
                if not source.get("audioFile"):
                    raise InputError("No readable text. Add a transcript to continue.")
                self._update_source(source_id, status="transcribing", error=None)
                diagnostic("source.stage", sourceId=source_id, stage="transcribing")
                saved_name = source.get("fileName", source["audioFile"])
                recording = Upload(saved_name, source.get("audioType") or "application/octet-stream",
                                   self.store.originals.read("audio/" + source["audioFile"]))
                result = await self.providers.transcribe(recording, saved_name)
                if not result["text"].strip():
                    raise InputError(
                        "No speech was transcribed. The recording is safe; add a transcript or retry.")
                self._save_transcription(source_id, result)
                source = self.source(source_id)
            if source.get("transcriptOnly"):
                self._update_source(source_id, status="ready", error=None)
                diagnostic("source.completed", sourceId=source_id)
                return
            self._update_source(source_id, status="analyzing", error=None)
            diagnostic("source.stage", sourceId=source_id, stage="analyzing")
            state = self.store.read()
            current = [s for s in eligible_sources(state) if s.get("threadId") == source["threadId"]] if source.get(
                "threadId") else [s for s in eligible_sources(state) if s["id"] == source_id]
            coverage = await self._analyze(current, "recall" if source["origin"] == "current" else "organize")
            self._update_source(source_id, status="ready", analyzedDigest=hashlib.sha256(source["text"].encode()).hexdigest(
            ), analysisVersion=source.get("analysisVersion", 0) + 1, analyzedAt=now(), memoryCoverage=coverage, error=None)
            diagnostic("source.completed", sourceId=source_id)
        except Exception as error:
            metadata = failure_metadata(error)
            stage = self.source(source_id)["status"]
            diagnostic("source.failed", sourceId=source_id, stage=stage, **metadata)
            message = str(error) if isinstance(error, (InputError, ProviderFailure)) else "Transcription timed out. Your recording is saved; retry, or add a transcript." if stage == "transcribing" and metadata["reason"] == "timeout" else "Transcription could not connect to the provider. Your recording is saved; check your connection, retry, or add a transcript." if stage == "transcribing" and metadata[
                "reason"] == "connection" else "Transcription could not complete. Your recording is saved; check transcription configuration, retry, or add a transcript." if stage == "transcribing" else "Analysis could not complete. Your source is saved; check analysis configuration, retry, or organize manually."
            self._update_source(source_id, status="failed", error=message)

    def _update_source(self, source_id, **patch):
        def update(state):
            source = next(s for s in state["sources"] if s["id"] == source_id)
            source.update({k: v for k, v in patch.items() if v is not None})
            for k, v in patch.items():
                if v is None:
                    source.pop(k, None)
            return source
        return self.store.update(update)

    def _save_transcription(self, source_id, result):
        def save(state):
            source = next(s for s in state["sources"] if s["id"] == source_id)
            version = source.get("sourceVersion", 1)
            if source["text"].strip():
                snapshot = {"text": source["text"], "digest": source["digest"],
                            "segments": copy.deepcopy(source["segments"]), "at": now(), "version": version}
                if source.get("originalFile"):
                    snapshot["originalFile"] = source["originalFile"]
                source.setdefault("versions", []).append(snapshot)
                for item in state["items"]:
                    for entry in [item, *item.get("history", [])]:
                        if entry.get("sourceId") == source_id:
                            entry.setdefault("sourceVersion", version)
                for link in state["links"]:
                    for endpoint, field in [("from", "fromVersion"), ("to", "toVersion")]:
                        linked = endpoint_source(state, link[endpoint])
                        if linked and linked["id"] == source_id:
                            item = next((i for i in state["items"] if i["id"] == link[endpoint]), {})
                            link.setdefault(field, item.get("sourceVersion", version))
                source["sourceVersion"] = version + 1
            source.update(text=result["text"], segments=clean_segments(result.get("segments")),
                          transcriptionProvider="elevenlabs", transcriptionModel="scribe_v2", retranscribedAt=now())
            source.pop("retranscriptionPending", None)
        self.store.update(save)

    def retranscribe_all(self):
        state = self.store.read()
        journals = [s for s in state["sources"] if s["type"] == "journal" and s.get("audioFile")]
        if "retranscribe-journals" in self.jobs:
            return {"queued": 0, "skipped": len(journals), "alreadyRunning": True}
        if not getattr(self.providers, "transcriptionConfigured", getattr(self.providers, "configured", False)):
            raise InputError("Configure the ElevenLabs key before re-transcribing journals.", 503)
        busy_threads = {t["id"] for t in state["threads"] if t.get("busy")}
        ids = [s["id"] for s in journals if s["id"] not in self.jobs
               and s.get("threadId") not in busy_threads]
        if not ids:
            return {"queued": 0, "skipped": len(journals), "alreadyRunning": False}

        def queue(state):
            for source in state["sources"]:
                if source["id"] in ids:
                    source.update(status="saved", retranscriptionPending=True)
                    source.pop("error", None)
        self.store.update(queue)
        self.jobs.update(ids)

        async def run_batch():
            # Finish each journal before changing the next one: analysis retains
            # a stable view of the other journals and their versioned evidence.
            try:
                for source_id in ids:
                    await self.process(source_id)
                    self.jobs.discard(source_id)
            finally:
                self.jobs.difference_update(ids)
        self.enqueue("retranscribe-journals", run_batch)
        return {"queued": len(ids), "skipped": len(journals) - len(ids), "sourceIds": ids, "alreadyRunning": False}

    def retry(self, source_id):
        if source_id in self.jobs:
            raise InputError("Wait for this journal to finish processing.")
        source = self.source(source_id)
        if source.get("threadId") and any(t["id"] == source["threadId"] and t.get("busy") for t in self.store.read()["threads"]):
            raise InputError("Wait for the reflection to finish processing.")
        self._update_source(source_id, status="saved", error=None)
        self.enqueue(source_id, lambda: self.process(source_id))

    def editSource(self, source_id, patch):
        require_text_fields(patch, ("title", "text"))
        source, state = self.source(source_id), self.store.read()
        if source["origin"] == "notion" and "text" in patch and patch["text"] != source["text"]:
            raise InputError(
                "Notion owns this note's text. Edit it in Notion and import or sync its updated version; local annotations remain attached.")
        if source_id in self.jobs:
            raise InputError("Wait for processing to finish before editing the transcript.")
        if "text" in patch and patch["text"] != source["text"] and (any(i.get("sourceId") == source_id and i["status"] == "confirmed" for i in state["items"]) or any(l["status"] == "confirmed" and any((endpoint_source(state, l[k]) or {}).get("id") == source_id for k in ("from", "to")) for l in state["links"])):
            raise InputError(
                "This transcript supports confirmed knowledge. Preserve it; add a follow-up journal to revise the thought.")
        changes = {}
        if isinstance(patch.get("title"), str) and patch["title"].strip():
            changes["title"] = patch["title"].strip()[:300]
        if "text" in patch:
            if not isinstance(patch["text"], str):
                raise InputError("Transcript must be text.")
            if patch["text"] != source["text"]:
                changes.update(text=patch["text"], segments=[], status="ready", error=None)
        return self._update_source(source_id, **changes)

    def finish(self, thread_id, manual=False):
        state = self.store.read()
        thread = next((t for t in state["threads"] if t["id"] == thread_id), None)
        sources = [s for s in state["sources"] if s.get("threadId") == thread_id]
        if not thread or thread.get("busy"):
            raise InputError("Reflection is unavailable or still processing.")
        if not sources or any(not s["text"].strip() or s["status"] in ("saved", "transcribing", "analyzing") for s in sources):
            raise InputError(
                "Each journal needs a transcript and must finish processing before reflection can be finished.")

        def update(state, **patch):
            t = next(t for t in state["threads"] if t["id"] == thread_id)
            t.update(patch)
            t.pop("error", None)
        self.store.update(lambda s: update(s, status="finished", busy=not manual))
        if manual:
            return

        async def work():
            from .assistance import eligible_sources
            diagnostic("thread.stage", threadId=thread_id, stage="analyzing")
            try:
                current = [s for s in eligible_sources(
                    self.store.read()) if s.get("threadId") == thread_id]
                coverage = await self._analyze(current, "organize")

                def save(state):
                    for source in state["sources"]:
                        if source.get("threadId") == thread_id:
                            source.update(analysisVersion=source.get("analysisVersion", 0) + 1, analyzedAt=now(),
                                          analyzedDigest=hashlib.sha256(source["text"].encode()).hexdigest())
                    update(state, busy=False, memoryCoverage=coverage)
                self.store.update(save)
                diagnostic("thread.completed", threadId=thread_id)
            except Exception as error:
                diagnostic("thread.failed", threadId=thread_id,
                           stage="analyzing", **failure_metadata(error))

                def fail(state):
                    update(state, busy=False)
                    next(t for t in state["threads"] if t["id"] == thread_id)["error"] = str(error) if isinstance(error, (InputError, ProviderFailure)
                                                                                                                  ) else "Could not organize this reflection. Your journals are saved; check analysis configuration, retry, or organize manually."
                self.store.update(fail)
        diagnostic("thread.queued", threadId=thread_id)
        self.enqueue("thread-" + thread_id, work)

    def addItem(self, patch):
        return ReviewedKnowledge(self.store).create_item(patch)

    def editItem(self, item_id, patch):
        return ReviewedKnowledge(self.store).revise_item(item_id, patch)

    def addLink(self, origin, target, label):
        return ReviewedKnowledge(self.store).create_link(origin, target, label)

    def reviewLink(self, link_id, status, comment=None):
        return ReviewedKnowledge(self.store).review_link(link_id, status, comment)

    def editLink(self, link_id, patch):
        return ReviewedKnowledge(self.store).revise_link(link_id, patch)

    create_thread = createThread
    edit_source = editSource
    finish_thread = finish
    add_item = addItem
    edit_item = editItem
    add_link = addLink
    edit_link = editLink
    review_link = reviewLink
