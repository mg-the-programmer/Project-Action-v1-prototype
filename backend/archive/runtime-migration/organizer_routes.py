"""One native HTTP adapter for the durable organizer on FastAPI's port 8000."""
from __future__ import annotations
import json
import asyncio
import logging
import os
import re
import time
from dataclasses import dataclass
from pathlib import Path
from types import SimpleNamespace
import httpx
from fastapi import APIRouter, FastAPI, Request, HTTPException
from fastapi.responses import JSONResponse, Response
from starlette.datastructures import UploadFile
from .store import Store
from .service import Organizer, InputError, Upload
from .providers import ConfiguredProviders
from .images import Images, ConfiguredImages
from .knowledge import Knowledge, now
from .notion import NotionSync, ConfiguredNotion
from .memory import Memory, ConfiguredMemory
from .backup import complete_backup, restore_backup, HOME_SECTIONS

logger = logging.getLogger('uvicorn.error')
ROOT = Path(__file__).resolve().parents[2]


@dataclass
class Application:
    store: Store
    organizer: Organizer
    providers: object
    images: Images
    memory: Memory
    notion: NotionSync
    knowledge: Knowledge

    async def close(self):
        # Cancel pending transport work before closing SQLite. The saved source
        # state is recovered as retryable on the next application startup.
        await self.organizer.close()
        self.store.close()


def build_application(directory=None, providers=None, options=None):
    providers = providers or ConfiguredProviders()
    options = options or {}
    store = Store(directory or ROOT/'.local'/'organizer')
    organizer = Organizer(store, providers)
    images = Images(store, organizer, options.get('images') or ConfiguredImages())
    notion = NotionSync(store, organizer, options.get('notion') or ConfiguredNotion())
    memory_provider = options.get('memory') or (ConfiguredMemory() if isinstance(
        providers, ConfiguredProviders) else SimpleNamespace(configured=False))
    memory = Memory(store, memory_provider)
    organizer.memory = memory
    return Application(store, organizer, providers, images, memory, notion, Knowledge(store))


def attach_application(app, application):
    app.state.application = application
    for name in ['store', 'organizer', 'images', 'memory', 'notion', 'knowledge']:
        setattr(app.state, name, getattr(application, name))


def create_application(directory, providers=None, options=None):
    """Isolated application factory: consumers test through the HTTP interface."""
    app = FastAPI(title='Project Action Organizer')
    attach_application(app, build_application(directory, providers, options))
    app.include_router(router)
    return app


def _route_shape(path):
    singles = {'workspace', 'threads', 'notion', 'upload', 'sources/search', 'items', 'topics', 'context', 'ask',
               'baseline', 'links', 'preferences', 'export', 'backup', 'restore', 'import-existing', 'notion/sync', 'notion/open'}
    if path in singles:
        return '/api/'+path
    for pattern, replacement in [(r'sources/[\w-]+(?:/(?:retry|audio|original|transcript))?', None), (r'threads/[\w-]+/(?:finish|reopen)', None), (r'moments/[\w-]+/recreate', None), (r'recreations/[\w-]+/image', None), (r'(?:topics|items|links)/[\w-]+', None)]:
        if re.fullmatch(pattern, path, re.ASCII):
            parts = path.split('/')
            parts[1] = ':id'
            return '/api/'+'/'.join(parts)
    return '/api/unknown'


def _json(value, status=200):
    return JSONResponse(value, status_code=status, headers={'Cache-Control': 'no-store'})


def _file(application, folder, name, *, mime=None, request=None):
    if not isinstance(name, str) or not name or '/' in name or '\\' in name or Path(name).name != name:
        raise InputError('Invalid original file reference.', 404)
    path = application.store.directory/folder/name
    if not path.is_file():
        raise InputError('The original file is unavailable on this computer.', 404)
    size = path.stat().st_size
    headers = {'Cache-Control': 'private, no-store', 'Content-Type': mime or (
        'application/json' if name.endswith('.json') else 'text/plain; charset=utf-8')}
    if folder != 'audio':
        return Response(path.read_bytes(), headers=headers)
    headers.update({'Accept-Ranges': 'bytes', 'Content-Length': str(size)})
    value = request.headers.get('range') if request else None
    if value:
        parts = re.fullmatch(r'bytes=(\d*)-(\d*)', value)
        start, end = 0, size-1
        if parts:
            if parts[1]:
                start = int(parts[1])
                if parts[2]:
                    end = min(int(parts[2]), end)
            elif parts[2]:
                start = max(0, size-int(parts[2]))
        if not parts or not (parts[1] or parts[2]) or start > end or start >= size or start > 2**53-1 or end > 2**53-1 or not parts[1] and int(parts[2]) == 0:
            return Response(status_code=416, headers={**headers, 'Content-Length': '0', 'Content-Range': f'bytes */{size}'})
        with path.open('rb') as recording:
            recording.seek(start)
            data = recording.read(end-start+1)
        return Response(data, status_code=206, headers={**headers, 'Content-Length': str(len(data)), 'Content-Range': f'bytes {start}-{end}/{size}'})
    return Response(path.read_bytes(), headers=headers)


