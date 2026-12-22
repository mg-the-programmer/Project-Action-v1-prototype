"""Request IDs follow actual background work; failures stay private and useful."""
import asyncio
import json
from types import SimpleNamespace
from uuid import UUID

import httpx

from backend.app.core.logging import request_id
from backend.app.features.organizer.runtime import create_application


class Providers:
    configured = True

    async def analyze(self, *args):
        return {'items': [], 'links': []}


def test_http_and_background_diagnostics_share_the_request_id(tmp_path, caplog):
    identifier = 'b94498bf-e292-481e-9cac-414ccf608b68'

    async def run():
        app = create_application(tmp_path, Providers(), {'memory': SimpleNamespace(configured=False)})
        try:
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://127.0.0.1:8000') as client:
                response = await client.post('/api/upload', files={'files': ('PRIVATE_NAME.txt', b'PRIVATE_JOURNAL: The garden grows.', 'text/plain')}, headers={'X-Request-ID': identifier})
                assert response.status_code == 201
                assert response.headers['x-request-id'] == identifier
                await app.state.organizer.idle()
                before = len(caplog.records)
                response = await client.get('/api/workspace')
                assert response.status_code == 200
                assert len([r for r in caplog.records[before:] if r.name == 'uvicorn.error']) == 0
                assert request_id.get() is None
        finally:
            await app.state.application.close()

    with caplog.at_level('INFO', logger='uvicorn.error'):
        asyncio.run(run())
    events = [json.loads(r.message) for r in caplog.records if r.name == 'uvicorn.error']
    completed = next(e for e in events if e['event'] == 'source.completed')
    assert completed['requestId'] == identifier
    assert all(e['requestId'] == identifier for e in events)
    assert 'PRIVATE_NAME' not in caplog.text and 'PRIVATE_JOURNAL' not in caplog.text


def test_guard_rejections_and_internal_errors_are_logged_and_sanitized(tmp_path, caplog):
    async def run():
        app = create_application(tmp_path, Providers())
        def broken(_):
            raise RuntimeError('PRIVATE_JOURNAL secret credential')
        app.state.organizer.addItem = broken
        try:
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://127.0.0.1:8000') as client:
                rejected = await client.get('/api/workspace', headers={'Origin': 'https://private.example', 'X-Request-ID': 'SECRET_INVALID_ID'})
                assert rejected.status_code == 403
                UUID(rejected.headers['x-request-id'])
                response = await client.post('/api/items?private=query', json={'title': 'PRIVATE_JOURNAL'})
                assert response.status_code == 500
                assert 'PRIVATE_' not in response.text
        finally:
            await app.state.application.close()
    with caplog.at_level('INFO', logger='uvicorn.error'):
        asyncio.run(run())
    events = [json.loads(r.message) for r in caplog.records if r.name == 'uvicorn.error']
    rejected = next(e for e in events if e.get('status') == 403)
    assert rejected['event'] == 'request.failed'
    failed = next(e for e in events if e.get('status') == 500)
    assert failed['errorType'] == 'RuntimeError'
    assert failed['stack'][-1]['function'] == 'broken'
    assert 'secret' not in caplog.text and 'PRIVATE_' not in caplog.text and 'SECRET_INVALID_ID' not in caplog.text
