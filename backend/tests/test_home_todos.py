"""Home checklist persistence through the real local HTTP boundary."""
import asyncio
import copy
from types import SimpleNamespace
import httpx
from backend.app.features.organizer.runtime import create_application
from backend.app.features.organizer.store import Store


def app_at(path):
    return create_application(path, SimpleNamespace(configured=False), {
        'memory': SimpleNamespace(configured=False), 'notion': SimpleNamespace(configured=False),
        'images': SimpleNamespace(configured=False),
    })


def test_add_complete_reopen_retry_restart_and_restore(tmp_path):
    async def journey():
        app = app_at(tmp_path / 'active')
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://127.0.0.1:8000') as client:
            body = dict(title='  Buy a notebook தமிழ்  ', captureKey='home-fixture')
            added = await client.post('/api/todos', json=body)
            assert added.status_code == 201
            todo = added.json()
            assert todo['title'] == 'Buy a notebook தமிழ்' and todo['done'] is False
            assert (await client.post('/api/todos', json=body)).json()['id'] == todo['id']
            assert len((await client.get('/api/workspace')).json()['todos']) == 1
            completed = (await client.patch('/api/todos/'+todo['id'], json={'done': True})).json()
            assert completed['done'] is True and completed['completedAt']
            repeated = (await client.patch('/api/todos/'+todo['id'], json={'done': True})).json()
            assert repeated['completedAt'] == completed['completedAt']
            reopened = (await client.patch('/api/todos/'+todo['id'], json={'done': False})).json()
            assert not reopened['done'] and 'completedAt' not in reopened
            await client.patch('/api/todos/'+todo['id'], json={'done': True})
            backup = (await client.get('/api/backup')).json()
            assert backup['workspace']['items'] == []
        saved = app.state.store.read()
        await app.state.application.close()
        store = Store(tmp_path / 'active')
        assert store.read() == saved
        store.close()
        restored = app_at(tmp_path / 'restored')
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=restored), base_url='http://127.0.0.1:8000') as client:
            assert (await client.post('/api/restore', json=backup)).status_code == 201
            assert (await client.get('/api/workspace')).json()['todos'] == saved['todos']
            before = restored.state.store.read()
            assert (await client.post('/api/restore', json=backup)).status_code == 409
            assert restored.state.store.read() == before
        await restored.state.application.close()
    asyncio.run(journey())


def test_invalid_changes_and_backup_records_preserve_workspace(tmp_path):
    async def journey():
        app = app_at(tmp_path)
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://127.0.0.1:8000') as client:
            for body in [{'title': ''}, {'title': '   '}, {'title': 5}, {'title': 'x'*301}, []]:
                before = app.state.store.read()
                assert (await client.post('/api/todos', json=body)).status_code == 400
                assert app.state.store.read() == before
            todo = (await client.post('/api/todos', json={'title': 'Preserve this', 'captureKey': 'one'})).json()
            before = app.state.store.read()
            for path, body, code in [('/api/todos/'+todo['id'], {'done': 'true'}, 400), ('/api/todos/missing', {'done': True}, 404), ('/api/todos/'+todo['id'], {'done': True, 'unknown': 'field'}, 400), ('/api/todos', {'title': 'Changed', 'captureKey': 'one'}, 409)]:
                request = client.post if path == '/api/todos' else client.patch
                assert (await request(path, json=body)).status_code == code
                assert app.state.store.read() == before
            backup = (await client.get('/api/backup')).json()
        for bad_todos in [None, [{}], [todo, todo], [dict(todo, done='yes')], [dict(todo, completedAt='invalid')], [dict(todo, title='')]]:
            restore_app = app_at(tmp_path / ('restore-'+str(id(bad_todos))))
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=restore_app), base_url='http://127.0.0.1:8000') as client:
                bad = copy.deepcopy(backup)
                bad['workspace']['todos'] = bad_todos
                before_restore = restore_app.state.store.read()
                assert (await client.post('/api/restore', json=bad)).status_code == 400
                assert restore_app.state.store.read() == before_restore
            await restore_app.state.application.close()
        await app.state.application.close()
    asyncio.run(journey())


