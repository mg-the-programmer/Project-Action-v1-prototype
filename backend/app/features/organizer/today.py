"""Build a reflection tree and generate a focused Home checklist."""
import logging
from collections import defaultdict, deque

from backend.app.core.errors import InputError
from backend.app.core.logging import diagnostic, failure_details
from .assistance import assistance_text
from .evidence import endpoint_evidence, evidence_exists, evidence_source, passage_start
from .recall import recall_passages

FOCUSES = ("creative", "productive")
MAX_PLAN_TASKS = 100
JOURNAL_PASSAGE_LIMIT = 30


class TodayEvidence:
    def __init__(self, memory):
        self.prepared = memory.assistance.prepare_recall()
        self.state = memory.store.read()
        self.prepared.require_current(self.state)
        self.sources = {source["id"]: source for source in self.prepared.sources}
        self.originals = {source["id"]: source for source in self.state["sources"]}
        self.items = {item["id"]: item for item in self.prepared.items}
        self.links = {}
        for link in self.prepared.feedback:
            if link["status"] == "irrelevant":
                continue
            self.links.setdefault(link["from"], []).append((link, "from", "to"))
            self.links.setdefault(link["to"], []).append((link, "to", "from"))

    def reflection(self, source_id):
        source = self.sources.get(source_id) if isinstance(source_id, str) else None
        if not source or source["origin"] != "current":
            raise InputError("Save a reflection with a transcript first.")
        if source["status"] not in ("ready", "failed", "needs-transcript"):
            raise InputError("Wait for the journal to finish processing.", 409)
        if not source["text"].strip():
            raise InputError("Save a reflection with a transcript first.")
        return source

    def moments(self, source, endpoint=None, path=()):
        endpoint = endpoint or source["id"]
        path = (*path, source["id"])
        moments, seen = [], set(path)
        # Retain the earlier-note recommendations, then let each grow through its saved connections.
        for link, start, end in self.links.get(endpoint, []):
            anchor = link[start + "Quote"]
            if not self.cites(endpoint, source, anchor, link.get(start + "Version")):
                continue
            target = link[end]
            item = self.items.get(target, {})
            original = self.originals.get(item.get("sourceId", target))
            if not original or original["id"] not in self.sources or original["id"] in seen:
                continue
            version = link.get(end + "Version") or item.get("sourceVersion") or original.get("sourceVersion", 1)
            earlier = evidence_source(original, version)
            quote = link[end + "Quote"]
            if not self.cites(target, earlier, quote, version):
                continue
            moment = {
                "id": link["id"] if start == "from" else f'{link["id"]}:reverse',
                "sourceId": original["id"], "version": version,
                "title": self.sources[original["id"]]["title"], "quote": quote, "anchorQuote": anchor,
                "label": link["label"], "reason": link["reason"], "connections": [],
            }
            if original.get("audioFile"):
                start_seconds = passage_start(earlier, quote)
                if start_seconds is not None:
                    moment["startSeconds"] = max(0, start_seconds - 3)
            if len(path) == 1:
                moment["connections"] = self.moments(earlier, target, path)
                if target != original["id"] and not moment["connections"]:
                    moment["connections"] = self.moments(earlier, path=path)
            moments.append(moment)
            seen.add(original["id"])
            if len(moments) == (3 if len(path) == 1 else 2):
                break
        return moments

    def connection_map(self, root):
        """Keep one node per note and retain every verified edge in the connected component."""
        adjacency = defaultdict(list)
        edges = {}
        root_id = root["id"]
        for link in self.prepared.feedback:
            if link["status"] == "irrelevant":
                continue
            left = self.connection_endpoint(link, "from")
            right = self.connection_endpoint(link, "to")
            if not left or not right or left["sourceId"] == right["sourceId"]:
                continue
            if any(end["sourceId"] == root_id and end["version"] != root.get("sourceVersion", 1)
                   for end in (left, right)):
                continue
            edge = {"id": link["id"], "from": left, "to": right, "label": link["label"], "reason": link["reason"]}
            edges[edge["id"]] = edge
            adjacency[left["sourceId"]].append((right["sourceId"], edge["id"]))
            adjacency[right["sourceId"]].append((left["sourceId"], edge["id"]))

        nodes, included = [], {}
        visited = {root_id}
        queue = deque([root_id])
        while queue:
            parent_id = queue.popleft()
            for source_id, edge_id in adjacency[parent_id]:
                included[edge_id] = edges[edge_id]
                if source_id in visited:
                    continue
                visited.add(source_id)
                nodes.append({"sourceId": source_id, "title": self.sources[source_id]["title"],
                              "parentId": parent_id, "connectionId": edge_id})
                queue.append(source_id)
        return {"nodes": nodes, "connections": list(included.values())}

    def connection_endpoint(self, link, side):
        endpoint = link[side]
        item = self.items.get(endpoint, {})
        source = self.originals.get(item.get("sourceId", endpoint))
        if not source or source["id"] not in self.sources:
            return None
        version = link.get(side + "Version") or item.get("sourceVersion") or source.get("sourceVersion", 1)
        quote = link[side + "Quote"]
        if not self.cites(endpoint, evidence_source(source, version), quote, version):
            return None
        return {"sourceId": source["id"], "version": version, "quote": quote}

    def cites(self, endpoint, source, quote, version):
        current_version = source.get("sourceVersion", 1)
        cited_version = current_version if version is None else version
        if cited_version != current_version or not evidence_exists(assistance_text(self.state, source["text"]), quote):
            return False
        if endpoint == source["id"]:
            original = evidence_source(self.originals[endpoint], cited_version)
            return evidence_exists(original["text"], quote)
        return endpoint_evidence(self.state, endpoint, quote, cited_version)

    def journal_backlog(self, exclude):
        tracked = {normalized_title(todo["title"]) for todo in self.state.get("todos", [])}
        task_ids = {todo.get("taskId") for todo in self.state.get("todos", [])}
        unavailable_projects = {item["id"] for item in self.state["items"]
                                if item["kind"] in ("idea", "project")
                                and (item.get("done") or item.get("hidden") or item["status"] == "dismissed")}
        pending, unavailable = [], []
        for item in self.state["items"]:
            source_id = item.get("sourceId")
            if item["kind"] != "task" or source_id in exclude or source_id not in self.sources:
                continue
            source = self.sources[source_id]
            if source["type"] != "journal":
                continue
            version = item.get("sourceVersion") or source.get("sourceVersion", 1)
            source_version = evidence_source(self.originals[source_id], version)
            quote = item.get("quote", "")
            if not evidence_exists(assistance_text(self.state, source_version["text"]), quote):
                continue
            title = assistance_text(self.state, item["title"])
            journal = {"sourceId": source_id, "version": version, "quote": quote}
            if (item.get("done") or item.get("hidden") or item["status"] not in ("confirmed", "suggested")
                    or item.get("parentId") in unavailable_projects or item["id"] in task_ids
                    or normalized_title(item["title"]) in tracked):
                unavailable.append({"title": title, "journal": journal,
                                    "share": not item.get("hidden") and item["status"] == "confirmed"})
            else:
                pending.append({"id": item["id"], "title": title, "journal": journal,
                                "description": assistance_text(self.state, item.get("description", ""))[:400]})
        return pending, unavailable

    async def journal_passages(self, memory, query, exclude):
        candidates = []
        for source in reversed(self.prepared.sources):
            if source["id"] in exclude or source["type"] != "journal":
                continue
            for quote in recall_passages(source["text"]):
                candidates.append({"id": f"passage-{len(candidates)}",
                                   "sourceId": source["id"], "version": source.get("sourceVersion", 1),
                                   "quote": quote, "title": source["title"]})
        if len(candidates) <= JOURNAL_PASSAGE_LIMIT:
            return candidates
        # Reuse the workspace ranker so long or cross-language archives also surface relevant passages.
        by_id = {candidate["id"]: candidate for candidate in candidates}
        with self.prepared.requests(memory.store.read):
            rankings = await memory.select(query, [
                {"id": c["id"], "text": f'{c["title"]}\n{c["quote"]}'} for c in candidates
            ])
        selected = [by_id[identifier] for identifier in rankings["ids"] if identifier in by_id]
        # Leave room for journals whose pending actions did not match a word in the new recording.
        return list({c["id"]: c for c in [*selected[:22], *candidates]}.values())[:JOURNAL_PASSAGE_LIMIT]

    def open_tasks(self):
        projects = {i["id"]: i for i in self.items.values() if i["kind"] in ("project", "idea") and not i.get("done")}
        lane_order = {"Now": 0, "Next": 1, "Later": 2}
        tasks = sorted(
            (i for i in self.items.values() if i["kind"] == "task" and not i.get("done") and i.get("parentId") in projects),
            key=lambda i: lane_order.get(i.get("lane"), 2),
        )[:60]
        return [{"id": i["id"], "title": i["title"], "description": i["description"][:500],
                 "project": projects[i["parentId"]]["title"]} for i in tasks]


