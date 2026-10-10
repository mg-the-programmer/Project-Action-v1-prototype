"""Native HTTP journeys derived from the existing organizer acceptance contracts."""
from __future__ import annotations

import asyncio
import json

import httpx

from backend.app.features.organizer.runtime import create_application


class LocalProviders:
    configured = False
    analysisConfigured = False
    transcriptionConfigured = False

    async def analyze(self, *args, **kwargs):
        return {"items": [], "links": []}

    async def transcribe(self, *args):
        raise AssertionError("This journey supplies text; no external transcription is allowed")


class NoTransport:
    configured = False

    async def rank(self, *args):
        return []


def journey(directory, behavior):
    async def run():
        application = create_application(directory, LocalProviders(
        ), {"memory": NoTransport(), "images": NoTransport(), "notion": NoTransport()})
        try:
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=application), base_url="http://127.0.0.1:8000") as client:
                await behavior(client, application)
                await application.state.organizer.idle()
        finally:
            application.state.store.close()
    asyncio.run(run())


async def saved(client, path, body, method="POST", status=201):
    response = await client.request(method, "/api/" + path, json=body)
    assert response.status_code == status, response.text
    return response.json()


async def workspace(client):
    response = await client.get("/api/workspace")
    assert response.status_code == 200, response.text
    return response.json()


async def written(client, application, text, **data):
    response = await client.post("/api/upload", data={"mode": "historical", "text": text, **data})
    assert response.status_code == 201, response.text
    await application.state.organizer.idle()
    return response.json()["sources"][0]


def test_task_move_completion_and_progress_history(tmp_path):
    async def behavior(client, application):
        project = await saved(client, "items", {"kind": "project", "title": "Orchard map", "currentState": "Sketch ready", "outcome": "A map", "motivation": "Clarity"})
        idea = await saved(client, "items", {"kind": "idea", "title": "Grower interviews"})
        task = await saved(client, "items", {"kind": "task", "title": "Draw orchard", "parentId": project["id"]})
        await saved(client, "items/"+project["id"], {"nextTaskId": task["id"]}, "PATCH", 200)
        await saved(client, "items/"+task["id"], {"parentId": idea["id"], "lane": "Now"}, "PATCH", 200)
        state = await workspace(client)
        assert not next(i for i in state["items"] if i["id"] == project["id"]).get("nextTaskId")
        await saved(client, "items/"+idea["id"], {"nextTaskId": task["id"]}, "PATCH", 200)
        await saved(client, "items/"+task["id"], {"done": True}, "PATCH", 200)
        state = await workspace(client)
        assert not next(i for i in state["items"] if i["id"] == idea["id"]).get("nextTaskId")
        changed = await saved(client, "items/"+project["id"], {"currentState": "Revised sketch", "outcome": "Two maps"}, "PATCH", 200)
        assert changed["history"][-1]["currentState"] == "Sketch ready"
        assert changed["history"][-1]["motivation"] == "Clarity"
        await saved(client, "items/"+task["id"], {"done": False}, "PATCH", 200)
        assert application.state.store.read()["items"][-1]["done"] is False
    journey(tmp_path, behavior)


def test_invalid_work_changes_are_atomic(tmp_path):
    async def behavior(client, application):
        project = await saved(client, "items", {"kind": "project", "title": "Orchard"})
        task = await saved(client, "items", {"kind": "task", "title": "Draw", "parentId": project["id"]})
        before = await workspace(client)
        for patch in ({"nextTaskId": "missing"}, {"status": "dismissed"}, {"kind": "learning"}):
            await saved(client, "items/"+project["id"], patch, "PATCH", 400)
        await saved(client, "items/"+task["id"], {"done": "yes"}, "PATCH", 400)
        await saved(client, "items", {"kind": "task", "title": "Missing parent", "parentId": "missing"}, status=400)
        await saved(client, "items", {"kind": "idea", "title": "Invalid lane", "lane": "Urgent"}, status=400)
        assert (await workspace(client))["items"] == before["items"]
    journey(tmp_path, behavior)


def test_direction_alignment_persona_and_history(tmp_path):
    async def behavior(client, application):
        mission = await saved(client, "items", {"kind": "goal", "directionType": "mission", "title": "Make ideas clear"})
        goal = await saved(client, "items", {"kind": "goal", "title": "Publish map", "finishCriteria": "Three readers can use it", "currentState": "Draft", "eventDate": "2026-10-08"})
        project = await saved(client, "items", {"kind": "project", "title": "Guide", "goalIds": [goal["id"], goal["id"]]})
        assert project["goalIds"] == [goal["id"]]
        persona = await saved(client, "items", {"kind": "belief", "personaType": "framework", "theme": "Clarity", "title": "Use examples", "directionIds": [mission["id"], goal["id"]]})
        assert persona["directionIds"] == [mission["id"], goal["id"]]
        await saved(client, "items/"+project["id"], {"goalIds": [mission["id"]]}, "PATCH", 400)
        revised = await saved(client, "items/"+goal["id"], {"finishCriteria": "Five readers can use it", "currentState": "Reviewed draft"}, "PATCH", 200)
        assert revised["history"][-1]["finishCriteria"] == "Three readers can use it"
        await saved(client, "items", {"kind": "goal", "title": "Bad", "directionType": "priority"}, status=400)
        await saved(client, "items", {"kind": "belief", "title": "Bad", "personaType": "identity"}, status=400)
        context = (await client.get("/api/context?query=map")).json()
        assert {i["id"] for i in context["direction"]} >= {mission["id"], goal["id"]}
    journey(tmp_path, behavior)


