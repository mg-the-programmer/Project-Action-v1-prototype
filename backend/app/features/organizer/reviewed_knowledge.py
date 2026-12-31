"""One owner decision owns evidence, related knowledge and its saved history.

Transitions mutate only inside Store.update; a rejected decision leaves the
workspace, including topic creation and comments, untouched. Restore shares the
final relationship rules without interpreting how the owner reached that state.
"""
from __future__ import annotations

import copy
from uuid import uuid4

from backend.app.core.errors import InputError

from .evidence import endpoint_evidence, evidence_exists, evidence_source, passage_start
from .knowledge import knowledgeFields, now
from .direction import directionFields
from .assistance import KINDS
from .capture import metadata, previous_capture


def validate_relationships(state):
    """Validate the resulting knowledge graph for both owner edits and restore.

    Unreviewed tasks may await a parent; any relationship that is present must
    resolve to eligible saved knowledge. History is preserved evidence, so these
    rules apply to the current graph rather than rewriting historical records.
    """
    items = {item["id"]: item for item in state["items"]}
    topics = {topic["id"] for topic in state.get("topics", [])}
    for item in state["items"]:
        parent_id = item.get("parentId")
        if parent_id or item["kind"] == "task" and item["status"] == "confirmed":
            parent = items.get(parent_id) if isinstance(parent_id, str) else None
            if not parent or parent["kind"] not in ("project", "idea") or parent["status"] != "confirmed":
                raise InputError("Choose a confirmed project or idea for this task or child item.")
            seen = {item["id"]}
            while parent:
                if parent["id"] in seen:
                    raise InputError("This parent would create a circular project hierarchy.")
                seen.add(parent["id"])
                next_parent = parent.get("parentId")
                parent = items.get(next_parent) if isinstance(next_parent, str) else None
        for key in ("goalIds", "directionIds"):
            values = item.get(key, [])
            if not isinstance(values, list):
                raise InputError("Choose confirmed Direction records.")
            for value in values:
                target = items.get(value) if isinstance(value, str) else None
                if not target or target["id"] == item["id"] or target["kind"] != "goal" or target["status"] != "confirmed" or target.get("hidden") or key == "goalIds" and target.get("directionType", "goal") != "goal":
                    raise InputError("Choose confirmed Direction goals." if key == "goalIds" else "Choose confirmed Direction records.")
        topic_ids = item.get("topicIds", [])
        if not isinstance(topic_ids, list) or any(not isinstance(value, str) or value not in topics for value in topic_ids):
            raise InputError("Choose saved learning topics.")
        if item.get("nextTaskId"):
            value = item["nextTaskId"]
            task = items.get(value) if isinstance(value, str) else None
            if item["kind"] not in ("project", "idea") or item["status"] != "confirmed" or not task or task["kind"] != "task" or task["status"] != "confirmed" or task.get("parentId") != item["id"] or task.get("done"):
                raise InputError("Choose an unfinished task belonging to this project or idea.")


def _text_fields(patch, fields):
    if not isinstance(patch, dict):
        raise InputError("Provide the edited details as an object.")
    if any(key in patch and not isinstance(patch[key], str) for key in fields):
        raise InputError("Titles, descriptions and source passages must be text.")


def _valid_work(item):
    if item["lane"] not in ("Now", "Next", "Later") or not isinstance(item["done"], bool) or not isinstance(item["hidden"], bool):
        raise InputError("Choose a valid focus lane and task state.")
    if any(key in item and not isinstance(item[key], str) for key in ("currentState", "outcome", "motivation")):
        raise InputError("Project progress and motivation must be text.")


def _remember(item, previous=None):
    previous = previous if previous is not None else item
    item.setdefault("history", []).append({key: copy.deepcopy(value) for key, value in previous.items() if key != "history"} | {"at": now()})


