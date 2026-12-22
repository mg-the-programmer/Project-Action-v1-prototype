"""Real MCP schemas -> local HTTP -> durable workspace; no provider calls."""
import asyncio
import copy
import json
from types import SimpleNamespace

import httpx
import pytest
from mcp.server.fastmcp import FastMCP
from mcp.server.fastmcp.exceptions import ToolError

from backend.app.features.organizer.runtime import create_application
from backend.app.features.organizer.store import Store
from backend.app.features.organizer.capture import Capture
from backend.mcp_server import action_tools


def setup(tmp_path, monkeypatch, providers=None):
    app = create_application(tmp_path, providers or SimpleNamespace(configured=False), {
        'memory': SimpleNamespace(configured=False), 'notion': SimpleNamespace(configured=False),
        'images': SimpleNamespace(configured=False),
    })
    factory = httpx.AsyncClient
    monkeypatch.setenv('ACTION_API_URL', 'http://127.0.0.1:8000')
    monkeypatch.setattr(action_tools.httpx, 'AsyncClient', lambda **kwargs: factory(transport=httpx.ASGITransport(app=app), **kwargs))
    mcp = FastMCP('Action test')
    action_tools.register_action_tools(mcp)
    return app.state.application, mcp


async def call(mcp, name, **arguments):
    result = await mcp.call_tool(name, arguments)
    return result[1] if isinstance(result, tuple) else json.loads(result[0].text)


def test_all_writes_reads_restart_and_backup_restore(tmp_path, monkeypatch):
    async def journey():
        app, mcp = setup(tmp_path / 'active', monkeypatch)
        provenance = {'chat_id': 'chat-fixture', 'chat_title': 'Research', 'source_urls': ['https://example.org/research']}
        journal = await call(mcp, 'create_journal', title='Reflection', text='  My original words. தமிழ்' + chr(10), recorded_at='2026-10-14T10:00:00Z', capture_key='chat-fixture:journal', provenance=provenance)
        note = await call(mcp, 'create_note', title='Research notes', text='A researched finding.', capture_key='chat-fixture:note', provenance=provenance)
        idea = await call(mcp, 'create_finding', category='idea', title='Explore a workshop', description='A possibility.', status='confirmed', capture_key='chat-fixture:idea')
        learning = await call(mcp, 'create_finding', category='learning', title='Research takeaway', description='A useful conclusion.', topic='Research', source_id=note['id'], source_quote='A researched finding.', capture_key='chat-fixture:learning', provenance=provenance)
        task = await call(mcp, 'create_finding', category='task', title='Test the finding', description='Run the experiment.', parent_id=idea['id'], status='confirmed', capture_key='chat-fixture:task')
        suggestion = await call(mcp, 'create_finding', category='task', title='Explore a follow-up', description='Choose a parent during review.')
        annotation = await call(mcp, 'append_journal_note', journal_id=journal['id'], text='An additional thought.', capture_key='chat-fixture:annotation', provenance=provenance)
        assert learning['status'] == suggestion['status'] == 'suggested'
        assert task['parentId'] == idea['id'] and task['status'] == 'confirmed'
        assert note['type'] == 'note' and note['origin'] != 'notion'
        found = await call(mcp, 'search_action', query='workshop', kind='idea', status='confirmed')
        assert found['results'][0]['id'] == idea['id']
        original = await call(mcp, 'get_action_record', id=journal['id'])
        assert original['text'] == '  My original words. தமிழ்' + chr(10) and original['sourceVersion'] == 1
        assert original['additionalNotes'][0]['id'] == annotation['id']
        assert (app.store.directory / 'originals' / original['originalFile']).read_bytes() == original['text'].encode('utf-8')
        assert original['provenance']['client'] == 'codex'
        backup = await app.recovery.backup(app.organizer)
        saved = app.store.read()
        await app.close()
        reopened = Store(tmp_path / 'active')
        assert reopened.read() == saved
        reopened.close()
        restored = create_application(tmp_path / 'restored', SimpleNamespace(configured=False)).state.application
        await restored.recovery.restore(restored.organizer, backup)
        assert restored.store.read()['sources'] == saved['sources']
        assert restored.store.read()['items'] == saved['items']
        await restored.close()
    asyncio.run(journey())


