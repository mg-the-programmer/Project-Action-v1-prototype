"""Consent-aware recall and optional memory illustrations."""
from fastapi import APIRouter, Request
from backend.app.core.http import OrganizerRoute, json_response, object_body
from ..dependencies import WorkspaceApplication
from ..today import today_plan
from ..sketch import reflection_sketch

router = APIRouter(route_class=OrganizerRoute)


@router.post('/recall', tags=['Memory'])
async def recall(request: Request, application: WorkspaceApplication):
    body = await object_body(request)
    return json_response(await application.memory.recall(body.get('query'), body.get('limit', 3)))


@router.get('/context', tags=['Memory'])
async def context(request: Request, application: WorkspaceApplication):
    return json_response(await application.memory.context(request.query_params.get('query')))

@router.post('/ask', tags=['Memory'])
async def ask(request: Request, application: WorkspaceApplication):
    return json_response(await application.memory.ask((await object_body(request)).get('question')))

@router.post('/sources/{source_id}/reflection-sketch', tags=['Memory'])
async def sketch(source_id: str, request: Request, application: WorkspaceApplication):
    return json_response(await reflection_sketch(application.memory, source_id, await object_body(request)))


@router.post('/sources/{source_id}/today-plan', tags=['Memory'])
async def plan_today(source_id: str, application: WorkspaceApplication, contextOnly: bool = False):
    return json_response(await today_plan(application.memory, source_id, context_only=contextOnly))


@router.post('/moments/{moment_id}/recreate', tags=['Memory'], status_code=202)
async def recreate(moment_id: str, request: Request, application: WorkspaceApplication):
    return json_response(application.images.generate(moment_id, (await object_body(request)).get('scenario')), 202)

@router.get('/recreations/{recreation_id}/image', tags=['Memory'])
async def image(recreation_id: str, application: WorkspaceApplication):
    return application.images.image(recreation_id)