def test_reflection_branches_and_focused_checklist(tmp_path):
    async def journey():
        received = []

        class Provider:
            configured = True

            async def suggest_tasks(self, transcript, moments, candidates):
                assert transcript == "I want to sketch a garden."
                return {"tasks": [
                    {"title": "Sketch the garden path", "momentIds": ["layout"]},
                    {"title": "List the plants you already have"},
                ]}

            async def detect_todo_focus(self, transcript):
                if transcript == "I feel creative today.":
                    return {"focus": "creative", "quote": "I feel creative today."}
                return {"focus": None, "quote": ""}

            async def suggest_focused_tasks(self, context):
                received.append(context)
                if context["instruction"] == "Use an invented connection":
                    return {"tasks": [{"title": "Write a draft", "passageId": "invented", "quote": "Not in a journal"}]}
                if context["focus"] == "creative":
                    return {"tasks": [{"taskId": "sketch", "reason": "A small creative step."}]}
                patio = next(entry for entry in context["journalPassages"] if entry["sourceId"] == "related")
                return {"tasks": [
                    {"title": "Measure the patio", "passageId": patio["id"], "quote": "I still want to measure the patio."},
                    {"title": "Buy a new pot", "passageId": patio["id"], "quote": "I already bought a new pot."},
                ]}

        app = create_application(tmp_path, SimpleNamespace(configured=False), {
            "memory": Provider(), "notion": SimpleNamespace(configured=False),
            "images": SimpleNamespace(configured=False),
        })
        journals = {
            "today": "I want to sketch a garden.",
            "earlier": "A narrow path frees up space for seating.",
            "related": "We planned two seats beside the patio. I still want to measure the patio. I already bought a new pot.",
            "rejected": "Put a shed in the garden.",
            "voice": "Focus on the patio seating.",
            "explicit": "I feel creative today.",
        }

        def seed(state):
            for name, text in journals.items():
                state["sources"].append(dict(
                    id=name, title=name.title(), type="journal",
                    origin="current" if name in ("today", "voice", "explicit") else "historical",
                    text=text, status="ready", sourceVersion=1, digest=name, segments=[],
                ))
            state["items"].extend([
                dict(id="sketch", title="Sketch three seating layouts", description="", kind="task", status="suggested",
                     sourceId="earlier", sourceVersion=1, quote=journals["earlier"], done=False, hidden=False),
                dict(id="pot", title="Buy a new pot", description="", kind="task", status="confirmed",
                     sourceId="related", sourceVersion=1, quote="I already bought a new pot.", done=True, hidden=False),
            ])
            for identifier, left, right, status in [
                ("layout", "today", "earlier", "suggested"),
                ("seating", "related", "earlier", "confirmed"),
                ("excluded", "today", "rejected", "irrelevant"),
            ]:
                state["links"].append({
                    "id": identifier, "from": left, "to": right, "status": status,
                    "label": identifier.title(), "reason": "Connects to the garden layout.",
                    "fromQuote": journals[left], "toQuote": journals[right],
                })
        app.state.store.update(seed)
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://127.0.0.1:8000") as client:
            response = await client.post("/api/sources/today/today-plan")
            assert response.status_code == 200
            plan = response.json()
            root = plan["moments"][0]
            assert [moment["sourceId"] for moment in plan["moments"]] == ["earlier"]
            assert root["anchorQuote"] == journals["today"]
            assert [moment["sourceId"] for moment in root["connections"]] == ["related"]
            assert root["connections"][0]["anchorQuote"] == journals["earlier"]
            assert plan["tasks"][0]["momentIds"] == ["layout"]

            path = "/api/todos/plan"
            assert (await client.post(path, json={"sourceId": "today"})).status_code == 400
            inputs = dict(sourceId="today", recordingId="voice", note="I want to work on seating.")
            ambiguous = await client.post(path, json=inputs)
            assert ambiguous.json() == {"needsFocus": True}
            creative = await client.post(path, json={**inputs, "recordingId": "explicit"})
            productive = await client.post(path, json={**inputs, "focus": "productive"})
            assert creative.status_code == productive.status_code == 200
            assert creative.json()["tasks"][0]["title"] == "Sketch three seating layouts"
            assert productive.json()["tasks"][0]["title"] == "Measure the patio"
            assert creative.json()["focus"] == "creative"
            assert productive.json()["focus"] == "productive"
            assert received[0]["recording"] == journals["explicit"]
            assert received[0]["instruction"] == inputs["note"]
            assert {task["id"] for task in received[0]["pendingTasks"]} == {"sketch"}
            assert [task["title"] for task in productive.json()["tasks"]] == ["Measure the patio"]
            assert productive.json()["tasks"][0]["journal"]["sourceId"] == "related"
            assert creative.json()["tasks"][0]["journal"]["sourceId"] == "earlier"
            invalid = await client.post(path, json={**inputs, "focus": "creative", "note": "Use an invented connection"})
            assert invalid.status_code == 502

            before = app.state.store.read()
            batch = {"focus": "creative", "entries": [
                {"title": task["title"], "captureKey": "first-plan", "taskId": task["taskId"], "journal": task["journal"]}
                for task in creative.json()["tasks"]
            ]}
            assert before.get("todos", []) == []
            saved = await client.post("/api/todos", json=batch)
            assert saved.status_code == 201
            assert saved.json()[0]["focus"] == "creative"
            assert saved.json()[0]["journal"]["sourceId"] == "earlier"
            assert (await client.post("/api/todos", json=batch)).json() == saved.json()
            batch["entries"] = [{"title": "Different title", "captureKey": "first-plan"},
                                {"title": "Must roll back", "captureKey": "second-plan"}]
            assert (await client.post("/api/todos", json=batch)).status_code == 409
            assert (await client.get("/api/workspace")).json()["todos"] == saved.json()
        await app.state.application.close()

    asyncio.run(journey())


