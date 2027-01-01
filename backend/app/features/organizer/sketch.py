"""Build a short, evidence-backed sketch without changing journals or saved links."""
import hashlib
import json
import logging

from backend.app.core.errors import InputError
from backend.app.core.logging import diagnostic, failure_details
from .evidence import evidence_exists
from .recall import WITHHELD, recall_passages, _lexical
from .today import TodayEvidence


def sketch_context(evidence, root, anchor):
    graph = evidence.connection_map(root)
    rejected = set()
    for link in evidence.prepared.feedback:
        if link["status"] == "irrelevant":
            ids = {evidence.items.get(link[key], {}).get("sourceId") or link[key] for key in ("from", "to")}
            if root["id"] in ids:
                rejected.update(ids)

    journals = {
        s["id"]: s for s in evidence.sources.values()
        if s["id"] != root["id"] and s["id"] not in rejected and s["type"] == "journal"
        and not evidence.originals[s["id"]].get("transcriptOnly")
        and s["status"] == "ready" and s.get("createdAt", "") <= root.get("createdAt", "")
    }
    passages = {}
    seen = set()

    def add(passage, ref=None):
        key = (passage["sourceId"], passage["version"], passage["quote"])
        if key in seen or WITHHELD in passage["quote"] or not passage["quote"].strip():
            return
        seen.add(key)
        passages[f"p{len(passages)}"] = {**passage, **({"anchor": ref} if ref else {})}

    # A pin is an edge reference, never arbitrary client-provided journal text.
    linked = []
    for edge in graph["connections"]:
        for prefix, side in (("a", "from"), ("b", "to")):
            passage = edge[side]
            if passage["sourceId"] not in journals:
                continue
            ref = prefix + edge["id"]
            if ref == anchor:
                add(passage, ref)
            linked.append((passage, ref))
    for passage, ref in linked:
        if len(passages) >= 48:
            break
        add(passage, ref)

    # Supplement graph evidence with relevant transcript windows, including
    # journals that never had a saved edge. Retrieval never assigns motives.
    candidates = []
    for journal in journals.values():
        for text in recall_passages(journal["text"]):
            candidates.append({"id": len(candidates), "text": text, "sourceId": journal["id"],
                               "version": journal.get("sourceVersion", 1)})
    scores = _lexical(root["text"].replace(WITHHELD, ""), candidates)
    covered = set()
    for index in sorted(scores, key=scores.get, reverse=True):
        c = candidates[index]
        if c["sourceId"] not in covered:
            ref = "window-" + hashlib.sha256(json.dumps(c, sort_keys=True).encode()).hexdigest()[:24]
            add({"sourceId": c["sourceId"], "version": c["version"], "quote": c["text"]}, ref)
            covered.add(c["sourceId"])
            if len(covered) == 8:
                break

    starting_point = next((k for k, p in passages.items() if anchor and p.get("anchor") == anchor), None)
    if anchor and not starting_point:
        raise InputError("That starting point is no longer available. Reset it to try again.", 409)
    transcript = root["text"]
    if len(transcript) > 24000:
        transcript = transcript[:12000] + "\n[gap]\n" + transcript[-12000:]
    earlier = [{"id": key, "title": journals[p["sourceId"]]["title"][:120], "quote": p["quote"][:1200]}
               for key, p in passages.items()]
    return {"today": transcript, "earlier": earlier, "startingPoint": starting_point}, passages


def validate_sketch(raw, root, context, passages):
    def cue(value, needs_history=False):
        text = value["text"].strip()
        why = value["why"].strip()
        quote = value["todayQuote"].strip()
        ids = value["ids"]
        if (not text or len(text) > 150 or not why or len(why) > 450 or len(quote) > 800
                or not evidence_exists(context["today"], quote) or not evidence_exists(root["text"], quote)
                or WITHHELD in quote or not isinstance(ids, list) or len(ids) > 3
                or (needs_history and not ids) or any(i not in passages for i in ids)):
            raise ValueError("Unsupported sketch cue")
        today = {"sourceId": root["id"], "version": root.get("sourceVersion", 1), "quote": quote}
        earlier = []
        for key in dict.fromkeys(ids):
            passage = passages[key]
            excerpt = (value.get("excerpts") or {}).get(key)
            if evidence_exists(passage["quote"], excerpt):
                passage = {**passage, "quote": excerpt.strip()}
            earlier.append(passage)
        return {"text": text, "why": why, "passage": today, "earlier": earlier}

    intention = cue(raw["intention"])
    if context["startingPoint"] and context["startingPoint"] not in raw["intention"]["ids"]:
        raise ValueError("Missing starting point")
    branches = []
    if raw.get("tension"):
        branches.append({"kind": "now", "label": "Competing pulls" if raw.get("conflict") is True
                         else "What I’m facing", "cues": [cue(raw["tension"])]})
    if raw.get("connections"):
        connections = [cue(c, True) for c in raw["connections"][:2]]
        branches.append({"kind": "past", "label": "What I remember", "cues": connections})
    result = {"root": {"label": "A possible intention", "cues": [intention]}, "branches": branches}
    if raw.get("direction"):
        result["end"] = {"label": "What I’m considering", "cues": [cue(raw["direction"])]}
    return result


async def reflection_sketch(memory, source_id, body):
    evidence = TodayEvidence(memory)
    root = evidence.reflection(source_id)
    if body.get("version", 1) != root.get("sourceVersion", 1):
        raise InputError("The reflection changed. Refresh to see the current version.", 409)
    if WITHHELD in root["text"] and not root["text"].replace(WITHHELD, "").strip():
        raise InputError("No shareable passage is available for this reflection.", 409)
    if not memory.provider.configured or not hasattr(memory.provider, "reflection_sketch"):
        raise InputError("AI is unavailable.", 503)
    context, passages = sketch_context(evidence, root, body.get("anchor"))
    key = hashlib.sha256(json.dumps([source_id, root.get("sourceVersion", 1), context, passages],
                                    sort_keys=True).encode()).digest()
    cache = memory.sketch_cache
    if key in cache and body.get("refresh") is not True:
        return cache[key]
    try:
        with evidence.prepared.requests(memory.store.read):
            raw = await memory.provider.reflection_sketch(context)
        evidence.prepared.require_current(memory.store.read())
        result = validate_sketch(raw, root, context, passages)
    except InputError:
        raise
    except Exception as error:
        diagnostic("reflection.sketch_failed", level=logging.WARNING, **failure_details(error))
        raise InputError("Couldn’t get an AI sketch with verified passages.", 503) from error
    if len(cache) >= 24 and key not in cache:
        cache.pop(next(iter(cache)))
    cache[key] = result
    return result
