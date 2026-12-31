"""Prepared personal evidence owns consent across reflection and memory assistance."""
from __future__ import annotations

import hashlib
import json
import re
from copy import deepcopy
from dataclasses import dataclass
from datetime import date
from contextlib import contextmanager
from contextvars import ContextVar

from ...core.errors import InputError
from .evidence import (achievement_rejected, evidence_source, endpoint_evidence,
                       evidence_exists, owner_entry_source, passage_identity, passage_start)

KINDS = ("project", "idea", "learning", "question", "example",
         "task", "belief", "goal", "achievement", "happy", "cue")

# Task-local scope carries the prepared evidence boundary through multi-request
# adapters without making transports reconstruct consent or version rules.
_request_guard = ContextVar("assistance_request_guard", default=None)


def require_current_request():
    guard = _request_guard.get()
    if guard is not None:
        guard()

def _contains(text, quote):
    return bool(quote.strip()) and ' '.join(quote.split()).casefold() in ' '.join(text.split()).casefold()


def _excluded(state):
    quotes = []
    for item in state['items']:
        if item['kind'] == 'example' and (item.get('hidden') or item['status'] == 'dismissed' or item.get('reuseEligible') is False):
            for entry in [item, *item.get('history', [])]:
                for field in ['quote', 'event']:
                    value = entry.get(field)
                    if isinstance(value, str) and value.strip():
                        quotes.extend([value, re.sub(r'^#{1,6}\s+', '', value, flags=re.M)])
    return list(dict.fromkeys(quotes))


def assistance_text(state, text):
    for quote in sorted(_excluded(state), key=len, reverse=True):
        pattern = r'\s+'.join(re.escape(word) for word in quote.strip().split())
        if pattern:
            text = re.sub(pattern, '[Memory withheld from assistance]', text, flags=re.IGNORECASE)
    return text


def assistance_feedback(state):
    records = []
    for link in state['links']:
        copy = {key: link[key] for key in ['id', 'from', 'to', 'status',
                                           'origin', 'fromVersion', 'toVersion'] if key in link}
        for field in ['label', 'reason', 'fromQuote', 'toQuote']:
            copy[field] = assistance_text(state, link.get(field, ''))
        copy['comments'] = [
            {**comment, 'text': assistance_text(state, comment['text'])} for comment in link.get('comments', [])]
        records.append(copy)
    return records


def eligible_items(state):
    excluded = _excluded(state)
    result = []
    for item in state['items']:
        if item['status'] != 'confirmed' or item.get('hidden') or (item['kind'] == 'example' and item.get('reuseEligible') is False) or any(_contains(item.get('quote', ''), quote) or _contains(quote, item.get('quote', '')) for quote in excluded):
            continue
        copy = deepcopy(item)
        copy['history'] = []
        copy.pop('proposedTopics', None)
        for key in ['title', 'description', 'event', 'meaning', 'lesson', 'quote', 'topic', 'topicPlacementReason', 'currentState', 'outcome', 'motivation', 'finishCriteria', 'theme']:
            if isinstance(copy.get(key), str):
                copy[key] = assistance_text(state, copy[key])
        result.append(copy)
    return result


def _segments(state, source):
    text = ' '.join(source['text'].split()).casefold()
    withheld = []
    for quote in _excluded(state):
        normalized = ' '.join(quote.split()).casefold()
        cursor = 0
        while normalized and (start := text.find(normalized, cursor)) >= 0:
            withheld.append((start, start + len(normalized)))
            cursor = start + len(normalized)
    result, cursor = [], 0
    for segment in source.get('segments', []):
        passage = ' '.join(segment['text'].split()).casefold()
        if not passage:
            continue
        start = text.find(passage, cursor)
        while start >= 0 and ((passage[0].isalnum() and start and text[start-1].isalnum()) or (passage[-1].isalnum() and start+len(passage) < len(text) and text[start+len(passage)].isalnum())):
            start = text.find(passage, start+1)
        if start < 0:
            continue
        end = start + len(passage)
        cursor = end
        if not any(start < stop and end > begin for begin, stop in withheld):
            result.append(deepcopy(segment))
    return result


