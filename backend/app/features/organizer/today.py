"""Turn a saved voice journal and its recalled passages into a short plan."""
import logging

from backend.app.core.errors import InputError
from backend.app.core.logging import diagnostic, failure_details
from .assistance import assistance_text
from .evidence import endpoint_evidence, endpoint_source, evidence_exists, evidence_source, passage_start


async def today_plan(memory, source_id):
    prepared = memory.assistance.prepare_recall()
    sources = {source["id"]: source for source in prepared.sources}
    source = sources.get(source_id)
    if not source or source["origin"] != "current" or not source["text"].strip():
        raise InputError("Save a reflection with a transcript first.")
    if source["status"] not in ("ready", "failed"):
        raise InputError("Wait for the journal to finish processing.", 409)

    state = memory.store.read()
    prepared.require_current(state)
    items = {item["id"]: item for item in prepared.items}
    moments = []
    seen_sources = set()
    for link in prepared.feedback:
        if link["from"] != source_id or link["status"] == "irrelevant":
            continue
        if (link.get("fromVersion", 1) != source.get("sourceVersion", 1)
                or not evidence_exists(source["text"], link["fromQuote"])):
            continue
        endpoint = link["to"]
        if endpoint not in sources and endpoint not in items:
            continue
        original = endpoint_source(state, endpoint)
        if not original or original["id"] not in sources or original["id"] in seen_sources:
            continue
        quote = link["toQuote"]
        version = link.get("toVersion") or items.get(endpoint, {}).get("sourceVersion") or original.get("sourceVersion", 1)
        if not endpoint_evidence(state, endpoint, quote, version):
            continue
        earlier = evidence_source(original, version)
        if not evidence_exists(assistance_text(state, earlier["text"]), quote):
            continue
        moment = {"id": link["id"], "sourceId": original["id"], "version": version,
                  "title": sources[original["id"]]["title"], "quote": quote, "reason": link["reason"]}
        if original.get("audioFile"):
            start = passage_start(earlier, quote)
            if start is not None:
                moment["startSeconds"] = max(0, start - 3)
        moments.append(moment)
        seen_sources.add(original["id"])
        if len(moments) == 2:
            break

    result = {"moments": moments, "tasks": []}
    if not memory.provider.configured or not hasattr(memory.provider, "suggest_tasks"):
        return {**result, "error": "Task suggestions are unavailable. Your journal is saved."}

    projects = {i["id"]: i for i in items.values() if i["kind"] in ("project", "idea") and not i.get("done")}
    lane_order = {"Now": 0, "Next": 1, "Later": 2}
    open_tasks = sorted(
        (i for i in items.values() if i["kind"] == "task" and not i.get("done") and i.get("parentId") in projects),
        key=lambda i: lane_order.get(i.get("lane"), 2),
    )[:60]
    candidates = [{"id": i["id"], "title": i["title"], "description": i["description"][:500],
                   "project": projects[i["parentId"]]["title"]} for i in open_tasks]
    allowed = {task["id"]: task["title"] for task in candidates}
    try:
        with prepared.requests(memory.store.read):
            suggestions = await memory.provider.suggest_tasks(source["text"][:12000], moments, candidates)
        prepared.require_current(memory.store.read())
        result["tasks"] = validate_tasks(suggestions, allowed)
    except InputError:
        raise
    except Exception as failure:
        prepared.require_current(memory.store.read())
        diagnostic("today.tasks_failed", level=logging.WARNING, **failure_details(failure))
        result["error"] = "Couldn’t suggest tasks. Your journal is saved. Try again."
    return result


def validate_tasks(response, allowed):
    suggestions = response.get("tasks") if isinstance(response, dict) else None
    if not isinstance(suggestions, list) or not 2 <= len(suggestions) <= 3:
        raise ValueError("Expected two or three suggestions")
    tasks, seen = [], set()
    for suggestion in suggestions:
        if not isinstance(suggestion, dict):
            raise ValueError("Invalid suggestion")
        if "taskId" in suggestion:
            identifier = suggestion["taskId"]
            if not isinstance(identifier, str) or identifier not in allowed:
                raise ValueError("Unknown task")
            task = {"taskId": identifier, "title": allowed[identifier]}
        else:
            title = suggestion.get("title")
            if not isinstance(title, str) or not 0 < len(title.strip()) <= 180:
                raise ValueError("Invalid suggestion title")
            task = {"title": " ".join(title.split())}
        normalized = task["title"].casefold()
        if normalized in seen:
            raise ValueError("Duplicate suggestions")
        seen.add(normalized)
        tasks.append(task)
    return tasks