def test_retries_reuse_records_and_changed_keys_reject_without_changes(tmp_path, monkeypatch):
    async def journey():
        app, mcp = setup(tmp_path, monkeypatch)
        cases = [('create_journal', dict(title='Journal', text='Original', capture_key='journal')),
                 ('create_finding', dict(category='learning', title='Learning', description='Finding', capture_key='learning')),
                 ('create_finding', dict(category='task', title='Step', description='Explore', capture_key='task'))]
        for name, args in cases:
            first = await call(mcp, name, **args)
            second = await call(mcp, name, **args)
            assert first['id'] == second['id']
            before = app.store.read()
            with pytest.raises(ToolError, match='different content'):
                await call(mcp, name, **(args | {'title': 'Changed'}))
            assert app.store.read() == before
        source = app.store.read()['sources'][0]
        args = dict(journal_id=source['id'], text='More', capture_key='annotation')
        first = await call(mcp, 'append_journal_note', **args)
        assert (await call(mcp, 'append_journal_note', **args))['id'] == first['id']
        await action_tools.request('PATCH', f"sources/{source['id']}/notes/{first['id']}", {'text': 'Revised'})
        saved = await call(mcp, 'get_action_record', id=source['id'])
        assert saved['text'] == 'Original' and saved['additionalNotes'][0]['history'][0]['text'] == 'More'
        assert (await call(mcp, 'append_journal_note', **args))['text'] == 'Revised'
        assert len(saved['additionalNotes']) == 1
        await app.close()
    asyncio.run(journey())


def test_invalid_evidence_parents_and_metadata_are_atomic(tmp_path, monkeypatch):
    async def journey():
        app, mcp = setup(tmp_path, monkeypatch)
        source = await call(mcp, 'create_note', title='Evidence', text='Actual passage')
        invalid = [('create_finding', dict(category='task', title='Step', description='Act', status='confirmed')),
                   ('create_finding', dict(category='task', title='Step', description='Act', parent_id='missing')),
                   ('create_finding', dict(category='learning', title='Finding', description='Claim', source_id=source['id'], source_quote='Invented quote')),
                   ('create_note', dict(title='Invalid', text='Text', provenance={'source_urls': ['file:///private.txt']})),
                   ('create_journal', dict(title='Invalid', text='Text', recorded_at='yesterday')),
                   ('append_journal_note', dict(journal_id='missing', text='Text')),
                   ('append_journal_note', dict(journal_id='../workspace', text='Text'))]
        for name, args in invalid:
            before = app.store.read()
            files = set((tmp_path / 'originals').iterdir())
            with pytest.raises(ToolError):
                await call(mcp, name, **args)
            assert app.store.read() == before
            assert set((tmp_path / 'originals').iterdir()) == files
        backup = await app.recovery.backup(app.organizer)
        bad = copy.deepcopy(backup)
        bad['workspace']['sources'][0]['additionalNotes'] = [{'id': 'bad', 'text': 'Text', 'at': 'invalid'}]
        restored = create_application(tmp_path / 'restore', SimpleNamespace(configured=False)).state.application
        with pytest.raises(Exception, match='invalid workspace records'):
            await restored.recovery.restore(restored.organizer, bad)
        assert not restored.store.read()['sources']
        await restored.close()
        await app.close()
    asyncio.run(journey())


def test_source_file_is_removed_when_sqlite_commit_fails(tmp_path, monkeypatch):
    store = Store(tmp_path)
    original_update = store.update
    def failed(change):
        def rollback(state):
            change(state)
            raise RuntimeError('Failed commit')
        return original_update(rollback)
    monkeypatch.setattr(store, 'update', failed)
    with pytest.raises(RuntimeError):
        Capture(store).source(dict(title='Text', text='Original', type='journal'))
    assert not list((tmp_path / 'originals').iterdir()) and not store.read()['sources']
    store.close()


def test_mcp_transport_rejects_remote_addresses_and_reports_offline_saves(monkeypatch):
    async def journey():
        monkeypatch.setenv('ACTION_API_URL', 'https://example.org')
        with pytest.raises(ValueError, match='local Action'):
            await action_tools.request('GET', 'workspace')
        monkeypatch.setenv('ACTION_API_URL', 'http://127.0.0.1:8000')
        factory = httpx.AsyncClient
        def offline(request):
            raise httpx.ConnectError('offline', request=request)
        monkeypatch.setattr(action_tools.httpx, 'AsyncClient', lambda **kwargs: factory(transport=httpx.MockTransport(offline), **kwargs))
        with pytest.raises(ValueError, match='same capture_key'):
            await action_tools.request('POST', 'items', {'title': 'Text'})
    asyncio.run(journey())