class ReviewedKnowledge:
    def __init__(self, store):
        self.store = store

    def create_item(self, patch):
        _text_fields(patch, ("title", "description", "quote", "topic"))
        if not patch.get("title", "").strip() or patch.get("kind") not in KINDS:
            raise InputError("Choose a category and a concrete English title.")
        status = patch.get('status', 'confirmed')
        if status not in ('confirmed', 'suggested'):
            raise InputError('Choose a confirmed entry or a suggestion for review.')
        capture = metadata(patch)

        def save(state):
            prior_capture = previous_capture(state['items'], capture)
            if prior_capture:
                return prior_capture
            source = next((source for source in state["sources"] if source["id"] == patch.get("sourceId")), None)
            if patch.get("sourceId") and not source:
                raise InputError("Source not found.", 404)
            if patch["kind"] == "cue" and not source:
                raise InputError("A recall cue needs an original journal passage.")
            if source and not evidence_exists(source["text"], patch.get("quote", "")):
                raise InputError("Choose an original passage from this source.")
            if source and source.get("threadId") and not any(thread["id"] == source["threadId"] and thread["status"] == "finished" for thread in state["threads"]):
                raise InputError("Finish reflection before organizing its journal.")
            item = {"id": str(uuid4()), "kind": patch["kind"], "title": patch["title"].strip(), "description": patch.get("description", "").strip(), "quote": patch.get("quote", ""), "status": status, "lane": patch.get("lane", "Later"), "done": False, "hidden": False, "topic": patch.get("topic", ""), "createdAt": now(), "history": [], **capture}
            for field in ("parentId", "currentState", "outcome", "motivation", "nextTaskId"):
                if patch.get(field) is not None and patch.get(field) != "":
                    item[field] = patch[field]
            if source:
                item.update(sourceId=source["id"], sourceVersion=source.get("sourceVersion", 1))
                start = passage_start(source, item["quote"])
                if start is not None:
                    item["start"] = start
            _valid_work(item)
            knowledgeFields(item, patch, state)
            directionFields(item, patch, state)
            prior = next((entry for entry in state["items"] if entry["kind"] == "example" and entry.get("sourceId") == item.get("sourceId") and entry["quote"] == item["quote"] and entry["status"] == "confirmed"), None) if item["kind"] == "example" and item.get("sourceId") else None
            if prior:
                return prior
            state["items"].append(item)
            validate_relationships(state)
            return item
        return self.store.update(save)

    def revise_item(self, item_id, patch):
        _text_fields(patch, ("title", "description", "topic"))

        def save(state):
            item = next((entry for entry in state["items"] if entry["id"] == item_id), None)
            if item is None:
                raise InputError("Item not found.", 404)
            self._revise_item(state, item, patch)
            validate_relationships(state)
            return item
        return self.store.update(save)

    def review_items(self, item_ids, status):
        if not isinstance(item_ids, list) or not item_ids or any(not isinstance(item_id, str) or not item_id for item_id in item_ids):
            raise InputError("Select at least one suggestion to review.")
        if status not in ("confirmed", "dismissed"):
            raise InputError("Choose whether to accept or dismiss the selected suggestions.")
        item_ids = list(dict.fromkeys(item_ids))

        def save(state):
            by_id = {item["id"]: item for item in state["items"]}
            for item_id in item_ids:
                item = by_id.get(item_id)
                if item is None or item["status"] not in ("suggested", status):
                    raise InputError("Some selected suggestions have changed. Refresh and try again.", 409)
                if item["status"] == "suggested":
                    self._revise_item(state, item, {"status": status})
            validate_relationships(state)
            return {"count": len(item_ids)}
        return self.store.update(save)

    def set_source_review_ignored(self, source_id, ignored):
        if not isinstance(ignored, bool):
            raise InputError("Choose whether to ignore or restore this recording.")

        def save(state):
            source = next((entry for entry in state["sources"] if entry["id"] == source_id), None)
            if source is None:
                raise InputError("Source not found.", 404)
            if ignored:
                source["reviewIgnored"] = True
            else:
                source.pop("reviewIgnored", None)
            return {"ignored": ignored}
        return self.store.update(save)

    def _revise_item(self, state, item, patch):
        original = copy.deepcopy(item)
        updated = copy.deepcopy(item)
        knowledgeFields(updated, patch, state)
        for key in ("title", "description", "kind", "status", "lane", "parentId", "done", "hidden", "topic", "currentState", "outcome", "motivation", "nextTaskId"):
            if key in patch:
                updated[key] = patch[key]
        directionFields(updated, patch, state)
        if not isinstance(updated["title"], str) or not updated["title"].strip() or updated["kind"] not in (*KINDS, "context") or updated["status"] not in ("confirmed", "suggested", "dismissed"):
            raise InputError("Invalid item details.")
        _valid_work(updated)
        source = next((source for source in state["sources"] if source["id"] == updated.get("sourceId")), None)
        if original["status"] == "suggested" and updated["status"] != "suggested" and source and source.get("reviewIgnored"):
            raise InputError("Restore this recording to the review inbox before reviewing its suggestions.", 409)
        if updated["status"] == "confirmed":
            if updated["kind"] == "context":
                raise InputError("Choose a category and add context before keeping this item.")
            if original["status"] != "confirmed" and source and source.get("threadId") and not any(thread["id"] == source["threadId"] and thread["status"] == "finished" for thread in state["threads"]):
                raise InputError("Finish reflection before approving work.")
            if updated.get("sourceId") and not evidence_exists(evidence_source(source, updated.get("sourceVersion"))["text"] if source else "", updated["quote"]):
                raise InputError("The source transcript changed. Save a new thought from its corrected passage.")
        if original["status"] == "confirmed" and updated != original:
            _remember(updated, original)
        item.update(updated)
        for parent in state["items"]:
            if parent["id"] != item["id"] and parent.get("nextTaskId") == item["id"] and (updated.get("parentId") != parent["id"] or updated["kind"] != "task" or updated["status"] != "confirmed" or updated["done"]):
                if parent["status"] == "confirmed":
                    _remember(parent)
                parent.pop("nextTaskId", None)

    def create_link(self, origin, target, label, *, goal_reason=None):
        if not all(isinstance(value, str) for value in (origin, target, label)):
            raise InputError("Choose saved thoughts and a relationship label.")
        reason = None
        if goal_reason is not None:
            if not isinstance(goal_reason, str) or not goal_reason.strip() or len(goal_reason) > 20000:
                raise InputError("Explain why this relationship matters.")
            reason = goal_reason.strip()

        def save(state):
            if reason is not None and not any(
                item["id"] == origin and item["kind"] == "goal"
                and (item.get("directionType") or "goal") == "goal"
                and item["status"] == "confirmed" and not item.get("hidden")
                for item in state["items"]
            ):
                raise InputError("Choose a confirmed goal for this decision.")
            available = {source["id"] for source in state["sources"]} | {item["id"] for item in state["items"] if item["status"] == "confirmed"} | {topic["id"] for topic in state.get("topics", [])}
            if origin == target or origin not in available or target not in available or not label.strip():
                raise InputError("Choose two different saved thoughts and describe the connection.")
            prior = next((link for link in state["links"] if {link["from"], link["to"]} == {origin, target}), None)
            if prior:
                if reason is not None and (
                    prior["status"] != "confirmed" or prior["from"] != origin
                    or prior["label"] != label or prior["reason"] != reason
                ):
                    raise InputError("These records already have a connection. Open it to edit its wording or reason.", 409)
                return prior
            link = {"id": str(uuid4()), "from": origin, "to": target, "origin": "user", "label": label, "reason": reason or "Connected by you.", "fromQuote": "", "toQuote": "", "status": "confirmed", "comments": []}
            state["links"].append(link)
            return link
        return self.store.update(save)

    def revise_link(self, link_id, patch):
        if not isinstance(patch, dict):
            raise InputError("Provide the edited details as an object.")
        for key, limit, message in (("label", 300, "Describe the relationship in up to 300 characters."), ("reason", 20000, "Explain why this relationship matters.")):
            if key in patch and (not isinstance(patch[key], str) or not patch[key].strip() or len(patch[key]) > limit):
                raise InputError(message)
        if "comment" in patch and not isinstance(patch["comment"], str):
            raise InputError("Comments must be text.")

        def save(state):
            link = next((entry for entry in state["links"] if entry["id"] == link_id), None)
            if link is None:
                raise InputError("Connection not found.", 404)
            updated = copy.deepcopy(link)
            status = patch.get("status", link["status"])
            if status not in ("confirmed", "suggested", "irrelevant"):
                raise InputError("Invalid connection decision.")
            comment = patch.get("comment", "").strip()
            if status == "irrelevant" and not comment:
                raise InputError("Add a comment so your buddy knows why this reminder does not fit.")
            if status == "confirmed" and any(link.get(key + "Quote") and not endpoint_evidence(state, link[key], link[key + "Quote"], link.get(key + "Version")) for key in ("from", "to")):
                raise InputError("A source passage changed. Review a new connection from the corrected source.")
            updated["status"] = status
            for key in ("label", "reason"):
                if key in patch:
                    updated[key] = patch[key].strip()
            if any(updated[key] != link[key] for key in ("label", "reason", "status")):
                updated.setdefault("history", []).append({key: link[key] for key in ("label", "reason", "status")} | {"at": now()})
            if comment:
                updated.setdefault("comments", []).append({"text": comment, "at": now()})
            link.update(updated)
            return link
        return self.store.update(save)

    def review_link(self, link_id, status, comment=None):
        patch = {"status": status}
        if comment is not None:
            patch["comment"] = comment
        return self.revise_link(link_id, patch)
