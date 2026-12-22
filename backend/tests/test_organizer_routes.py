"""HTTP journeys through the native organizer with substituted external transports."""
import asyncio
import base64
import copy
import hashlib
import json
from types import SimpleNamespace
import httpx
from backend.app.features.organizer.runtime import create_application


class Providers:
    configured = True
    analysisConfigured = True
    transcriptionConfigured = True

    async def transcribe(self, file, name=None):
        return {'text': 'The orchard matters to me.', 'segments': [{'text': 'The orchard matters to me.', 'start': 2, 'end': 5}]}

    async def analyze(self, *args): return {'items': [], 'links': []}


class NotionProvider:
    configured = True
    excludedIds = []
    def __init__(self): self.text = 'The orchard matters to me.'; self.broken = False

    async def getPage(self, id):
        return {'object': 'page', 'id': id, 'parent': {'type': 'workspace', 'workspace': True}, 'properties': {'title': {'type': 'title', 'title': [{'plain_text': 'Orchard'}]}}, 'created_time': '2025-01-03T00:00:00Z', 'last_edited_time': '2025-01-03T00:00:00Z'}

    async def getBlockChildren(self, id, cursor=None):
        if self.broken:
            raise RuntimeError('secret token private provider body')
        return {'results': [{'object': 'block', 'id': 'paragraph', 'type': 'paragraph', 'paragraph': {'rich_text': [{'plain_text': self.text}]}}], 'has_more': False, 'next_cursor': None}


def make_app(path, **options):
    return create_application(path, Providers(), {'memory': SimpleNamespace(configured=False), 'notion': SimpleNamespace(configured=False), 'images': SimpleNamespace(configured=False), **options})


def run(journey): asyncio.run(journey())


def test_http_bulk_retranscription_preserves_audio_and_versioned_links(tmp_path):
    async def journey():
        app = make_app(tmp_path)
        organizer = app.state.organizer
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://127.0.0.1:8000') as client:
            first = await client.post('/api/upload', files={'files': ('one.mp3', b'one', 'audio/mpeg')}, data={'mode': 'historical'})
            second = await client.post('/api/upload', files={'files': ('two.mp3', b'two', 'audio/mpeg')}, data={'mode': 'historical'})
            await organizer.idle()
            ids = [r.json()['sources'][0]['id'] for r in (first, second)]
            app.state.store.update(lambda state: state['links'].append({'id': 'retained-link', 'from': ids[0], 'to': ids[1], 'fromQuote': 'The orchard', 'toQuote': 'The orchard', 'status': 'confirmed'}))
            calls = []
            async def transcribe(file, name=None):
                calls.append(file.data)
                return {'text': 'Fresh Scribe transcript.', 'segments': [{'text': 'Fresh Scribe transcript.', 'start': 0, 'end': 4}]}
            app.state.application.providers.transcribe = transcribe
            queued = await client.post('/api/journals/retranscribe', json={})
            assert queued.status_code == 200 and queued.json()['queued'] == 2
            await organizer.idle()
            assert calls == [b'one', b'two']
            state = app.state.store.read()
            link = next(l for l in state['links'] if l['id'] == 'retained-link')
            assert link['status'] == 'confirmed' and link['fromVersion'] == link['toVersion'] == 1
            for id in ids:
                source = (await client.get('/api/sources/'+id)).json()
                assert source['text'] == 'Fresh Scribe transcript.' and source['sourceVersion'] == 2
                assert source['versions'][0]['text'] == 'The orchard matters to me.'
        await app.state.application.close()
    run(journey)


def test_bulk_retranscription_without_key_does_not_queue_or_change_journals(tmp_path):
    async def journey():
        app = make_app(tmp_path)
        app.state.application.providers.transcriptionConfigured = False
        before = app.state.store.read()
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://127.0.0.1:8000') as client:
            response = await client.post('/api/journals/retranscribe', json={})
            assert response.status_code == 503
            assert app.state.store.read() == before
        await app.state.application.close()
    run(journey)


