"""Original passage identities and version-aware evidence checks."""
import math
import re


def normalized(text):
    return re.sub(r"\s+", " ", text or "")


def evidence_exists(text, quote):
    return isinstance(quote, str) and bool(quote.strip()) and normalized(quote).strip() in normalized(text)


def valid_word_starts(segment):
    starts = segment.get("wordStarts")
    end = segment.get("end")
    return (isinstance(starts, list) and len(starts) == len(segment["text"].split()) > 0
            and starts[0] == segment["start"]
            and all(type(at) in (int, float) and math.isfinite(at) and (end is None or at <= end)
                    for at in starts)
            and all(a <= b for a, b in zip(starts, starts[1:])))


def passage_start(source, quote):
    if not evidence_exists(source.get("text", ""), quote):
        return None
    text, cursor = normalized(source["text"]), 0
    quote = normalized(quote).strip()
    start = text.index(quote)
    for segment in source.get("segments", []):
        passage = normalized(segment.get("text", "")).strip()
        at = segment.get("start")
        if not passage or not isinstance(at, (int, float)) or at < 0:
            continue
        offset = text.find(passage, cursor)
        if offset < 0:
            continue
        if offset <= start < offset + len(passage):
            if valid_word_starts(segment):
                return segment["wordStarts"][passage.count(" ", 0, start - offset)]
            return at
        if start < offset < start + len(quote):
            return at
        cursor = offset + len(passage)


def passage_identity(source, quote):
    text, quote = normalized(source.get("text", "")).strip(), normalized(quote).strip()
    start = text.find(quote)
    if start < 0 or not quote:
        return None
    end, cursor, passages = start + len(quote), 0, []
    for match in re.finditer(r"[^.!?。！？]+[.!?。！？]*\s*", text):
        passage = match.group()
        if cursor < end and cursor + len(passage) > start:
            passages.append(passage.strip())
        cursor += len(passage)
    return " ".join(passages)


def endpoint_source(state, endpoint):
    item = next((i for i in state["items"] if i["id"] == endpoint), {})
    return next((s for s in state["sources"] if s["id"] in (endpoint, item.get("sourceId"))), None)


def evidence_source(source, version=None):
    if version is None or version == source.get("sourceVersion", 1):
        return source
    snapshot = next((v for v in source.get("versions", []) if v["version"] == version), None)
    return {**source, "text": snapshot["text"] if snapshot else "", "segments": snapshot.get("segments", []) if snapshot else [], "sourceVersion": version}


def owner_entry_source(item, version=None):
    history = item.get("history", [])
    version = version or len(history) + 1
    entry = item if version == len(
        history) + 1 else history[version - 1] if 0 < version <= len(history) else {}
    text = "\n".join(entry[k] for k in ("quote", "title", "description", "event", "meaning", "lesson") if isinstance(
        entry.get(k), str) and entry[k].strip()) if not entry.get("sourceId") else ""
    return {"id": item["id"], "title": entry.get("title", item["title"]), "type": "note", "origin": "historical", "text": text, "createdAt": item["createdAt"], "digest": "owner-entry", "segments": [], "status": "ready", "sourceVersion": version}


def endpoint_evidence(state, endpoint, quote, version=None):
    source = endpoint_source(state, endpoint)
    item = next((i for i in state["items"] if i["id"] == endpoint), None)
    if item and not item.get("sourceId"):
        return evidence_exists(owner_entry_source(item, version)["text"], quote)
    return bool(source) and (not item or evidence_exists(item.get("quote", ""), quote)) and evidence_exists(evidence_source(source, version or (item or {}).get("sourceVersion"))["text"], quote)


def achievement_rejected(state, item):
    original = next((i for i in state["items"] if i["id"] == item["id"]), item)
    for link in state["links"]:
        if link["status"] != "irrelevant":
            continue
        if link["to"] == item["id"]:
            return True
        if link["to"] != item.get("sourceId"):
            continue
        source = endpoint_source(state, item.get("sourceId"))
        if not source:
            continue
        cited = evidence_source(source, link.get("toVersion"))
        for entry in [original, *original.get("history", [])]:
            quote = entry.get("quote", "")
            if entry.get("sourceId") == source["id"] and evidence_exists(cited["text"], quote) and (evidence_exists(quote, link.get("toQuote", "")) or evidence_exists(link.get("toQuote", ""), quote) or bool(passage_identity(cited, link.get("toQuote", ""))) and passage_identity(cited, quote) == passage_identity(cited, link.get("toQuote", ""))):
                return True
    return False


evidenceExists = evidence_exists
passageStart = passage_start
passageIdentity = passage_identity
endpointSource = endpoint_source
evidenceSource = evidence_source
ownerEntrySource = owner_entry_source
endpointEvidence = endpoint_evidence
achievementRejected = achievement_rejected
