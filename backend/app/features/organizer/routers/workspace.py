"""Saved workspace, historical baseline, preferences and complete backups."""
import json
import asyncio
import os
import re
import httpx
from fastapi.responses import Response
from ..recovery import HOME_SECTIONS
from ..knowledge import now
from ..configuration import configuration
from ..service import InputError, Upload
from fastapi import APIRouter, Request
from backend.app.core.http import OrganizerRoute, json_response, object_body
from ..dependencies import WorkspaceApplication

router = APIRouter(route_class=OrganizerRoute)


@router.get('/workspace', tags=['Workspace'])
def workspace(application: WorkspaceApplication):
    if application.store.cloud:
        application.store.refresh()
    return json_response({**application.store.read(), 'configuration': configuration(application)})

@router.get('/baseline', tags=['Workspace'])
@router.patch('/baseline', tags=['Workspace'])
async def historical_baseline(request: Request, application: WorkspaceApplication):
    store, method = application.store, request.method
    if method == 'PATCH':
        ready = (await object_body(request)).get('ready')
        if not isinstance(ready, bool):
            raise InputError('Choose whether the historical baseline is ready.')
        store.update(lambda s: s.update(baseline={'ready': ready, 'markedAt': now()}))
    state = store.read()
    historical = [s for s in state['sources'] if s['origin'] != 'current']
    review_sources = {source['id'] for source in historical if not source.get('reviewIgnored')}
    return json_response({**state.get('baseline', {}), 'ready': state.get('baseline', {}).get('ready', False), 'saved': len(historical), 'indexed': sum(s['status'] == 'ready' for s in historical), 'failed': sum(s['status'] in ['failed', 'needs-transcript'] for s in historical), 'processing': sum(s['status'] in ['saved', 'transcribing', 'analyzing'] for s in historical), 'awaitingReview': sum(i['status'] == 'suggested' and i.get('sourceId') in review_sources for i in state['items'])})

@router.patch('/preferences', tags=['Workspace'])
async def preferences(request: Request, application: WorkspaceApplication):
    store = application.store
    body = await object_body(request)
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
    return json_response(store.read()['preferences'])

@router.get('/export', tags=['Backup'])
async def export_workspace(application: WorkspaceApplication):
    return Response(json.dumps(application.store.read(), ensure_ascii=False, indent=2), media_type='application/json', headers={'Content-Disposition': 'attachment; filename="project-action-workspace.json"', 'Cache-Control': 'no-store'})

@router.get('/backup', tags=['Backup'])
async def backup(application: WorkspaceApplication):
    return Response(json.dumps(await application.recovery.backup(application.organizer), ensure_ascii=False), media_type='application/json', headers={'Content-Disposition': 'attachment; filename="project-action-complete-backup.json"', 'Cache-Control': 'no-store'})

@router.post('/restore', tags=['Backup'], status_code=201)
async def restore(request: Request, application: WorkspaceApplication):
    return json_response(await application.recovery.restore(application.organizer, await object_body(request)), 201)

@router.get('/cloud-backup', tags=['Backup'])
async def cloud_backup_status(application: WorkspaceApplication):
    return json_response(application.cloud_backups.status())

@router.get('/cloud-backup/snapshots', tags=['Backup'])
async def cloud_backup_list(application: WorkspaceApplication):
    return json_response(await application.cloud_backups.list_backups())

@router.post('/cloud-backup/snapshots', tags=['Backup'], status_code=201)
async def create_cloud_backup(application: WorkspaceApplication):
    return json_response(await application.cloud_backups.backup(), 201)

@router.post('/cloud-backup/restore', tags=['Backup'], status_code=201)
async def restore_cloud_backup(request: Request, application: WorkspaceApplication):
    backup_id = (await object_body(request)).get('id')
    return json_response(await application.cloud_backups.restore(backup_id), 201)

@router.post('/import-existing', tags=['Journals'])
async def import_existing(application: WorkspaceApplication):
    organizer = application.organizer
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
    return json_response({'imported': imported})
