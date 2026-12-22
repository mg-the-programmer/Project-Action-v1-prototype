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
