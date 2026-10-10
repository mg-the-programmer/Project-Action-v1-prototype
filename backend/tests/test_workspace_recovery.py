"""Complete recovery through startup and backup HTTP journeys."""
import asyncio
import base64
import copy
import hashlib
import os
import sqlite3
from pathlib import Path
from types import SimpleNamespace

import httpx

from backend.app.features.organizer.runtime import create_application
from backend.app.features.organizer.store import Store


class Providers:
    configured = False


def application(directory):
    disabled = SimpleNamespace(configured=False)
    return create_application(directory, Providers(), {
        'memory': disabled, 'images': disabled, 'notion': disabled})


def original(path, data):
    return {'path': path, 'data': base64.b64encode(data).decode(),
            'digest': hashlib.sha256(data).hexdigest()}


def test_restore_file_failure_preserves_complete_workspace_and_can_retry(tmp_path, monkeypatch):
    async def journey():
        app = application(tmp_path)
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://localhost:8000') as client:
            before = (await client.get('/api/backup')).json()
            backup = {**before, 'files': [original('audio/first.m4a', b'first'),
                                         original('originals/second.txt', b'second')]}
            real_open = Path.open

            def fail_second_file(path, mode='r', *args, **kwargs):
                if path.name == 'second.txt' and 'x' in mode:
                    raise OSError('Simulated full original-file disk')
                return real_open(path, mode, *args, **kwargs)

            with monkeypatch.context() as failure:
                failure.setattr(Path, 'open', fail_second_file)
                response = await client.post('/api/restore', json=backup)
                assert response.status_code == 500
            after = (await client.get('/api/backup')).json()
            assert after['workspace'] == before['workspace']
            assert after['files'] == before['files']
            assert not (tmp_path/'audio'/'first.m4a').exists()
            assert (await client.post('/api/restore', json=backup)).status_code == 201
            saved = (await client.get('/api/backup')).json()
            assert saved['files'] == backup['files']
        await app.state.application.close()
    asyncio.run(journey())


def test_restore_install_failure_removes_only_new_files_and_keeps_existing_originals(tmp_path, monkeypatch):
    async def journey():
        app = application(tmp_path)
        (tmp_path/'audio'/'first.m4a').write_bytes(b'first')
        (tmp_path/'images'/'preserved.png').write_bytes(b'preserved-orphan')
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://localhost:8000') as client:
            before = (await client.get('/api/backup')).json()
            backup = {**before, 'files': [original('audio/first.m4a', b'first'),
                original('audio/new.m4a', b'new-original'), original('originals/second.txt', b'second')]}
            real_link = os.link

            def fail_install(source, destination, *args, **kwargs):
                if Path(destination).name == 'second.txt':
                    raise OSError('Simulated disk failure while installing original')
                return real_link(source, destination, *args, **kwargs)

            with monkeypatch.context() as failure:
                failure.setattr(os, 'link', fail_install)
                assert (await client.post('/api/restore', json=backup)).status_code == 500
            after = (await client.get('/api/backup')).json()
            assert after['workspace'] == before['workspace']
            assert after['files'] == before['files']
            assert (await client.post('/api/restore', json=backup)).status_code == 201
            saved = (await client.get('/api/backup')).json()
            assert {file['path'] for file in saved['files']} == {
                'audio/first.m4a', 'audio/new.m4a', 'originals/second.txt', 'images/preserved.png'}
        await app.state.application.close()
    asyncio.run(journey())