def _config(application):
    providers = application.providers
    return {'ai': bool(getattr(providers, 'analysisConfigured', getattr(providers, 'configured', False))), 'transcription': bool(getattr(providers, 'transcriptionConfigured', os.environ.get('OPENAI_API_KEY'))), 'transcriptionProvider': 'openai-compatible', 'transcriptionModel': 'whisper-1', 'notion': application.notion.provider.configured, 'images': application.images.provider.configured, 'storage': 'this-computer'}


async def _body(request):
    body = await request.json()
    if not isinstance(body, dict):
        raise InputError('Submit the change as an object.')
    return body


async def _dispatch(application, request, path):
    store, organizer = application.store, application.organizer
    method = request.method
    params = request.query_params
    if path == 'workspace' and method == 'GET':
        return _json({**store.read(), 'configuration': _config(application)})
    if path == 'threads' and method == 'POST':
        return _json(organizer.createThread((await _body(request)).get('title')), 201)
    if path == 'notion' and method == 'GET':
        return _json(application.notion.status())
    if path == 'notion' and method == 'PATCH':
        return _json(application.notion.select(await _body(request)))
    if path in ['notion/sync', 'notion/open'] and method == 'POST':
        result = application.notion.queue(path.endswith('/open'))
        return _json(result, 202 if result['queued'] else 200)
    if path == 'upload' and method == 'POST':
        # Bound parsing and each read before materializing bytes. Starlette spools
        # uploads onto disk; only the 50MB selection enters the domain module.
        async with request.form(max_files=30, max_fields=12, max_part_size=50*1024*1024) as form:
            files = []
            total = 0
            for file in form.getlist('files'):
                if not isinstance(file, UploadFile):
                    continue
                data = await file.read(50*1024*1024+1)
                total += len(data)
                if total > 50*1024*1024:
                    raise InputError('Import up to 50 MB in total at a time.', 413)
                files.append(Upload(file.filename or '',
                             file.content_type or 'application/octet-stream', data))
            result = await organizer.upload(files, str(form.get('mode') or 'historical'), str(form.get('threadId') or '') or None, str(form.get('title') or ''), str(form.get('text') or ''), str(form.get('promptedBy') or '') or None)
        return _json(result, 201)
    if path == 'sources/search' and method == 'GET':
        terms = params.get('q', '').strip().lower().split()
        type = params.get('type')
        if type and type not in ['note', 'journal']:
            raise InputError('Choose notes or journals as the source type.')
        sources = sorted((s for s in store.read()['sources'] if (not type or s['type'] == type) and all(term in (
            s['title']+'\n'+s['text']).lower() for term in terms)), key=lambda s: s['createdAt'], reverse=True)
        return _json({'sources': sources, 'total': len(sources), 'search': 'local-text'})
    match = re.fullmatch(r'moments/([\w-]+)/recreate', path, re.ASCII)
    if match and method == 'POST':
        return _json(application.images.generate(match[1], (await _body(request)).get('scenario')), 202)
    match = re.fullmatch(r'recreations/([\w-]+)/image', path, re.ASCII)
    if match and method == 'GET':
        return application.images.image(match[1])
    match = re.fullmatch(r'sources/([\w-]+)(?:/(retry|audio|original|transcript))?', path, re.ASCII)
    if match:
        source = organizer.source(match[1])
        action = match[2]
        if action is None and method == 'GET':
            return _json(source)
        if action in ['original', 'transcript'] and method == 'GET':
            original = source.get('originalFile')
            if params.get('version'):
                try:
                    version = int(params['version'])
                except ValueError:
                    raise InputError('Choose a saved source version.')
                if version != source.get('sourceVersion', 1):
                    original = next((v.get('originalFile') for v in source.get(
                        'versions', []) if v['version'] == version), None)
            name = source.get('transcriptFile') if action == 'transcript' else original
            if not name:
                raise InputError('No original file was supplied for this source.', 404)
            return _file(application, 'originals', name)
        if action == 'retry' and method == 'POST':
            organizer.retry(source['id'])
            return _json({'queued': True})
        if action == 'audio' and method == 'GET':
            if not source.get('audioFile'):
                raise InputError('No audio was supplied for this journal.', 404)
            return _file(application, 'audio', source['audioFile'], mime=source.get('audioType', 'application/octet-stream'), request=request)
        if action is None and method == 'PATCH':
            organizer.editSource(source['id'], await _body(request))
            return _json(organizer.source(source['id']))
    match = re.fullmatch(r'threads/([\w-]+)/(finish|reopen)', path, re.ASCII)
    if match and method == 'POST':
        if match[2] == 'finish':
            organizer.finish(match[1], bool((await _body(request)).get('manual')))
            return _json({'queued': True})

        def reopen(state):
            thread = next((t for t in state['threads'] if t['id'] == match[1]), None)
            if not thread or thread.get('busy'):
                raise InputError('Reflection is unavailable or processing.')
            thread['status'] = 'reflecting'
            thread.pop('error', None)
        store.update(reopen)
        return _json({'reopened': True})
    if path == 'items' and method == 'POST':
        return _json(organizer.addItem(await _body(request)), 201)
    if path == 'topics' and method == 'POST':
        return _json(application.knowledge.saveTopic(await _body(request)), 201)
    if path == 'context' and method == 'GET':
        return _json(await application.memory.context(params.get('query')))
    if path == 'ask' and method == 'POST':
        return _json(await application.memory.ask((await _body(request)).get('question')))
    if path == 'baseline' and method in ['GET', 'PATCH']:
        if method == 'PATCH':
            ready = (await _body(request)).get('ready')
            if not isinstance(ready, bool):
                raise InputError('Choose whether the historical baseline is ready.')
            store.update(lambda s: s.update(baseline={'ready': ready, 'markedAt': now()}))
        state = store.read()
        historical = [s for s in state['sources'] if s['origin'] != 'current']
        return _json({**state.get('baseline', {}), 'ready': state.get('baseline', {}).get('ready', False), 'saved': len(historical), 'indexed': sum(s['status'] == 'ready' for s in historical), 'failed': sum(s['status'] in ['failed', 'needs-transcript'] for s in historical), 'processing': sum(s['status'] in ['saved', 'transcribing', 'analyzing'] for s in historical), 'awaitingReview': sum(i['status'] == 'suggested' and any(s['id'] == i.get('sourceId') for s in historical) for i in state['items'])})
    match = re.fullmatch(r'topics/([\w-]+)', path, re.ASCII)
    if match and method == 'PATCH':
        return _json(application.knowledge.saveTopic(await _body(request), match[1]))
    match = re.fullmatch(r'items/([\w-]+)', path, re.ASCII)
    if match and method == 'PATCH':
        return _json(organizer.editItem(match[1], await _body(request)))
    if path == 'links' and method == 'POST':
        body = await _body(request)
        return _json(organizer.addLink(body.get('from'), body.get('to'), body.get('label')), 201)
    match = re.fullmatch(r'links/([\w-]+)', path, re.ASCII)
    if match and method == 'PATCH':
        return _json(organizer.editLink(match[1], await _body(request)))
    if path == 'preferences' and method == 'PATCH':
        body = await _body(request)
        choices = {'theme': ['light', 'dark', 'system'], 'width': ['wide', 'comfortable'], 'density': [
            'comfortable', 'compact'], 'sidebar': ['shown', 'hidden']}
        for key, value in body.items():
            if key not in ['sections', 'title', *choices]:
                raise InputError('Unknown workspace preference.')
            if key in choices and value not in choices[key]:
                raise InputError(f'Choose a supported {key} setting.')
        if 'title' in body:
            if not isinstance(body['title'], str) or not 1 <= len(body['title'].strip()) <= 120:
                raise InputError('Home title must contain 1 to 120 characters.')
            body['title'] = body['title'].strip()
        if 'sections' in body and (not isinstance(body['sections'], list) or any(v not in HOME_SECTIONS for v in body['sections']) or len(set(body['sections'])) != len(body['sections'])):
            raise InputError('Choose each supported Home section at most once.')
        store.update(lambda s: s['preferences'].update(body))
        return _json(store.read()['preferences'])
    if path == 'export' and method == 'GET':
        return Response(json.dumps(store.read(), ensure_ascii=False, indent=2), media_type='application/json', headers={'Content-Disposition': 'attachment; filename="project-action-workspace.json"', 'Cache-Control': 'no-store'})
    if path == 'backup' and method == 'GET':
        return Response(json.dumps(await complete_backup(store, organizer), ensure_ascii=False), media_type='application/json', headers={'Content-Disposition': 'attachment; filename="project-action-complete-backup.json"', 'Cache-Control': 'no-store'})
    if path == 'restore' and method == 'POST':
        return _json(await restore_backup(store, organizer, await _body(request)), 201)
    if path == 'import-existing' and method == 'POST':
        if not os.environ.get('SUPABASE_URL') or not os.environ.get('SUPABASE_KEY'):
            raise InputError('Existing knowledge needs its Supabase connection configured.')
        async with asyncio.timeout(30):
            async with httpx.AsyncClient(timeout=30, follow_redirects=False) as client:
                response = await client.get(os.environ['SUPABASE_URL'].rstrip('/')+'/rest/v1/entries', params={'select': 'id,content,source_file,source_type,chunk_index,chunk_strategy,recorded_at', 'order': 'source_file,chunk_index', 'limit': '10000'}, headers={'apikey': os.environ['SUPABASE_KEY'], 'Authorization': 'Bearer '+os.environ['SUPABASE_KEY']})
            if not response.is_success:
                raise InputError(
                    f'Could not read existing knowledge (HTTP {response.status_code}).')
            rows = response.json()
        if not isinstance(rows, list):
            raise InputError('Could not read existing knowledge.')
        grouped = {}
        for row in rows:
            grouped.setdefault(row.get('source_file') or row['id'], []).append(row)
        files = []
        for key, all in grouped.items():
            canonical = [r for r in all if r.get('chunk_strategy') == 'pause'] or all
            text = '\n\n'.join(r['content'] for r in canonical)
            name = re.split(r'[\\/]', key)[-1]
            name = re.sub(r'\.json$', '', name) + \
                ('.md' if all[0].get('source_type') == 'notion_note' else '.txt')
            files.append(Upload(name, 'text/plain', text.encode()))
        imported = 0
        for offset in range(0, len(files), 30):
            result = await organizer.upload(files[offset:offset+30], 'historical', None, 'Existing knowledge')
            imported += len(result['sources'])-result['duplicates']
        return _json({'imported': imported})
    return _json({'detail': 'Not found.'}, 404)