async def today_plan(memory, source_id, context_only=False):
    evidence = TodayEvidence(memory)
    source = evidence.reflection(source_id)
    moments = evidence.moments(source)
    result = {"moments": moments, "tasks": []}
    if context_only:
        return {**result, "map": evidence.connection_map(source)}
    if not memory.provider.configured or not hasattr(memory.provider, "suggest_tasks"):
        return {**result, "error": "Task suggestions are unavailable. Your journal is saved."}

    candidates = evidence.open_tasks()
    allowed = {task["id"]: task["title"] for task in candidates}
    try:
        with evidence.prepared.requests(memory.store.read):
            suggestions = await memory.provider.suggest_tasks(source["text"][:12000], moments, candidates)
        evidence.prepared.require_current(memory.store.read())
        result["tasks"] = validate_tasks(suggestions, allowed, moment_ids(moments))
    except InputError:
        raise
    except Exception as failure:
        evidence.prepared.require_current(memory.store.read())
        diagnostic("today.tasks_failed", level=logging.WARNING, **failure_details(failure))
        result["error"] = "Couldn’t suggest tasks. Your journal is saved. Try again."
    return result


def normalized_title(title):
    return " ".join(title.casefold().split())


def focus_from_response(response, transcript):
    if not isinstance(response, dict) or response.get("focus") not in FOCUSES:
        return None
    return response["focus"] if evidence_exists(transcript, response.get("quote")) else None