def test_restart_and_restore_share_complete_interruption_recovery(tmp_path):
    async def journey():
        seed = application(tmp_path/'seed')
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=seed), base_url='http://localhost:8000') as client:
            backup = (await client.get('/api/backup')).json()
        await seed.state.application.close()
        state = backup['workspace']
        state['sources'] = [dict(id='journal-'+status, title='Saved journal', text='Preserved transcript',
            digest='digest', type='journal', origin='historical', createdAt='2026-10-01',
            segments=[{'text': 'Preserved transcript', 'start': 2, 'end': 5}], status=status,
            sourceVersion=1, originalFile=status+'.txt') for status in ['saved', 'transcribing', 'analyzing']]
        state['threads'] = [dict(id='reflection', title='Reflection', status='reflecting',
                                createdAt='2026-10-01', busy=True)]
        state['items'] = [dict(id='moment', title='Orchard memory', kind='happy', description='Saved',
            quote='', topic='', status='confirmed', lane='Later', history=[], done=False,
            hidden=False, createdAt='2026-10-01', topicIds=[])]
        state['recreations'] = [dict(id='recreation', momentId='moment', scenario='Orchard',
                                    prompt='Orchard', status='generating', createdAt='2026-10-01')]
        state['notion'] = dict(selected=[], syncOnOpen=True, busy=True)
        backup['files'] = [original('originals/'+status+'.txt', b'original-text')
                           for status in ['analyzing', 'saved', 'transcribing']]
        directory = tmp_path/'restart'
        store = Store(directory)
        store.update(lambda active: active.update(copy.deepcopy(state)))
        for status in ['saved', 'transcribing', 'analyzing']:
            (directory/'originals'/(status+'.txt')).write_bytes(b'original-text')
        store.close()
        restarted = application(directory)
        restored = application(tmp_path/'restore')
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=restarted), base_url='http://localhost:8000') as startup_client, httpx.AsyncClient(transport=httpx.ASGITransport(app=restored), base_url='http://localhost:8000') as restore_client:
            response = await restore_client.post('/api/restore', json=backup)
            assert response.status_code == 201, response.text
            startup_backup = (await startup_client.get('/api/backup')).json()
            restored_backup = (await restore_client.get('/api/backup')).json()
            startup = startup_backup['workspace']
            restored_state = restored_backup['workspace']
            assert startup['sources'] == restored_state['sources']
            assert startup['threads'] == restored_state['threads']
            assert startup['notion'] == restored_state['notion']
            assert startup['recreations'] == restored_state['recreations']
            assert startup['items'] == state['items']
            assert startup_backup['files'] == restored_backup['files'] == backup['files']
            assert all(source['status'] == 'failed' and source['text'] == 'Preserved transcript'
                       and source['segments'][0]['start'] == 2 for source in startup['sources'])
            assert startup['threads'][0]['busy'] is False
            assert startup['notion']['busy'] is False
            assert startup['recreations'][0]['status'] == 'failed'
        await restarted.state.application.close()
        reopened = application(directory)
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=reopened), base_url='http://localhost:8000') as client:
            assert (await client.get('/api/backup')).json()['workspace'] == startup
        await reopened.state.application.close()
        await restored.state.application.close()
    asyncio.run(journey())


def test_restore_database_commit_failure_rolls_back_installed_originals(tmp_path):
    async def journey():
        app = application(tmp_path)
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://localhost:8000') as client:
            before = (await client.get('/api/backup')).json()
            backup = {**before, 'files': [original('audio/first.m4a', b'first')]}

            def deny_commit(action, operation, *_):
                return sqlite3.SQLITE_DENY if action == sqlite3.SQLITE_TRANSACTION and operation == 'COMMIT' else sqlite3.SQLITE_OK

            app.state.store.db.set_authorizer(deny_commit)
            try:
                assert (await client.post('/api/restore', json=backup)).status_code == 500
            finally:
                app.state.store.db.set_authorizer(None)
            after = (await client.get('/api/backup')).json()
            assert after['workspace'] == before['workspace']
            assert after['files'] == before['files']
            assert (await client.post('/api/restore', json=backup)).status_code == 201
            assert (await client.get('/api/backup')).json()['files'] == backup['files']
        await app.state.application.close()
    asyncio.run(journey())


def test_restore_rejects_direction_link_to_itself_before_restoring_originals(tmp_path):
    async def journey():
        app = application(tmp_path)
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://localhost:8000') as client:
            before = (await client.get('/api/backup')).json()
            backup = copy.deepcopy(before)
            backup['workspace']['items'] = [dict(id='goal', kind='goal', title='Grow an orchard',
                description='', quote='', topic='', status='confirmed', lane='Later', history=[],
                done=False, hidden=False, createdAt='2026-10-01', directionIds=['goal'])]
            backup['files'] = [original('audio/first.m4a', b'first')]
            assert (await client.post('/api/restore', json=backup)).status_code == 400
            after = (await client.get('/api/backup')).json()
            assert after['workspace'] == before['workspace']
            assert after['files'] == before['files']
        await app.state.application.close()
    asyncio.run(journey())