def test_native_routes_whisper_audio_ranges_and_backup_restore(tmp_path):
    async def journey():
        app = make_app(tmp_path/'first')
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://127.0.0.1:8000') as client:
            uploaded = await client.post('/api/upload', files={'files': ('orchard.m4a', b'original-bytes', 'audio/mp4')}, data={'mode': 'historical'})
            assert uploaded.status_code == 201, uploaded.text
            id = uploaded.json()['sources'][0]['id']
            await app.state.organizer.idle()
            source = (await client.get('/api/sources/'+id)).json()
            assert source['status'] == 'ready' and source['segments'][0]['start'] == 2
            partial = await client.get('/api/sources/'+id+'/audio', headers={'Range': 'bytes=2-5'})
            assert partial.status_code == 206 and partial.content == b'igin'
            assert partial.headers['content-range'] == 'bytes 2-5/14'
            suffix = await client.get('/api/sources/'+id+'/audio', headers={'Range': 'bytes=-5'})
            assert suffix.status_code == 206 and suffix.content == b'bytes'
            invalid = await client.get('/api/sources/'+id+'/audio', headers={'Range': 'bytes=20-'})
            assert invalid.status_code == 416 and invalid.headers['content-range'] == 'bytes */14'
            backup = (await client.get('/api/backup')).json()
            assert backup['workspace']['preferences']['sections'] == ['attention', 'work']
        restored = make_app(tmp_path/'second')
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=restored), base_url='http://localhost:8000') as client:
            response = await client.post('/api/restore', json=backup)
            assert response.status_code == 201, response.text
            assert (await client.get('/api/sources/'+id+'/audio')).content == b'original-bytes'
            assert (await client.get('/api/sources/'+id)).json()['segments'] == source['segments']
            assert (await client.post('/api/restore', json=backup)).status_code == 409
        await app.state.application.close()
        await restored.state.application.close()
    run(journey)


def test_restore_rejects_damage_before_any_file_or_workspace_write(tmp_path):
    async def journey():
        app = make_app(tmp_path)
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://127.0.0.1:8000') as client:
            backup = (await client.get('/api/backup')).json()
            backup['files'] = [{'path': 'audio/first.m4a', 'data': base64.b64encode(b'first').decode(), 'digest': hashlib.sha256(
                b'first').hexdigest()}, {'path': 'originals/second.txt', 'data': base64.b64encode(b'second').decode(), 'digest': 'broken'}]
            revision = app.state.store.read()['revision']
            response = await client.post('/api/restore', json=backup)
            assert response.status_code == 400
            assert not (tmp_path/'audio'/'first.m4a').exists()
            assert app.state.store.read()['revision'] == revision
            backup['files'][1]['path'] = 'audio/../second.txt'
            assert (await client.post('/api/restore', json=backup)).status_code == 400
        await app.state.application.close()
    run(journey)


def test_http_local_origin_preferences_and_safe_logging(tmp_path, caplog):
    async def journey():
        app = make_app(tmp_path)
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://127.0.0.1:8000') as client:
            assert (await client.get('/api/workspace', headers={'Origin': 'https://hostile.example'})).status_code == 403
            assert (await client.get('/api/workspace', headers={'Host': 'hostile.example'})).status_code == 403
            assert (await client.get('/api/workspace', headers={'Origin': 'http://localhost:3000'})).status_code == 200
            prefs = (await client.get('/api/workspace')).json()['preferences']
            assert (await client.patch('/api/preferences', json={'sections': ['work', 'work']})).status_code == 400
            assert (await client.patch('/api/preferences', json={'theme': 'purple'})).status_code == 400
            assert (await client.get('/api/workspace')).json()['preferences'] == prefs
            with caplog.at_level('INFO', logger='uvicorn.error'):
                await client.get('/api/sources/secret-long-title?key=secret-api-key')
                await client.get('/api/topics/private/path-name')
            logged = ' '.join(record.message for record in caplog.records)
            assert 'secret-long-title' not in logged and 'secret-api-key' not in logged and 'path-name' not in logged
            assert '/api/sources/:id' in logged and '/api/unknown' in logged
        await app.state.application.close()
    run(journey)


