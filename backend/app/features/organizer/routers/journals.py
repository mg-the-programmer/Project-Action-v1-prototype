"""Journal intake, original playback and reflection HTTP adapters."""
from contextlib import asynccontextmanager
from fastapi.responses import Response
from starlette.datastructures import UploadFile
from starlette.formparsers import MultiPartException, MultiPartParser
from ..service import InputError, Upload
from ..files import original_file
from ..originals import safe_original
from fastapi import APIRouter, Request
from backend.app.core.http import OrganizerRoute, json_response, object_body
from ..dependencies import WorkspaceApplication

router = APIRouter(route_class=OrganizerRoute)

UPLOAD_LIMIT = 50 * 1024 * 1024
MULTIPART_LIMIT = UPLOAD_LIMIT + 1024 * 1024


class MemoryMultipartParser(MultiPartParser):
    spool_max_size = MULTIPART_LIMIT


@asynccontextmanager
async def journal_form(request, cloud):
    if not cloud or not request.headers.get('content-type', '').lower().startswith('multipart/form-data'):
        async with request.form(max_files=30, max_fields=12, max_part_size=UPLOAD_LIMIT) as form:
            yield form
        return

    async def limited_stream():
        received = 0
        async for chunk in request.stream():
            received += len(chunk)
            if received > MULTIPART_LIMIT:
                raise MultiPartException('Import up to 50 MB in total at a time.')
            yield chunk

    parser = MemoryMultipartParser(request.headers, limited_stream(), max_files=30, max_fields=12, max_part_size=UPLOAD_LIMIT)
    try:
        form = await parser.parse()
    except MultiPartException as error:
        raise InputError(error.message, 413 if error.message.startswith('Import up to') else 400) from error
    try:
        yield form
    finally:
        await form.close()


@router.post('/threads', tags=['Reflections'], status_code=201)
async def create_thread(request: Request, application: WorkspaceApplication):
    return json_response(application.organizer.createThread((await object_body(request)).get('title')), 201)

@router.post('/upload', tags=['Journals'], status_code=201)
async def upload(request: Request, application: WorkspaceApplication):
    async with journal_form(request, application.store.cloud) as form:
        files, total = [], 0
        for file in form.getlist('files'):
            if not isinstance(file, UploadFile):
                continue
            data = await file.read(UPLOAD_LIMIT+1)
            total += len(data)
            if total > UPLOAD_LIMIT:
                raise InputError('Import up to 50 MB in total at a time.', 413)
            files.append(Upload(file.filename or '', file.content_type or 'application/octet-stream', data))
        result = await application.organizer.upload(files, str(form.get('mode') or 'historical'), str(form.get('threadId') or '') or None, str(form.get('title') or ''), str(form.get('text') or ''), str(form.get('promptedBy') or '') or None)
    return json_response(result, 201)

@router.get('/batches/{batch_id}/files', tags=['Journals'])
def import_batch_files(batch_id: str, application: WorkspaceApplication):
    state = application.store.read()
    batch = next((batch for batch in state['batches'] if batch['id'] == batch_id), None)
    if batch is None:
        raise InputError('Import batch was not found.', 404)
    if 'files' in batch:
        return json_response(batch['files'])

    sources = {source['id']: source for source in state['sources']}
    originals = application.store.originals
    files = []
    for source_id in dict.fromkeys(batch['sourceIds']):
        source = sources.get(source_id)
        if source is None:
            continue
        audio = source.get('audioFile')
        path = f'audio/{audio}' if audio else f"originals/{source.get('originalFile') or ''}"
        size = originals.size(path) if safe_original(path) and originals.exists(path) else None
        files.append({'name': source.get('fileName') or source['title'], 'size': size,
                      'sourceId': source_id, 'hasAudio': bool(audio)})
    return json_response(files)

@router.get('/sources/search', tags=['Journals'])
async def search_sources(request: Request, application: WorkspaceApplication):
    terms = request.query_params.get('q', '').strip().lower().split()
    source_type = request.query_params.get('type')
    if source_type and source_type not in ['note', 'journal']:
        raise InputError('Choose notes or journals as the source type.')
    sources = sorted((s for s in application.store.read()['sources'] if (not source_type or s['type'] == source_type) and all(term in (s['title']+'\n'+s['text']).lower() for term in terms)), key=lambda s: s['createdAt'], reverse=True)
    return json_response({'sources': sources, 'total': len(sources), 'search': 'local-text'})

@router.post('/journals/retranscribe', tags=['Journals'])
async def retranscribe_journals(application: WorkspaceApplication):
    return json_response(application.organizer.retranscribe_all())


@router.get('/sources/{source_id}', tags=['Journals'])
async def get_source(source_id: str, application: WorkspaceApplication):
    return json_response(application.organizer.source(source_id))

@router.patch('/sources/{source_id}', tags=['Journals'])
async def edit_source(source_id: str, request: Request, application: WorkspaceApplication):
    application.organizer.editSource(source_id, await object_body(request))
    return json_response(application.organizer.source(source_id))

@router.post('/sources/{source_id}/retry', tags=['Journals'])
async def retry_source(source_id: str, application: WorkspaceApplication):
    application.organizer.retry(source_id)
    return json_response({'queued': True})

@router.get('/sources/{source_id}/audio', tags=['Journals'])
def audio(source_id: str, request: Request, application: WorkspaceApplication):
    source = application.organizer.source(source_id)
    if not source.get('audioFile'):
        raise InputError('No audio was supplied for this journal.', 404)
    return original_file(application, 'audio', source['audioFile'], mime=source.get('audioType', 'application/octet-stream'), request=request)

def preserved_file(source_id, request, application, transcript=False):
    source = application.organizer.source(source_id)
    original = source.get('originalFile')
    if request.query_params.get('version'):
        try:
            version = int(request.query_params['version'])
        except ValueError:
            raise InputError('Choose a saved source version.')
        if version != source.get('sourceVersion', 1):
            original = next((v.get('originalFile') for v in source.get('versions', []) if v['version'] == version), None)
    name = source.get('transcriptFile') if transcript else original
    if not name:
        raise InputError('No original file was supplied for this source.', 404)
    return original_file(application, 'originals', name)

@router.get('/sources/{source_id}/original', tags=['Journals'])
def original(source_id: str, request: Request, application: WorkspaceApplication):
    return preserved_file(source_id, request, application)

@router.get('/sources/{source_id}/transcript', tags=['Journals'])
def transcript(source_id: str, request: Request, application: WorkspaceApplication):
    return preserved_file(source_id, request, application, transcript=True)

@router.post('/threads/{thread_id}/finish', tags=['Reflections'])
async def finish_reflection(thread_id: str, request: Request, application: WorkspaceApplication):
    application.organizer.finish(thread_id, bool((await object_body(request)).get('manual')))
    return json_response({'queued': True})

@router.post('/threads/{thread_id}/reopen', tags=['Reflections'])
async def reopen_reflection(thread_id: str, application: WorkspaceApplication):
    def reopen(state):
        thread = next((t for t in state['threads'] if t['id'] == thread_id), None)
        if not thread or thread.get('busy'):
            raise InputError('Reflection is unavailable or processing.')
        thread['status'] = 'reflecting'
        thread.pop('error', None)
    application.store.update(reopen)
    return json_response({'reopened': True})