def test_one_finding_tool_routes_every_category_and_preserves_details(tmp_path, monkeypatch):
    async def journey():
        app, mcp = setup(tmp_path, monkeypatch)
        tools = {tool.name: tool for tool in await mcp.list_tools()}
        assert not {'create_idea', 'create_learning', 'create_task'} & tools.keys()
        categories = tools['create_finding'].inputSchema['properties']['category']['enum']
        assert set(categories) == {'learning', 'idea', 'project', 'persona', 'example', 'task'}
        parent = await call(mcp, 'create_finding', category='idea', title='Parent', description='Chosen idea', status='confirmed')
        cases = [
            ('learning', None, {}), ('idea', None, {}),
            ('project', {'current_state': 'Exploring', 'outcome': 'A working demo', 'motivation': 'Make research reusable'}, {'outcome': 'A working demo'}),
            ('persona', {'persona_type': 'value', 'theme': 'Curiosity'}, {'personaType': 'value', 'theme': 'Curiosity'}),
            ('example', {'event': 'I tried a small demo', 'meaning': 'Experience made it clearer', 'lesson': 'Start small', 'event_date': '2026-10-14', 'reuse_eligible': False}, {'event': 'I tried a small demo', 'lesson': 'Start small', 'reuseEligible': False}),
            ('task', None, {'parentId': parent['id']}),
        ]
        for category, details, expected in cases:
            args = dict(category=category, title=f'Saved {category}', description='Context', status='confirmed', capture_key=f'category:{category}')
            if details:
                args['details'] = details
            if category == 'task':
                args['parent_id'] = parent['id']
            saved = await call(mcp, 'create_finding', **args)
            assert saved['category'] == category
            assert saved['kind'] == ('belief' if category == 'persona' else category)
            assert all(saved[key] == value for key, value in expected.items())
            search = await call(mcp, 'search_action', query=f'Saved {category}', kind=category)
            assert search['results'][0]['id'] == saved['id']
        before = app.store.read()
        for args in [dict(category='unknown'), dict(category='learning', details={'persona_type': 'belief'}), dict(category='example', details={'event_date': 'unknown'}), dict(category='persona', details={'persona_type': 'unknown'})]:
            with pytest.raises(ToolError):
                await call(mcp, 'create_finding', title='Invalid', description='Invalid', **args)
            assert app.store.read() == before
        backup = await app.recovery.backup(app.organizer)
        restored = create_application(tmp_path / 'restored', SimpleNamespace(configured=False)).state.application
        await restored.recovery.restore(restored.organizer, backup)
        assert restored.store.read()['items'] == before['items']
        await restored.close()
        await app.close()
    asyncio.run(journey())


def test_recall_tool_schema_to_http_returns_citable_evidence_without_writes(tmp_path, monkeypatch):
    async def journey():
        app, mcp = setup(tmp_path, monkeypatch)
        tools = {tool.name: tool for tool in await mcp.list_tools()}
        schema = tools['recall_context'].inputSchema
        assert tools['recall_context'].annotations.readOnlyHint is True
        assert schema['properties']['limit']['maximum'] == 10
        note = await call(mcp, 'create_note', title='Design constraints', text='A camera budget can encourage experimentation.')
        await call(mcp, 'append_journal_note', journal_id=note['id'], text='Try a bicycle experiment.')
        before = app.store.read()
        result = await call(mcp, 'recall_context', query='camera experimentation')
        assert result['results'][0]['id'] == note['id']
        assert result['results'][0]['evidence']['quote'] in note['text']
        assert result['coverage']['method'] == 'keyword'
        assert app.store.read() == before
        for arguments in [dict(query=' '), dict(query='x', limit=0), dict(query='x', limit=11), dict(query='x', limit=True)]:
            with pytest.raises(ToolError):
                await call(mcp, 'recall_context', **arguments)
        await app.close()
    asyncio.run(journey())


def test_recall_http_rejects_remote_origin_and_validates_input(tmp_path, monkeypatch):
    async def journey():
        app, _ = setup(tmp_path, monkeypatch)
        factory = httpx.AsyncClient
        # setup substitutes the global factory for the MCP adapter; use its ASGI client.
        async with factory(base_url='http://127.0.0.1:8000') as client:
            assert (await client.post('/api/recall', json={'query': 'garden'}, headers={'Origin': 'https://remote.example'})).status_code == 403
            assert (await client.post('/api/recall', json={'query': 'garden', 'limit': True})).status_code == 400
            response = await client.post('/api/recall', json={'query': 'garden'})
            assert response.status_code == 200 and response.headers['cache-control'] == 'no-store'
            assert response.json()['results'] == []
        await app.close()
    asyncio.run(journey())