def test_checklist_recording_is_transcribed_without_running_reflection_analysis(tmp_path):
    async def journey():
        class Transcriber:
            configured = True

            async def transcribe(self, file, name):
                assert name.endswith(".webm")
                return {"text": "I feel productive today.", "segments": [], "modelUsed": "test"}

            async def analyze(self, *args):
                raise AssertionError("The task planner only needs the transcript.")

        app = create_application(tmp_path, Transcriber(), {
            "memory": SimpleNamespace(configured=False), "notion": SimpleNamespace(configured=False),
            "images": SimpleNamespace(configured=False),
        })
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://127.0.0.1:8000") as client:
            thread = (await client.post("/api/threads", json={"title": "To-do voice note"})).json()
            response = await client.post("/api/upload", data={
                "mode": "current", "threadId": thread["id"], "transcriptOnly": "true", "title": "To-do voice note",
            }, files={"files": ("note.webm", b"fake audio", "audio/webm")})
            assert response.status_code == 201
            await app.state.application.organizer.idle()
            source_id = response.json()["sources"][0]["id"]
            source = (await client.get(f"/api/sources/{source_id}")).json()
            assert source["status"] == "ready"
            assert source["text"] == "I feel productive today."
        await app.state.application.close()

    asyncio.run(journey())


def test_reflection_map_keeps_deep_branches_and_cross_links_once(tmp_path):
    async def journey():
        app = app_at(tmp_path)

        def seed(state):
            for name in ["root", "a", "b", "c", "d", "child", "deep", "hidden", "unrelated"]:
                state["sources"].append(dict(
                    id=name, title=name, type="journal", origin="current" if name == "root" else "historical",
                    text=f"Evidence from {name}.", status="ready", sourceVersion=1, digest=name, segments=[],
                    hidden=name == "hidden",
                ))
            for left, right in [
                ("root", "a"), ("root", "b"), ("root", "c"), ("root", "d"),
                ("a", "child"), ("child", "deep"), ("b", "c"), ("b", "hidden"), ("deep", "unrelated"),
            ]:
                state["links"].append({
                    "id": f"{left}-{right}", "from": left, "to": right,
                    "status": "irrelevant" if right == "unrelated" else "confirmed",
                    "label": "Related", "reason": "A real connection.",
                    "fromQuote": f"Evidence from {left}.", "toQuote": f"Evidence from {right}.",
                })

        app.state.store.update(seed)
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://127.0.0.1:8000") as client:
            result = await client.post("/api/sources/root/today-plan?contextOnly=true")
            assert result.status_code == 200
            graph = result.json()["map"]
            assert [(node["sourceId"], node["parentId"]) for node in graph["nodes"]] == [
                ("a", "root"), ("b", "root"), ("c", "root"), ("d", "root"),
                ("child", "a"), ("deep", "child"),
            ]
            assert {edge["id"] for edge in graph["connections"]} == {
                "root-a", "root-b", "root-c", "root-d", "a-child", "child-deep", "b-c",
            }
            assert result.json()["tasks"] == []
        await app.state.application.close()

    asyncio.run(journey())