def eligible_sources(state):
    result = []
    for source in state['sources']:
        if not source['text'].strip() and not any(n.get('text', '').strip() for n in source.get('additionalNotes', [])):
            continue
        copy = {key: source[key] for key in ['id', 'type', 'origin', 'createdAt', 'digest', 'status',
                                             'sourceVersion', 'threadId', 'promptedBy', 'audioFile', 'audioType', 'recordedAt', 'provenance'] if key in source}
        copy.update(title=assistance_text(state, source['title']), text=assistance_text(state, source['text']), segments=_segments(
            state, source), contextDigest=hashlib.sha256(json.dumps([source['text'], source.get('segments', [])], ensure_ascii=False).encode()).hexdigest())
        if source.get('additionalNotes'):
            copy['additionalNotes'] = [{**{key: deepcopy(note[key]) for key in ('id', 'at', 'provenance') if key in note},
                                       'text': assistance_text(state, note['text'])}
                                      for note in source['additionalNotes']]
        result.append(copy)
    return result


def _without_word_times(source):
    # Keep word timings out of model prompts while preserving the saved evidence.
    result = dict(source)
    if "segments" in source:
        result["segments"] = [{k: v for k, v in segment.items() if k != "wordStarts"}
                              for segment in source["segments"]]
    if "versions" in source:
        result["versions"] = [_without_word_times(v) for v in source["versions"]]
    return result