class AudioProviders:
    configured = True

    def __init__(self, *, failure=False):
        self.failure = failure
        self.recordings, self.modes = [], []
        self.started, self.release = asyncio.Event(), asyncio.Event()

    async def transcribe(self, file, name=None):
        self.recordings.append((name, file.content_type, file.data))
        self.started.set()
        await self.release.wait()
        if self.failure:
            raise RuntimeError('private provider response must not leak')
        return {'text': 'Practice helps. பயிற்சி.', 'segments': [{'text': 'Practice helps. பயிற்சி.', 'start': 0, 'end': 3.5}]}

    async def analyze(self, sources, context, items, mode, *args):
        self.modes.append(mode)
        suggestions = [{'kind': 'learning', 'title': 'Practice helps', 'description': 'A reflection on practice.',
                        'sourceId': sources[0]['id'], 'quote': 'Practice helps.'}] if mode == 'organize' else []
        return {'items': suggestions, 'links': []}


def test_audio_mcp_upload_processes_once_and_preserves_original_after_restart(tmp_path, monkeypatch):
    async def journey():
        provider = AudioProviders()
        app, mcp = setup(tmp_path / 'workspace', monkeypatch, provider)
        audio = tmp_path / 'My journal.M4A'
        audio.write_bytes(b'original audio bytes\x00\xff')
        tools = {tool.name: tool for tool in await mcp.list_tools()}
        assert tools['upload_audio'].annotations.readOnlyHint is False
        assert tools['upload_audio'].annotations.openWorldHint is True
        assert tools['upload_audio'].inputSchema['required'] == ['audio_path']
        first = await call(mcp, 'upload_audio', audio_path=str(audio), title='My voice journal')
        source = first['sources'][0]
        assert first['duplicates'] == 0 and first['batchId']
        assert source['status'] == 'saved' and source['origin'] == 'historical'
        await asyncio.wait_for(provider.started.wait(), 2)
        pending = await call(mcp, 'get_action_record', id=source['id'])
        assert pending['status'] == 'transcribing'
        renamed = tmp_path / 'Renamed.mp3'
        renamed.write_bytes(audio.read_bytes())
        duplicate = await call(mcp, 'upload_audio', audio_path=str(renamed))
        assert duplicate['duplicates'] == 1 and duplicate['sources'][0]['id'] == source['id']
        provider.release.set()
        await app.organizer.idle()
        ready = await call(mcp, 'get_action_record', id=source['id'])
        assert ready['status'] == 'ready' and ready['title'] == 'My voice journal'
        assert ready['text'] == 'Practice helps. பயிற்சி.' and ready['segments'][0]['end'] == 3.5
        assert provider.recordings == [('My journal.M4A', 'audio/mp4', audio.read_bytes())]
        assert provider.modes == ['organize']
        items = (await call(mcp, 'search_action', kind='learning', status='suggested'))['results']
        assert len(items) == 1 and items[0]['sourceId'] == source['id']
        again = await call(mcp, 'upload_audio', audio_path=str(audio))
        assert again['duplicates'] == 1 and again['sources'][0]['status'] == 'ready'
        assert len(app.store.read()['sources']) == len(provider.recordings) == 1
        await app.close()
        reopened = Store(tmp_path / 'workspace')
        assert reopened.read()['sources'][0] == ready
        assert (reopened.directory / 'audio' / ready['audioFile']).read_bytes() == audio.read_bytes()
        reopened.close()
    asyncio.run(journey())


