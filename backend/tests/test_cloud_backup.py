"""Cloud backup round trips through Storage's HTTP interface and an empty workspace."""
import asyncio
import json
from dataclasses import replace
from types import SimpleNamespace

import httpx

from backend.app.features.organizer import cloud_backup
from backend.app.features.organizer.runtime import create_application


class Storage:
    def __init__(self):
        self.objects = {}
        self.public = False
        self.interrupt = False

    def request(self, request):
        assert request.headers['apikey'] == 'sb_secret_test'
        route = request.url.path.removeprefix('/storage/v1/')
        if route == 'bucket/action-backups':
            return httpx.Response(200, json={'public': self.public})
        if route == 'object/list/action-backups':
            assert json.loads(request.content)['prefix'] == 'manifests'
            return httpx.Response(200, json=[{'name': path.split('/')[1]} for path in self.objects if path.startswith('manifests/')])
        if request.method == 'GET':
            path = route.removeprefix('object/authenticated/action-backups/')
            if path not in self.objects:
                return httpx.Response(400, json={'statusCode': '404'})
            return httpx.Response(200, content=self.objects[path])
        path = route.removeprefix('object/action-backups/')
        assert request.method == 'POST' and path.startswith(('manifests/', 'parts/'))
        if self.interrupt and path.endswith('/1.enc'):
            return httpx.Response(503)
        if path in self.objects and request.headers.get('x-upsert') != 'true':
            return httpx.Response(409)
        self.objects[path] = request.content
        return httpx.Response(200)


def create_client(directory, storage, config=None):
    disabled = SimpleNamespace(configured=False)
    config = config or cloud_backup.CloudBackupConfig('https://example.supabase.co', 'action-backups', 'sb_secret_test', bytes(32))
    app = create_application(directory, disabled, {'images': disabled, 'notion': disabled, 'memory': disabled,
        'cloud_backup': config, 'cloud_backup_transport': httpx.MockTransport(storage.request)})
    return app, httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://localhost:8000')


def test_automatic_encrypted_cloud_backup_resume_and_restore(tmp_path, monkeypatch):
    async def journey():
        storage = Storage()
        source, source_client = create_client(tmp_path/'source', storage)
        destination, destination_client = create_client(tmp_path/'destination', storage)
        async with source_client, destination_client:
            recording = b'original personal recording'
            (tmp_path/'source'/'audio'/'recording.m4a').write_bytes(recording)
            (tmp_path/'source'/'originals'/'notes.txt').write_text('Private original text', encoding='utf-8')
            state = source.state.application.store
            state.update(lambda saved: saved['preferences'].update(title='Private project title'))
            cloud = source.state.application.cloud_backups
            cloud.config = replace(cloud.config, automatic=True)
            cloud.start()
            try:
                async with asyncio.timeout(5):
                    while not cloud.state.get('lastBackup'):
                        await asyncio.sleep(0.01)
            finally:
                cloud.worker.cancel()
                await asyncio.gather(cloud.worker, return_exceptions=True)

            objects = dict(storage.objects)
            await cloud.backup_if_due()
            assert objects == storage.objects
            assert len([path for path in objects if path.startswith('parts/')]) > 1
            assert not any(recording in data or b'Private project title' in data or data.startswith(b'PK') for data in objects.values())
            assert all(len(data) <= cloud_backup.PART_SIZE + 28 for data in objects.values() if len(data) > cloud_backup.PART_SIZE)

            storage.interrupt = True
            state.update(lambda saved: saved['preferences'].update(title='Newer private title'))
            assert (await source_client.post('/api/cloud-backup/snapshots')).status_code == 502
            assert len((await destination_client.get('/api/cloud-backup/snapshots')).json()) == 1
            pending = cloud.state['pending']
            storage.interrupt = False
            await source.state.application.close()
            source, reopened_client = create_client(tmp_path/'source', storage)
            async with reopened_client:
                assert (await reopened_client.post('/api/cloud-backup/snapshots')).json()['id'] == pending

            response = await destination_client.get('/api/cloud-backup/snapshots')
            assert response.status_code == 200
            assert len(response.json()) == 2
            backup_id = pending
            part = f'parts/{backup_id}/0.enc'
            encrypted = storage.objects.pop(part)
            assert (await destination_client.post('/api/cloud-backup/restore', json={'id': backup_id})).status_code == 409
            storage.objects[part] = encrypted[:-1] + bytes([encrypted[-1] ^ 1])
            assert (await destination_client.post('/api/cloud-backup/restore', json={'id': backup_id})).status_code == 409
            assert not (tmp_path/'destination'/'audio'/'recording.m4a').exists()
            storage.objects[part] = encrypted
            response = await destination_client.post('/api/cloud-backup/restore', json={'id': backup_id})
            assert response.status_code == 201, response.text
            assert response.json()['originals'] == 2
            assert (tmp_path/'destination'/'audio'/'recording.m4a').read_bytes() == recording
            assert (await destination_client.get('/api/workspace')).json()['preferences']['title'] == 'Newer private title'
            destination.state.application.store.update(lambda saved: saved.update(todos=[{'title': 'Keep this'}]))
            assert (await destination_client.post('/api/cloud-backup/restore', json={'id': backup_id})).status_code == 409

            storage.public = True
            before = dict(storage.objects)
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=source), base_url='http://localhost:8000') as client:
                assert (await client.post('/api/cloud-backup/snapshots')).status_code == 409
            assert storage.objects == before
        await source.state.application.close()
        await destination.state.application.close()

    monkeypatch.setattr(cloud_backup, 'PART_SIZE', 160)
    asyncio.run(journey())