def test_sketch_compares_verified_history_and_rechecks_permissions(tmp_path):
    async def journey():
        contexts = []

        class Provider:
            configured = True
            mode = "normal"

            async def reflection_sketch(self, context):
                contexts.append(context)
                assert all(p["title"] not in {"private", "rejected", "later", "planner"}
                           for p in context["earlier"])
                old = next(p for p in context["earlier"] if p["title"] == "deep")
                cue = {"text": "Do I want to share the pleasure of making something?",
                       "why": "The earlier journal mentions doing it together.",
                       "todayQuote": "I can't focus.", "ids": [old["id"]],
                       "excerpts": {old["id"]: "சேர்ந்து"}}
                if self.mode == "invent":
                    cue["todayQuote"] = "I made my decision."
                if self.mode == "unknown":
                    cue["ids"] = ["missing"]
                if self.mode == "changed":
                    app.state.store.update(lambda state: state["sources"][2].update(hidden=True))
                return {"intention": cue, "connections": [cue], "direction": None}

        provider = Provider()
        app = create_application(tmp_path, SimpleNamespace(configured=False), {
            "memory": provider, "notion": SimpleNamespace(configured=False),
            "images": SimpleNamespace(configured=False),
        })

        def seed(state):
            for name in ["today", "near", "deep", "private", "rejected", "later", "planner", "other"]:
                state["sources"].append(dict(
                    id=name, title=name, type="journal", origin="current" if name == "today" else "historical",
                    text="I can't focus." if name == "today" else f"Focus {name} சேர்ந்து பாடலாம்.",
                    status="ready", sourceVersion=1, digest=name, segments=[], hidden=name == "private",
                    createdAt={"today": "2026-11-02", "later": "2026-11-03"}.get(name, "2026-11-01"),
                    transcriptOnly=name == "planner",
                ))
            for left, right in [("today", "near"), ("near", "deep"), ("today", "rejected")]:
                state["links"].append({
                    "id": right, "from": left, "to": right, "status": "irrelevant" if right == "rejected" else "suggested",
                    "label": "Connection", "reason": "Related memory",
                    "fromQuote": "I can't focus." if left == "today" else "Focus near",
                    "toQuote": f"Focus {right} சேர்ந்து பாடலாம்.",
                })

        app.state.store.update(seed)
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://127.0.0.1:8000") as client:
            async def fetch(**body):
                return await client.post("/api/sources/today/reflection-sketch", json=body)

            before = app.state.store.read()
            result = await fetch()
            assert result.status_code == 200, result.text
            assert any(p["title"] == "other" for p in contexts[0]["earlier"])
            assert result.json()["root"]["cues"][0]["earlier"] == [
                {"sourceId": "deep", "quote": "சேர்ந்து", "version": 1, "anchor": "bdeep"}]
            assert "end" not in result.json()
            assert (await fetch()).json() == result.json() and len(contexts) == 1
            assert (await fetch(anchor="bdeep")).status_code == 200 and contexts[-1]["startingPoint"]
            assert (await fetch(anchor="missing")).status_code == 409
            assert (await fetch(version=5)).status_code == 409
            for mode in ("invent", "unknown"):
                provider.mode = mode
                assert (await fetch(refresh=True)).status_code == 503
            assert app.state.store.read() == before
            provider.mode = "changed"
            assert (await fetch(refresh=True)).status_code == 400
            assert (await fetch(anchor="bdeep")).status_code == 409
        await app.state.application.close()

    asyncio.run(journey())