router = APIRouter()


@router.api_route('/api/{path:path}', methods=['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'HEAD', 'OPTIONS'])
async def organizer_request(path: str, request: Request):
    started = time.monotonic()
    if request.url.hostname not in ['localhost', '127.0.0.1', '::1']:
        return _json({'detail': 'Local access only.'}, 403)
    origin = request.headers.get('origin')
    own = f'{request.url.scheme}://{request.url.netloc}'
    if origin and origin not in [own, 'http://localhost:3000', 'http://127.0.0.1:3000']:
        return _json({'detail': 'Open the application from its local address.'}, 403)
    try:
        length = request.headers.get('content-length')
        if length and int(length) > 450*1024*1024:
            return _json({'detail': 'The submitted data exceeds the local request limit.'}, 413)
        application = getattr(request.app.state, 'application', None)
        if application is None:
            return _json({'detail': 'The local workspace is opening. Start the FastAPI application normally.'}, 503)
        response = await _dispatch(application, request, path)
    except InputError as error:
        response = _json({'detail': error.message}, error.status)
    except HTTPException as error:
        response = _json({'detail': 'Could not read the submitted data.'}, error.status_code)
    except (ValueError, UnicodeDecodeError):
        response = _json({'detail': 'Could not read the submitted data.'}, 400)
    except Exception:
        response = _json(
            {'detail': 'Could not save this change. Your existing workspace is preserved.'}, 500)
    polling = request.method == 'GET' and path in ['workspace', 'notion', 'baseline']
    if not polling or response.status_code >= 400:
        # Never include source content, upload names, queries, credentials or raw
        # provider errors in logs. Only known route shapes are disclosed.
        logger.info(json.dumps({'event': 'request.failed' if response.status_code >= 400 else 'request.completed', 'method': request.method,
                    'route': _route_shape(path), 'status': response.status_code, 'durationMs': round((time.monotonic()-started)*1000)}))
    return response
