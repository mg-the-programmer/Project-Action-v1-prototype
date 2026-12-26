import asyncio
import json
from tempfile import SpooledTemporaryFile
from types import SimpleNamespace

import httpx
import pytest
from starlette import formparsers

from backend.app.core.errors import InputError
from backend.app.application import create_app
from backend.app.features.organizer.cloud_backup import CloudBackupConfig, CloudBackups
from backend.app.features.organizer.cloud_workspace import CloudWorkspace
from backend.app.features.organizer.recovery import WorkspaceRecovery
from backend.app.features.organizer.runtime import create_application
from backend.app.features.organizer.store import Store


def test_cloud_startup_without_credentials_never_creates_a_local_workspace(tmp_path, monkeypatch):
    absent = tmp_path/'no-fallback'
    monkeypatch.setenv('ORGANIZER_DIRECTORY', str(absent))
    monkeypatch.setenv('ACTION_WORKSPACE_STORAGE', '')
    monkeypatch.setenv('ACTION_BACKUP_SUPABASE_KEY', '')
    monkeypatch.setenv('ACTION_BACKUP_ENCRYPTION_KEY', '')

    async def start():
        app = create_app()
        with pytest.raises(InputError, match='existing encryption key'):
            async with app.router.lifespan_context(app):
                pytest.fail('A workspace opened without the cloud credentials')

    asyncio.run(start())
    assert not absent.exists()


class Supabase:
    def __init__(self):
        self.row = None
        self.objects = {}
        self.fail_write = False

    def request(self, request):
        assert request.headers['apikey'] == 'sb_secret_test'
        path = request.url.path
        if path == '/rest/v1/action_live_workspace':
            if request.method == 'GET':
                return httpx.Response(200, json=[self.row] if self.row else [])
            if self.fail_write:
                return httpx.Response(503)
            body = json.loads(request.content)
            if request.method == 'POST':
                if self.row:
                    return httpx.Response(409)
                self.row = body
                return httpx.Response(201)
            assert request.method == 'PATCH'
            if request.url.params['revision'] != f"eq.{self.row['revision']}":
                return httpx.Response(200, json=[])
            self.row.update(body)
            return httpx.Response(200, json=[{'write_id': body['write_id']}])
        if path == '/storage/v1/bucket/action-backups':
            return httpx.Response(200, json={'public': False})
        if path == '/storage/v1/object/list/action-backups':
            return httpx.Response(200, json=[{'name': key.split('/')[1]} for key in self.objects if key.startswith('manifests/')])
        if request.method == 'GET':
            key = path.removeprefix('/storage/v1/object/authenticated/action-backups/')
            return httpx.Response(200, content=self.objects[key]) if key in self.objects else httpx.Response(404)
        key = path.removeprefix('/storage/v1/object/action-backups/')
        self.objects[key] = request.content
        return httpx.Response(200)


def test_bootstrap_latest_backup_restart_and_durable_cloud_writes(tmp_path, monkeypatch):
    class NoDiskSpool(SpooledTemporaryFile):
        def rollover(self):
            pytest.fail('Cloud intake spilled an original to disk')

    monkeypatch.setattr(formparsers, 'SpooledTemporaryFile', NoDiskSpool)

    async def journey():
        platform = Supabase()
        transport = httpx.MockTransport(platform.request)
        config = CloudBackupConfig('https://example.supabase.co', 'action-backups', 'sb_secret_test', bytes(32))
        legacy = Store(tmp_path/'legacy')
        legacy.originals.write('audio/recording.m4a', b'private original recording')
        journal = dict(id='journal', title='Saved journal', text='Private journal text', digest='digest',
                       type='journal', origin='historical', createdAt='2026-12-25', segments=[], status='ready',
                       sourceVersion=1, audioFile='recording.m4a', audioType='audio/mp4')
        legacy.update(lambda state: state['sources'].append(journal))
        backup = CloudBackups(WorkspaceRecovery(legacy), config, transport=transport)
        await backup.backup()
        legacy.update(lambda state: state['preferences'].update(title='Most recent backup'))
        await backup.backup()
        await backup.close()
        legacy.close()

        cloud = CloudWorkspace(config, transport)
        cloud.verify_storage()
        assert not cloud.load()
        importer = CloudBackups(WorkspaceRecovery(cloud), config, transport=transport)
        await importer.initialize_workspace()
        await importer.close()
        assert cloud.read()['preferences']['title'] == 'Most recent backup'
        assert platform.row['revision'] == 2
        assert not any(b'private original recording' in value for value in platform.objects.values())
        assert 'Private journal text' not in platform.row['payload']
        cloud.close()

        # A second installation starts with no data directory and no recovery file.
        absent = tmp_path/'no-local-workspace'
        cloud = CloudWorkspace(config, transport)
        assert cloud.load()
        disabled = SimpleNamespace(configured=False)
        app = create_application(absent, disabled, {'store': cloud, 'notion': disabled,
            'memory': disabled, 'images': disabled, 'cloud_backup': config, 'cloud_backup_transport': transport})
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://localhost:8000') as client:
            assert (await client.get('/api/workspace')).json()['configuration']['storage'] == 'supabase'
            audio = await client.get('/api/sources/journal/audio', headers={'Range': 'bytes=8-15'})
            assert audio.status_code == 206 and audio.content == b'original'
            source = await client.post('/api/capture/sources', json={
                'title': 'New cloud note', 'type': 'note', 'text': 'The new original is stored in Supabase.'})
            assert source.status_code == 201, source.text
            source_id = source.json()['id']
            reread = CloudWorkspace(config, transport)
            assert reread.load()
            assert reread.originals.read(f'originals/{source_id}.txt') == b'The new original is stored in Supabase.'

            assert (await client.patch('/api/preferences', json={'title': 'Windows updated title'})).status_code == 200
            with pytest.raises(InputError) as stale:
                reread.update(lambda state: state['preferences'].update(title='Stale overwrite'))
            assert stale.value.status == 409
            assert reread.read()['preferences']['title'] == 'Windows updated title'
            platform.fail_write = True
            assert (await client.patch('/api/preferences', json={'title': 'Unsaved write'})).status_code == 502
            platform.fail_write = False
            assert (await client.get('/api/workspace')).json()['preferences']['title'] == 'Windows updated title'
            original = b'new recording' * 91_000
            upload = await client.post('/api/upload', files={'files': ('new.m4a', original, 'audio/mp4')})
            assert upload.status_code == 201, upload.text
            recording = upload.json()['sources'][0]
            assert cloud.originals.read(f"audio/{recording['audioFile']}") == original
            assert (await client.post('/api/cloud-backup/snapshots')).status_code == 201
            reread.close()
        await app.state.application.close()
        assert not absent.exists()

    asyncio.run(journey())