def test_audio_mcp_current_journal_uses_open_reflection_without_finishing(tmp_path, monkeypatch):
    async def journey():
        provider = AudioProviders()
        provider.release.set()
        app, mcp = setup(tmp_path / 'workspace', monkeypatch, provider)
        audio = tmp_path / 'Follow-up.wav'
        audio.write_bytes(b'follow-up audio')
        thread = await action_tools.request('POST', 'threads', {'title': 'Ongoing reflection'})
        uploaded = await call(mcp, 'upload_audio', audio_path=str(audio), mode='current', thread_id=thread['id'])
        assert 'batchId' not in uploaded
        await app.organizer.idle()
        source = await call(mcp, 'get_action_record', id=uploaded['sources'][0]['id'])
        assert source['status'] == 'ready' and source['threadId'] == thread['id'] and source['origin'] == 'current'
        assert provider.modes == ['recall'] and provider.recordings[0][1] == 'audio/wav'
        assert app.store.read()['threads'][0]['status'] == 'reflecting'
        assert not app.store.read()['items']
        before = app.store.read()
        for args in [dict(mode='current', thread_id='missing'), dict(mode='current'),
                     dict(mode='historical', thread_id=thread['id']), dict(mode='current', thread_id='../bad')]:
            with pytest.raises(ToolError):
                await call(mcp, 'upload_audio', audio_path=str(audio), **args)
            assert app.store.read() == before
        await app.close()
    asyncio.run(journey())


def test_audio_mcp_failure_keeps_recording_and_exposes_safe_status(tmp_path, monkeypatch):
    async def journey():
        provider = AudioProviders(failure=True)
        provider.release.set()
        app, mcp = setup(tmp_path / 'workspace', monkeypatch, provider)
        audio = tmp_path / 'Recording.ogg'
        audio.write_bytes(b'irreplaceable recording')
        uploaded = await call(mcp, 'upload_audio', audio_path=str(audio))
        await app.organizer.idle()
        failed = await call(mcp, 'get_action_record', id=uploaded['sources'][0]['id'])
        assert failed['status'] == 'failed' and 'Transcription' in failed['error']
        assert 'private provider response' not in failed['error']
        assert (app.store.directory / 'audio' / failed['audioFile']).read_bytes() == audio.read_bytes()
        assert (await call(mcp, 'upload_audio', audio_path=str(audio)))['duplicates'] == 1
        assert len(provider.recordings) == 1
        await app.close()
    asyncio.run(journey())


def test_audio_mcp_rejects_invalid_files_before_changing_workspace(tmp_path, monkeypatch):
    async def journey():
        app, mcp = setup(tmp_path / 'workspace', monkeypatch)
        invalid = [tmp_path / 'missing.m4a', tmp_path / 'empty.wav', tmp_path / 'large.flac',
                   tmp_path / 'not-audio.txt', tmp_path / 'directory.mp3']
        invalid[1].touch()
        invalid[2].write_bytes(b'123456789')
        invalid[3].write_text('text')
        invalid[4].mkdir()
        monkeypatch.setattr(action_tools, 'MAX_AUDIO_BYTES', 8)
        before = app.store.read()
        for path in ['', 'relative.m4a', 'https://example.org/audio.mp3', *map(str, invalid)]:
            with pytest.raises(ToolError):
                await call(mcp, 'upload_audio', audio_path=path)
            assert app.store.read() == before
            assert not list((app.store.directory / 'audio').iterdir())
        await app.close()
    asyncio.run(journey())


def test_audio_mcp_transport_guards_backend_and_gives_duplicate_safe_retry(tmp_path, monkeypatch):
    async def journey():
        audio = tmp_path / 'Recording.webm'
        audio.write_bytes(b'local audio')
        mcp = FastMCP('Audio transport test')
        action_tools.register_action_tools(mcp)
        calls = []
        def offline(request):
            calls.append(request)
            raise httpx.ConnectError('private transport detail', request=request)
        factory = httpx.AsyncClient
        monkeypatch.setattr(action_tools.httpx, 'AsyncClient', lambda **kwargs: factory(transport=httpx.MockTransport(offline), **kwargs))
        for url in ['https://example.org', 'http://example.org', 'http://127.0.0.1:8000/other', 'http://name:secret@localhost:8000']:
            monkeypatch.setenv('ACTION_API_URL', url)
            with pytest.raises(ToolError, match='local Action'):
                await call(mcp, 'upload_audio', audio_path=str(audio))
        assert not calls
        for url in ['http://127.0.0.1:8000', 'http://localhost:8000/api']:
            monkeypatch.setenv('ACTION_API_URL', url)
            with pytest.raises(ToolError, match='same audio file'):
                await call(mcp, 'upload_audio', audio_path=str(audio))
        assert len(calls) == 2 and all(request.url.path == '/api/upload' for request in calls)
        assert all('multipart/form-data' in request.headers['content-type'] for request in calls)
        assert all(audio.read_bytes() in request.content for request in calls)
    asyncio.run(journey())