async def focused_plan(memory, body):
    focus = body.get("focus")
    if focus is not None and focus not in FOCUSES:
        raise InputError("Choose Creative or Productive.")
    note = body.get("note", "")
    if not isinstance(note, str) or len(note) > 4000:
        raise InputError("Describe what you want to do in up to 4,000 characters.")
    evidence = TodayEvidence(memory)
    source = evidence.reflection(body["sourceId"]) if body.get("sourceId") is not None else None
    recording = evidence.reflection(body["recordingId"]) if body.get("recordingId") is not None else None
    if not focus and not recording:
        raise InputError("Record how you’re feeling today or choose Creative or Productive.")
    if not memory.provider.configured or not hasattr(memory.provider, "suggest_focused_tasks"):
        raise InputError("Automatic to-do planning is unavailable.", 503)

    transcript = recording["text"][:8000] if recording else ""
    instruction = assistance_text(evidence.state, note.strip())
    reflection = source["text"][:4000] if source else ""
    exclude = {entry["id"] for entry in (source, recording) if entry}
    try:
        if not focus:
            with evidence.prepared.requests(memory.store.read):
                result = await memory.provider.detect_todo_focus(transcript)
            evidence.prepared.require_current(memory.store.read())
            focus = focus_from_response(result, transcript)
            if not focus:
                return {"needsFocus": True}

        query = "\n".join([
            f"{focus} tasks I wanted to do, still need to finish, postponed or have been planning for a long time",
            instruction, transcript, reflection,
        ])
        passages = await evidence.journal_passages(memory, query[:8000], exclude)
        pending, unavailable = evidence.journal_backlog(exclude)
        context = {
            "focus": focus, "instruction": instruction, "recording": transcript, "reflection": reflection,
            "pendingTasks": pending, "journalPassages": passages,
            "unavailable": [*(item["title"] for item in unavailable if item["share"]),
                            *(assistance_text(evidence.state, todo["title"]) for todo in evidence.state.get("todos", []))][-150:],
        }
        with evidence.prepared.requests(memory.store.read):
            suggestions = await memory.provider.suggest_focused_tasks(context)
        evidence.prepared.require_current(memory.store.read())
        tasks = journal_tasks(suggestions, context["pendingTasks"], passages, unavailable, evidence.state.get("todos", []))
    except InputError:
        raise
    except Exception as failure:
        evidence.prepared.require_current(memory.store.read())
        diagnostic("today.focused_tasks_failed", level=logging.WARNING, **failure_details(failure))
        raise InputError("Couldn’t create your to-do list. Try again.", 502) from failure
    return {"focus": focus, "tasks": tasks}