def test_withheld_example_cannot_leak_through_sources_or_learning(tmp_path):
    async def behavior(client, application):
        source = await written(client, application, "The private\norchard picnic.\nWatering daily helped.")
        example = await saved(client, "items", {"kind": "example", "title": "Private picnic", "sourceId": source["id"], "quote": "The private orchard picnic."})
        await saved(client, "items", {"kind": "learning", "title": "Picnic memory", "sourceId": source["id"], "quote": "The private orchard picnic."})
        await saved(client, "items/"+example["id"], {"hidden": True}, "PATCH", 200)
        response = await client.get("/api/context?query=orchard%20picnic%20watering")
        assert response.status_code == 200
        assert response.json()["items"] == []
        assert "The private orchard picnic." not in json.dumps(response.json()).replace("\\n", " ")
    journey(tmp_path, behavior)


def test_topics_memory_fields_and_event_date_validation(tmp_path):
    async def behavior(client, application):
        example = await saved(client, "items", {"kind": "example", "title": "Orchard visit", "event": "Visited the orchard", "meaning": "Patience", "lesson": "Observe first", "eventDate": "2024-05-12", "newTopicTitles": ["Gardening", "gardening"]})
        assert len(example["topicIds"]) == 1
        topic = (await workspace(client))["topics"][0]
        existing = await saved(client, "topics", {"title": "Gardening"})
        assert existing["id"] == topic["id"]
        changed = await saved(client, "items/"+example["id"], {"lesson": "Observe patiently", "reuseEligible": False}, "PATCH", 200)
        assert changed["history"][-1]["lesson"] == "Observe first"
        await saved(client, "items/"+example["id"], {"eventDate": "2026-02-30"}, "PATCH", 400)
        await saved(client, "items/"+example["id"], {"topicIds": ["missing"]}, "PATCH", 400)
        await saved(client, "items/"+example["id"], {"reuseEligible": "yes"}, "PATCH", 400)
    journey(tmp_path, behavior)


def test_confirmed_evidence_protects_source_and_link_history(tmp_path):
    async def behavior(client, application):
        source = await written(client, application, "I mapped the orchard. Watering helped.")
        await saved(client, "items", {"kind": "learning", "title": "Mapping", "sourceId": source["id"], "quote": "I mapped the orchard."})
        await saved(client, "sources/"+source["id"], {"text": "A different journal."}, "PATCH", 400)
        second = await written(client, application, "I want to improve this map.")
        link = await saved(client, "links", {"from": source["id"], "to": second["id"], "label": "Map evolution"})
        await saved(client, "links/"+link["id"], {"status": "irrelevant", "comment": "Different orchards"}, "PATCH", 200)
        restored = await saved(client, "links/"+link["id"], {"status": "confirmed"}, "PATCH", 200)
        assert restored["comments"][-1]["text"] == "Different orchards"
        assert any(entry["status"] == "irrelevant" for entry in restored["history"])
    journey(tmp_path, behavior)


def test_reflection_followups_finish_and_reopen(tmp_path):
    async def behavior(client, application):
        historical = await written(client, application, "I mapped the orchard last year.")
        thread = await saved(client, "threads", {"title": "Inventory reflection"})
        first = await written(client, application, "Revisit the orchard inventory.", mode="current", threadId=thread["id"], promptedBy=historical["id"])
        followup = await written(client, application, "Ask growers for feedback.", mode="current", threadId=thread["id"], promptedBy=first["id"])
        assert followup["promptedBy"] == first["id"]
        assert first["originalFile"] != followup["originalFile"]
        assert (await workspace(client))["items"] == []
        await saved(client, "threads/"+thread["id"]+"/finish", {"manual": True}, status=200)
        await application.state.organizer.idle()
        assert (await workspace(client))["threads"][0]["status"] == "finished"
        await saved(client, "threads/"+thread["id"]+"/reopen", {}, status=200)
        assert (await workspace(client))["threads"][0]["status"] == "reflecting"
    journey(tmp_path, behavior)


def test_preference_and_local_access_rejections(tmp_path):
    async def behavior(client, application):
        await saved(client, "preferences", {"title": " My thoughts ", "sections": ["work"], "theme": "dark", "density": "compact"}, "PATCH", 200)
        for body in ({"theme": "neon"}, {"sections": ["work", "work"]}, {"unknown": True}, {"title": ""}):
            await saved(client, "preferences", body, "PATCH", 400)
        assert (await workspace(client))["preferences"]["title"] == "My thoughts"
        assert (await client.get("/api/workspace", headers={"Origin": "https://foreign.example"})).status_code == 403
        assert (await client.get("/api/workspace", headers={"Host": "foreign.example"})).status_code == 403
        assert (await client.get("/api/workspace", headers={"Origin": "http://127.0.0.1:3000"})).status_code == 200
    journey(tmp_path, behavior)


def test_invalid_import_selection_has_no_partial_state(tmp_path):
    async def behavior(client, application):
        for files in ([('files', ('one.wav', b'one', 'audio/wav')), ('files', ('two.wav', b'two', 'audio/wav'))], [('files', ('same.wav', b'a', 'audio/wav')), ('files', ('same.mp3', b'b', 'audio/mpeg')), ('files', ('same.json', b'{"text":"Transcript"}', 'application/json'))]):
            response = await client.post("/api/upload", data={"mode": "historical", "text": "Ambiguous supplied text"}, files=files)
            assert response.status_code == 400, response.text
        state = await workspace(client)
        assert state["sources"] == []
        assert state["batches"] == []
    journey(tmp_path, behavior)