def test_notion_selected_sync_versions_and_safe_failure(tmp_path):
    async def journey():
        provider = NotionProvider()
        app = make_app(tmp_path, notion=provider)
        id = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://127.0.0.1:8000') as client:
            assert (await client.patch('/api/notion', json={'selected': [{'id': id, 'type': 'page'}]})).status_code == 200
            assert (await client.post('/api/notion/sync', json={})).status_code == 202
            await app.state.organizer.idle()
            original = (await client.get('/api/workspace')).json()['sources'][0]
            assert original['notionPageId'] == id
            provider.text = 'The orchard needs irrigation.'
            await client.post('/api/notion/open', json={})
            await app.state.organizer.idle()
            source = (await client.get('/api/workspace')).json()['sources'][0]
            assert source['id'] == original['id'] and source['sourceVersion'] == 2
            assert source['versions'][0]['text'] == original['text']
            provider.broken = True
            last_success = (await client.get('/api/notion')).json()['lastSuccess']
            await client.post('/api/notion/sync', json={})
            await app.state.organizer.idle()
            failed = (await client.get('/api/notion')).json()
            assert failed['lastSuccess'] == last_success and not failed['busy']
            assert 'secret' not in failed['error']
            assert (await client.get('/api/workspace')).json()['sources'][0]['text'] == source['text']
        await app.state.application.close()
    run(journey)


def test_memory_eligibility_and_generated_answer_discarded_after_hide(tmp_path):
    async def journey():
        class ConsentProvider:
            configured = True

            async def rank(self, query, candidates): return [
                {'id': c['id'], 'score': 1} for c in candidates]

            async def answer(self, question, context):
                item = context['items'][0]
                app.state.organizer.editItem(item['id'], {'hidden': True})
                return {'answer': 'Private orchard narrative', 'citationIds': [item['id']]}
        app = make_app(tmp_path, memory=ConsentProvider())
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://127.0.0.1:8000') as client:
            uploaded = await client.post('/api/upload', files={'files': ('orchard.txt', b'I planted an orchard and learned patience.', 'text/plain')})
            source = uploaded.json()['sources'][0]
            await app.state.organizer.idle()
            response = await client.post('/api/items', json={'kind': 'example', 'title': 'Orchard patience', 'description': 'A personal orchard lesson', 'sourceId': source['id'], 'quote': 'I planted an orchard and learned patience.', 'reuseEligible': True})
            assert response.status_code == 201, response.text
            answer = (await client.post('/api/ask', json={'question': 'orchard'})).json()
            assert 'Private orchard narrative' not in answer['answer']
            assert answer['noPersonalExample'] is True
            assert all('planted an orchard' not in c['quote'] for c in answer['citations'])
            assert 'memories changed' in answer['error']
        await app.state.application.close()
    run(journey)


def test_recreation_success_preserves_memory_and_serves_image(tmp_path):
    async def journey():
        class ImageProvider:
            configured = True
            async def generate(self, prompt): return {
                'bytes': b'fictional-png', 'mimeType': 'image/png'}
        app = make_app(tmp_path, images=ImageProvider())
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://127.0.0.1:8000') as client:
            moment = (await client.post('/api/items', json={'kind': 'happy', 'title': 'Orchard picnic', 'description': 'Happy fictional picnic'})).json()
            response = await client.post('/api/moments/'+moment['id']+'/recreate', json={'scenario': 'Picnic beneath an orchard tree.'})
            assert response.status_code == 202, response.text
            recreation = response.json()
            await app.state.organizer.idle()
            image = await client.get('/api/recreations/'+recreation['id']+'/image')
            assert image.status_code == 200 and image.content == b'fictional-png'
            state = (await client.get('/api/workspace')).json()
            assert state['items'][0]['description'] == 'Happy fictional picnic'
            assert state['recreations'][0]['status'] == 'ready'
        await app.state.application.close()
    run(journey)