def journal_tasks(response, pending, passages, unavailable, todos):
    indexed_tasks = {item["id"]: item for item in pending}
    indexed_passages = {passage["id"]: passage for passage in passages}
    tasks = validate_tasks(response, {key: item["title"] for key, item in indexed_tasks.items()}, set(),
                           minimum=0, maximum=MAX_PLAN_TASKS)
    tracked = {normalized_title(item["title"]) for item in [*unavailable, *todos]}
    excluded_evidence = [item["journal"] for item in [*unavailable, *todos] if item.get("journal")]
    accepted = []
    for task, suggestion in zip(tasks, response["tasks"]):
        if "taskId" in task:
            journal = indexed_tasks[task["taskId"]]["journal"]
        else:
            pointer = suggestion.get("passageId")
            passage = indexed_passages.get(pointer) if isinstance(pointer, str) else None
            quote = suggestion.get("quote")
            if not passage or not evidence_exists(passage["quote"], quote) or len(quote) > 1200:
                raise ValueError("A journal action requires an exact passage")
            journal = {"sourceId": passage["sourceId"], "version": passage["version"], "quote": quote.strip()}
        if normalized_title(task["title"]) in tracked or any(
                prior["sourceId"] == journal["sourceId"] and
                (evidence_exists(prior["quote"], journal["quote"]) or evidence_exists(journal["quote"], prior["quote"]))
                for prior in excluded_evidence):
            continue
        accepted.append({**task, "journal": journal})
        excluded_evidence.append(journal)
    return accepted


def moment_ids(moments):
    return {m["id"] for m in moments} | {c["id"] for m in moments for c in m["connections"]}


def validate_tasks(response, allowed, allowed_moments, minimum=2, maximum=3):
    suggestions = response.get("tasks") if isinstance(response, dict) else None
    if not isinstance(suggestions, list) or not minimum <= len(suggestions) <= maximum:
        raise ValueError("Unexpected number of suggestions")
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
        references = suggestion.get("momentIds", [])
        reason = suggestion.get("reason", "")
        if (not isinstance(references, list) or len(references) > 3
                or any(not isinstance(ref, str) or ref not in allowed_moments for ref in references)
                or not isinstance(reason, str) or len(reason) > 400):
            raise ValueError("Invalid recommendation evidence")
        task.update(momentIds=list(dict.fromkeys(references)), reason=reason.strip())
        normalized = task["title"].casefold()
        if normalized in seen:
            raise ValueError("Duplicate suggestions")
        seen.add(normalized)
        tasks.append(task)
    return tasks