def _digest(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def _topics(state):
    return [{**topic, "title": assistance_text(state, topic["title"]),
             "description": assistance_text(state, topic["description"])} for topic in state.get("topics", [])]


def _policy_digest(state):
    # Processing flags/revision are operational; owner decisions are evidence policy.
    return _digest([_excluded(state), eligible_items(state), assistance_feedback(state), _topics(state)])


def _source_digest(source):
    return _digest([source.get("sourceVersion", 1), source.get("title"), source.get("text"),
                    source.get("segments", []), source.get("versions", []),
                    source.get("additionalNotes", []), source.get("provenance"),
                    bool(source.get("hidden")), source.get("status") == "dismissed"])


def _same_source(snapshot, source):
    if snapshot.get("contextDigest"):
        return snapshot["contextDigest"] == source.get("contextDigest") and snapshot.get("sourceVersion", 1) == source.get("sourceVersion", 1)
    return snapshot["text"] == source["text"] and snapshot.get("segments", []) == source.get("segments", []) and snapshot.get("sourceVersion", 1) == source.get("sourceVersion", 1)


@dataclass
class PreparedEvidence:
    current: list
    sources: list
    items: list
    feedback: list
    topics: list
    coverage: dict
    revision: int
    _policy: str
    _originals: dict
    _direction: list
    _audio_ids: set

    def require_current(self, state):
        originals = {s["id"]: s for s in state["sources"]}
        if self._policy != _policy_digest(state) or any(
                identifier not in originals or digest != _source_digest(originals[identifier])
                for identifier, digest in self._originals.items()):
            raise InputError("A source or assistance permission changed during analysis. Retry to use its corrected evidence.")

    @contextmanager
    def requests(self, read_state):
        guard = lambda: self.require_current(read_state())
        guard()
        token = _request_guard.set(guard)
        try:
            yield
        finally:
            _request_guard.reset(token)

    def memory_context(self):
        citations = []
        for item in self.items:
            source_id = item.get("sourceId")
            href = f"/?view=Library&id={source_id}" if source_id else f"/?view={'Examples' if item['kind']=='example' else 'Direction' if item['kind']=='goal' else 'Learnings'}&id={item['id']}"
            if source_id and item.get("sourceVersion"):
                href += f"&version={item['sourceVersion']}"
            citation = {"id": item["id"], "itemId": item["id"], "title": item["title"],
                        "quote": item.get("quote") or item.get("event") or item["description"], "href": href}
            if source_id:
                citation["sourceId"] = source_id
                if source_id in self._audio_ids:
                    citation["audio"] = f"/api/sources/{source_id}/audio"
                    if item.get("start") is not None:
                        citation["startSeconds"] = item["start"]
            citations.append(citation)
        for source in self.sources:
            citation = {"id": source["id"], "sourceId": source["id"], "title": source["title"],
                        "quote": source["text"], "href": f"/?view=Library&id={source['id']}"}
            if source.get("audioFile"):
                citation["audio"] = f"/api/sources/{source['id']}/audio"
            citations.append(citation)
        return {"items": self.items, "sources": [_without_word_times(s) for s in self.sources], "direction": self._direction,
                "citations": citations, "coverage": self.coverage}

    def accept_analysis(self, raw, state, mode):
        self.require_current(state)
        return validate_analysis(raw, self.current, self.sources, state, mode, self.items)

    def accept_answer(self, generated, state):
        self.require_current(state)
        allowed = {citation["id"] for citation in self.memory_context()["citations"]}
        if not isinstance(generated, dict) or not isinstance(generated.get("answer"), str) or not generated["answer"].strip() or not isinstance(generated.get("citationIds"), list) or not generated["citationIds"] or any(not isinstance(c, str) or c not in allowed for c in generated["citationIds"]):
            raise ValueError("Unsupported answer citations")
        return generated["answer"]


class AssistanceEvidence:
    """Prepare safe evidence and accept results against the same owner decisions."""

    def __init__(self, store):
        self.store = store

    def prepare_recall(self):
        """Snapshot eligible current sources and confirmed knowledge for external recall."""
        state = self.store.read()
        visible = {s['id'] for s in state['sources'] if not s.get('hidden') and s.get('status') != 'dismissed'}
        sources = [s for s in eligible_sources(state) if s['id'] in visible]
        items = [i for i in eligible_items(state)
                 if (not i.get('sourceId') or i['sourceId'] in visible)
                 and not (i['kind'] == 'achievement' and achievement_rejected(state, i))]
        return self._prepared(state, [], sources, items, {})

    def _prepared(self, state, current, sources, items, coverage):
        used = {s["id"] for s in [*current, *sources]}
        return PreparedEvidence(current=deepcopy(current), sources=sources, items=items,
            feedback=assistance_feedback(state), topics=_topics(state), coverage=coverage,
            revision=state["revision"], _policy=_policy_digest(state),
            _direction=[i for i in eligible_items(state) if i["kind"] == "goal"],
            _audio_ids={s["id"] for s in state["sources"] if s.get("audioFile")},
            _originals={s["id"]: _source_digest(s) for s in state["sources"] if s["id"] in used})

    async def memory(self, query, selector):
        if not isinstance(query, str) or not query.strip() or len(query) > 8000:
            raise InputError("Ask a question or specify a topic in up to 8,000 characters.")
        state = self.store.read()
        all_items, all_sources = eligible_items(state), eligible_sources(state)
        candidates = [{"id": i["id"], "text": "\n".join(i.get(field, "") for field in ["title", "description", "event", "meaning", "lesson", "topic", "quote"])} for i in all_items] + [{"id": s["id"], "text": s["title"]+"\n"+s["text"]} for s in all_sources]
        pending = self._prepared(state, [], all_sources, all_items, {})
        with pending.requests(self.store.read):
            selected = await selector.select(query, candidates)
        latest = self.store.read()
        item_by_id = {i["id"]: i for i in eligible_items(latest)}
        source_by_id = {s["id"]: s for s in eligible_sources(latest)}
        original_items = {i["id"]: i for i in all_items}
        original_sources = {s["id"]: s for s in all_sources}
        items = [item_by_id[i] for i in selected["ids"] if i in item_by_id and original_items.get(i) == item_by_id[i]][:20]
        sources = [source_by_id[i] for i in selected["ids"] if i in source_by_id and original_sources.get(i) == source_by_id[i]][:12]
        coverage = {"saved": len(latest["sources"]), "usable": len(source_by_id), "method": selected["method"]}
        if selected.get("error"):
            coverage["error"] = selected["error"]
        return self._prepared(latest, [], sources, items, coverage)

    async def reflection(self, current, selector=None):
        state = self.store.read()
        all_sources, all_items = eligible_sources(state), eligible_items(state)
        safe_by_id = {s["id"]: s for s in all_sources}
        for snapshot in current:
            if snapshot["id"] not in safe_by_id or not _same_source(snapshot, safe_by_id[snapshot["id"]]):
                raise InputError("A source changed during analysis. Retry to use its corrected evidence.")
        current = [safe_by_id[s["id"]] for s in current]
        current_ids = {s["id"] for s in current}
        related = [s for s in all_sources if s["status"] == "ready" and not any(
            c["id"] == s["id"] or c.get("threadId") and c.get("threadId") == s.get("threadId") for c in current)]
        query = "\n".join(s["text"] for s in current)
        pending = self._prepared(state, current, related, all_items, {})
        with pending.requests(self.store.read):
            recall = await selector.select(query, [{"id": s["id"], "text": s["title"]+"\n"+s["text"]} for s in related]) if selector else {"ids": [s["id"] for s in all_sources if s["id"] not in current_ids][:8], "method": "word matches"}
        pending.require_current(self.store.read())
        candidates = [i for i in all_items if i["kind"] == "achievement" and not achievement_rejected(state, i)]
        with pending.requests(self.store.read):
            selected = await selector.select(query, [{"id": i["id"], "text": "\n".join(str(i.get(k) or "") for k in ("title", "description", "event", "meaning", "quote"))} for i in candidates]) if selector else {"ids": []}
        latest = self.store.read()
        pending.require_current(latest)
        confirmed, available = eligible_items(latest), eligible_sources(latest)
        by_id = {s["id"]: s for s in available}
        # Never send a corrected journal against the earlier caller's evidence.
        for snapshot in current:
            if snapshot["id"] not in by_id or not _same_source(snapshot, by_id[snapshot["id"]]):
                raise InputError("A source changed during analysis. Retry to use its corrected evidence.")
        safe_current = [by_id[s["id"]] for s in current]
        original_items = {i["id"]: i for i in all_items}
        achievements = [i for identifier in selected["ids"] for i in confirmed if i["id"] == identifier and i["kind"] == "achievement" and not achievement_rejected(latest, i) and original_items.get(identifier) == i][:5]
        original_sources = {s["id"]: s for s in all_sources}
        recalled = [by_id[identifier] for identifier in recall["ids"][:12] if identifier in by_id and original_sources.get(identifier) == by_id[identifier]]
        prompted = [s for s in available if any(c.get("promptedBy") == s["id"] for c in current) and s["id"] not in current_ids]
        cited = [s for s in available if any(i.get("sourceId") == s["id"] for i in achievements)]
        for source in cited:
            original = next(s for s in latest["sources"] if s["id"] == source["id"])
            source["versions"] = []
            for version in original.get("versions", []):
                if not any(i.get("sourceId") == source["id"] and i.get("sourceVersion") == version["version"] for i in achievements):
                    continue
                safe = (eligible_sources({**latest, "sources": [evidence_source(original, version["version"])]}) or [{"text": "", "segments": []}])[0]
                source["versions"].append({**version, "text": safe["text"], "segments": safe["segments"]})
        sources = list({s["id"]: s for s in [*recalled, *prompted, *cited]}.values())
        error = recall.get("error") or selected.get("error")
        coverage = {"method": recall["method"], **({"error": error} if error else {})}
        return self._prepared(latest, [_without_word_times(s) for s in safe_current],
                              [_without_word_times(s) for s in sources], [*achievements, *[i for i in confirmed if i["kind"] != "achievement"]], coverage)


def validate_analysis(raw, current, context, state, mode, supplied_knowledge=None):
    from .direction import directionFields
    from .knowledge import now
    current_ids = {s["id"] for s in current}
    supplied = {s["id"] for s in current + context}
    source_map = {s["id"]: s for s in eligible_sources(state) if s["id"] in supplied}
    originals = {s["id"]: s for s in state["sources"]}
    allowed = [i for i in eligible_items(state) if supplied_knowledge is None or any(
        p["id"] == i["id"] for p in supplied_knowledge)]
    items, links = [], []
    for r in raw.get("items", []) if mode == "organize" and isinstance(raw.get("items"), list) else []:
        if not isinstance(r, dict):
            continue
        source = source_map.get(str(r.get("sourceId")))
        if not source or source["id"] not in current_ids or not isinstance(r.get("title"), str) or not r["title"].strip() or not isinstance(r.get("description"), str) or not r["description"].strip() or not evidence_exists(source["text"], r.get("quote")) or not evidence_exists(originals[source["id"]]["text"], r.get("quote")) or r.get("kind") not in (*KINDS, "context"):
            continue
        kind = "context" if r["kind"] == "task" and re.fullmatch(
            r"(?:so\s+)?test(?:\s+it)?[.!]?", r["quote"].strip(), re.I) else r["kind"]
        evidence = passage_identity(source, r["quote"])
        previous = next((i for i in state["items"] if i.get("sourceId") == source["id"] and i.get("proposalKind", i["kind"]) == kind and passage_identity(
            evidence_source(originals[source["id"]], i.get("sourceVersion")), i["quote"]) == evidence), None)
        if previous:
            if previous["status"] == "suggested":
                previous.update(title=r["title"].strip()[:300],
                                description=r["description"].strip())
            continue
        key = hashlib.sha256(f"{source['id']}:{kind}:{evidence}".encode()).hexdigest()[:24]
        if any(i["id"] == key for i in items):
            continue
        parent = next((i for i in state["items"] if i["id"] == r.get(
            "parentId") and i["status"] == "confirmed" and i["kind"] in ("project", "idea")), None)
        topic_ids = r.get("topicIds") if isinstance(r.get("topicIds"), list) else []
        proposed_topics = r.get("proposedTopics") if isinstance(
            r.get("proposedTopics"), list) else []
        topic_ids = [value for value in topic_ids if isinstance(value, str) and any(
            topic["id"] == value for topic in state.get("topics", []))]
        topic_ids.extend(topic["id"] for topic in state.get("topics", []) if any(
            title.strip().lower() == topic["title"].lower() for title in str(r.get("topic") or "").split(",")))
        proposed_topics = [{"title": topic["title"].strip(), "description": topic["description"].strip()} for topic in proposed_topics if isinstance(topic, dict) and isinstance(topic.get("title"), str) and topic["title"].strip() and len(
            topic["title"]) <= 300 and isinstance(topic.get("description"), str) and len(topic["description"]) <= 20000 and not any(saved["title"].lower() == topic["title"].strip().lower() for saved in state.get("topics", []))][:10]
        item = {
            "id": key, "kind": kind, "proposalKind": kind,
            "title": r["title"].strip()[:300], "description": r["description"].strip(),
            "quote": r["quote"], "sourceId": source["id"], "sourceVersion": source.get("sourceVersion", 1),
            "topic": str(r.get("topic") or ""), "topicIds": list(dict.fromkeys(topic_ids)),
            "proposedTopics": proposed_topics, "status": "suggested", "lane": "Later",
            "done": False, "hidden": False, "history": [], "createdAt": now(),
        }
        if parent:
            item["parentId"] = parent["id"]
        start = passage_start(source, r["quote"])
        if start is not None:
            item["start"] = start
        for field in ("currentState", "outcome", "motivation", "event", "meaning", "lesson", "topicPlacementReason"):
            if isinstance(r.get(field), str) and len(r[field]) <= 20000:
                item[field] = r[field]
        if isinstance(r.get("eventDate"), str) and r["eventDate"] in r["quote"]:
            try:
                if date.fromisoformat(r["eventDate"]).isoformat() == r["eventDate"]:
                    item["eventDate"] = r["eventDate"]
            except ValueError:
                pass
        try:
            directionFields(item, r, state)
        except Exception:
            continue
        items.append(item)
    for r in raw.get("links", []) if isinstance(raw.get("links"), list) else []:
        if not isinstance(r, dict):
            continue
        origin = source_map.get(str(r.get("from")))
        permitted = next((i for i in allowed if i["id"] == r.get("to")), None)
        target_item = next(
            (i for i in state["items"] if permitted and i["id"] == permitted["id"]), None)
        target_source = source_map.get(str(r.get("to"))) or source_map.get(
            str((target_item or {}).get("sourceId")))
        target = evidence_source(originals[target_source["id"]], target_item.get(
            "sourceVersion")) if target_source and target_item else target_source
        if not target and target_item and not target_item.get("sourceId"):
            target = owner_entry_source(target_item)
        target_id = (target_item or target or {}).get("id")
        if not origin or not target or origin["id"] == target_id or origin["id"] not in current_ids or not target_item and target["id"] in current_ids or not evidence_exists(origin["text"], r.get("fromQuote")) or not endpoint_evidence(state, origin["id"], r.get("fromQuote"), origin.get("sourceVersion")) or not evidence_exists(target["text"], r.get("toQuote")) or not endpoint_evidence(state, target_id, r.get("toQuote"), target.get("sourceVersion")) or target_item and not evidence_exists(permitted["quote"] if target_item.get("sourceId") else owner_entry_source(permitted)["text"], r.get("toQuote")) or target_item and target_item["kind"] == "achievement" and achievement_rejected(state, target_item) or not isinstance(r.get("reason"), str) or not r["reason"].strip() or not isinstance(r.get("label"), str) or not r["label"].strip():
            continue
        from_evidence, to_evidence = passage_identity(
            origin, r["fromQuote"]), passage_identity(target, r["toQuote"])
        previous = next((l for l in state["links"] if l["from"] == origin["id"] and l["to"] == target_id and passage_identity(evidence_source(originals[origin["id"]], l.get("fromVersion")), l["fromQuote"]) == from_evidence and passage_identity(
            owner_entry_source(target_item, l.get("toVersion")) if target_item and not target_item.get("sourceId") else evidence_source(originals[target_source["id"]], l.get("toVersion") or (target_item or {}).get("sourceVersion")), l["toQuote"]) == to_evidence), None)
        if previous:
            if previous["status"] == "suggested":
                previous.update(label=r["label"].strip(), reason=r["reason"].strip())
            continue
        key = hashlib.sha256(
            f"{origin['id']}:{target_id}:{from_evidence}:{to_evidence}".encode()).hexdigest()[:24]
        if not any(l["id"] == key for l in links):
            links.append({"origin": "ai", "id": key, "from": origin["id"], "to": target_id, "label": r["label"], "reason": r["reason"], "fromQuote": r["fromQuote"], "toQuote": r["toQuote"], "fromVersion": origin.get(
                "sourceVersion", 1), "toVersion": target.get("sourceVersion", 1), "status": "suggested", "comments": []})
    return {"items": items, "links": links}