def test_notion_database_pagination_recursive_blocks_and_output_exclusion(tmp_path):
    async def journey():
        database = '3'*32
        data_source = '4'*32
        page1, page2, output = 'a'*32, 'b'*32, 'e'*32

        class PagedNotion(NotionProvider):
            excludedIds = ['9'*32, '8'*32]

            async def getPage(self, id):
                page = await super().getPage(id)
                page['parent'] = {'type': 'data_source_id',
                                  'data_source_id': '9'*32 if id == output else data_source}
                return page

            async def getDatabase(self, id): return {'data_sources': [
                {'id': data_source}, {'id': '9'*32}]}

            async def getDataSource(self, id): return {'parent': {
                'type': 'database_id', 'database_id': database}}

            async def queryDataSource(self, id, cursor=None):
                return {'results': [await self.getPage(page2 if cursor else page1)], 'has_more': not bool(cursor), 'next_cursor': None if cursor else 'next-page'}

            async def getBlockChildren(self, id, cursor=None):
                text = 'Nested orchard.' if id == 'parent' else 'Later top-level.' if cursor else 'First orchard.'
                block = {'id': 'later' if cursor else 'parent', 'type': 'paragraph', 'has_children': id ==
                         page1 and not cursor, 'paragraph': {'rich_text': [{'plain_text': text}]}}
                return {'results': [block], 'has_more': id == page1 and not bool(cursor), 'next_cursor': 'more-blocks' if id == page1 and not cursor else None}
        app = make_app(tmp_path, notion=PagedNotion())
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://127.0.0.1:8000') as client:
            await client.patch('/api/notion', json={'selected': [{'id': database, 'type': 'database'}, {'id': output, 'type': 'page'}]})
            await client.post('/api/notion/sync', json={})
            await app.state.organizer.idle()
            sources = (await client.get('/api/workspace')).json()['sources']
            assert len(sources) == 2
            assert {s['notionPageId'] for s in sources} == {page1, page2}
            first = next(s for s in sources if s['notionPageId'] == page1)
            assert 'Nested orchard.' in first['text'] and 'Later top-level.' in first['text']
            assert (await client.get('/api/notion')).json()['summary'] == {'imported': 2, 'updated': 0, 'unchanged': 0, 'excluded': 2}
        await app.state.application.close()
    run(journey)


def test_auxiliary_provider_whole_deadlines_cancel_trickled_transports(monkeypatch):
    async def journey():
        from backend.app.features.organizer.memory import ConfiguredMemory
        from backend.app.features.organizer.notion import ConfiguredNotion
        from backend.app.features.organizer.images import ConfiguredImages
        import pytest
        requested = []
        real_timeout = asyncio.timeout

        def short_timeout(seconds):
            requested.append(seconds)
            return real_timeout(.025)
        monkeypatch.setattr(asyncio, 'timeout', short_timeout)
        cancelled = []

        async def trickle(request):
            try:
                while True:
                    await asyncio.sleep(.01)
            finally:
                cancelled.append(str(request.url))
        transport = httpx.MockTransport(trickle)
        memory = ConfiguredMemory(transport, {'OPENAI_API_KEY': 'fictional'})
        notion = ConfiguredNotion(transport, {'NOTION_API_KEY': 'fictional'})
        images = ConfiguredImages(
            transport, {'OPENAI_API_KEY': 'fictional', 'OPENAI_IMAGE_MODEL': 'fictional-image'})
        for call in [lambda: memory.rank('orchard', [{'id': 'a', 'text': 'orchard'}]), lambda: notion.getPage('a'*32), lambda: images.generate('orchard')]:
            with pytest.raises(TimeoutError):
                await call()
        assert requested == [60, 30, 180]
        assert len(cancelled) == 3
    run(journey)
