"""Owner decisions exercised through the existing native HTTP interface."""
import copy

import httpx
import pytest

from backend.app.features.organizer.runtime import create_application
from backend.tests.test_organizer_parity import LocalProviders, NoTransport
from backend.tests.test_organizer_parity import journey, saved, workspace


def test_connection_decision_wording_comment_and_history_are_one_saved_edit(tmp_path):
    async def behavior(client, application):
        first = await saved(client, "items", {"kind": "idea", "title": "Orchard map"})
        second = await saved(client, "items", {"kind": "learning", "title": "Ask a grower"})
        link = await saved(client, "links", {"from": first["id"], "to": second["id"], "label": "Informs"})
        before = await workspace(client)
        edited = await saved(client, "links/" + link["id"], {
            "status": "irrelevant", "label": "Former inspiration",
            "reason": "This plan has changed", "comment": "I will interview readers instead",
        }, "PATCH", 200)
        after = await workspace(client)
        assert after["revision"] == before["revision"] + 1
        assert edited["status"] == "irrelevant"
        assert edited["label"] == "Former inspiration"
        assert edited["reason"] == "This plan has changed"
        assert [entry["text"] for entry in edited["comments"]] == ["I will interview readers instead"]
        assert len(edited["history"]) == 1
        assert {key: edited["history"][0][key] for key in ("label", "reason", "status")} == {
            "label": "Informs", "reason": "Connected by you.", "status": "confirmed",
        }
    journey(tmp_path, behavior)


def test_goal_decision_reason_is_saved_with_the_connection(tmp_path):
    async def behavior(client, application):
        goal = await saved(client, "items", {"kind": "goal", "title": "Establish a reading habit"})
        decision = await saved(client, "items", {"kind": "idea", "title": "Read ten pages after breakfast"})
        path = "links/goal-decision"
        payload = {
            "goalId": goal["id"], "decisionId": decision["id"],
            "reason": "Breakfast is already a reliable cue.",
        }
        await saved(client, path, payload | {"reason": "   "}, status=400)
        await saved(client, path, payload | {"goalId": decision["id"]}, status=400)
        link = await saved(client, path, payload)
        assert link["label"] == "Led to this decision"
        assert link["reason"] == payload["reason"]
        duplicate = await saved(client, path, payload)
        assert duplicate["id"] == link["id"]
        await saved(client, path, payload | {"reason": "A different reason"}, status=409)
        state = await workspace(client)
        assert state["links"] == [link]
    journey(tmp_path, behavior)


@pytest.mark.parametrize("patch", [
    {"parentId": "missing"},
    {"directionIds": "self"},
    {"nextTaskId": "missing"},
])
def test_review_and_restore_reject_equivalent_invalid_relationships(tmp_path, patch):
    async def behavior(client, application):
        record = await saved(client, "items", {"kind": "goal", "title": "Publish orchard map"})
        changes = {"directionIds": [record["id"]]} if patch.get("directionIds") == "self" else patch
        before = await workspace(client)
        await saved(client, "items/" + record["id"], changes, "PATCH", 400)
        assert await workspace(client) == before
        backup = (await client.get("/api/backup")).json()
        damaged = copy.deepcopy(backup)
        damaged["workspace"]["items"][0].update(changes)
        restored = create_application(tmp_path / "empty", LocalProviders(), {
            "memory": NoTransport(), "images": NoTransport(), "notion": NoTransport(),
        })
        try:
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=restored), base_url="http://127.0.0.1:8000") as restore_client:
                empty = await workspace(restore_client)
                await saved(restore_client, "restore", damaged, status=400)
                assert await workspace(restore_client) == empty
                await saved(restore_client, "restore", backup, status=201)
                assert (await workspace(restore_client))["items"] == before["items"]
        finally:
            restored.state.store.close()
    journey(tmp_path / "owner", behavior)


def test_suggested_parent_change_cannot_save_a_graph_restore_would_reject(tmp_path):
    async def behavior(client, application):
        project = await saved(client, "items", {"kind": "project", "title": "Orchard map"})
        before = await workspace(client)
        await saved(client, "items/" + project["id"], {
            "status": "suggested", "parentId": "missing",
        }, "PATCH", 400)
        assert await workspace(client) == before
    journey(tmp_path, behavior)


def test_rejected_relationship_does_not_save_topic_creation_or_history(tmp_path):
    async def behavior(client, application):
        thought = await saved(client, "items", {"kind": "learning", "title": "Ask a grower"})
        before = await workspace(client)
        await saved(client, "items/" + thought["id"], {
            "title": "Ask growers and readers", "newTopicTitles": ["Interview practice"],
            "parentId": "missing",
        }, "PATCH", 400)
        assert await workspace(client) == before
    journey(tmp_path, behavior)


def test_moving_next_task_preserves_its_owner_history_in_the_same_decision(tmp_path):
    async def behavior(client, application):
        orchard = await saved(client, "items", {"kind": "project", "title": "Orchard map"})
        guide = await saved(client, "items", {"kind": "idea", "title": "Interview guide"})
        task = await saved(client, "items", {"kind": "task", "title": "Ask a grower", "parentId": orchard["id"]})
        await saved(client, "items/" + orchard["id"], {"nextTaskId": task["id"]}, "PATCH", 200)
        before = await workspace(client)
        await saved(client, "items/" + task["id"], {"parentId": guide["id"]}, "PATCH", 200)
        after = await workspace(client)
        owner = next(item for item in after["items"] if item["id"] == orchard["id"])
        assert after["revision"] == before["revision"] + 1
        assert not owner.get("nextTaskId")
        assert owner["history"][-1]["nextTaskId"] == task["id"]
        revised = next(item for item in after["items"] if item["id"] == task["id"])
        assert revised["history"][-1]["parentId"] == orchard["id"]
    journey(tmp_path, behavior)


def test_project_cannot_silently_accept_itself_as_its_next_task(tmp_path):
    async def behavior(client, application):
        project = await saved(client, "items", {"kind": "project", "title": "Orchard map"})
        before = await workspace(client)
        await saved(client, "items/" + project["id"], {"nextTaskId": project["id"]}, "PATCH", 400)
        assert await workspace(client) == before
    journey(tmp_path, behavior)
