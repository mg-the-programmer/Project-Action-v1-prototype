"""Local HTTP adapters for chat capture and separate source annotations."""
from fastapi import APIRouter, Request
from backend.app.core.http import OrganizerRoute, json_response, object_body
from ..capture import Capture
from ..dependencies import WorkspaceApplication

router = APIRouter(route_class=OrganizerRoute)


@router.post('/capture/sources', tags=['Chat capture'], status_code=201)
async def create_source(request: Request, application: WorkspaceApplication):
    return json_response(Capture(application.store).source(await object_body(request)), 201)


@router.post('/sources/{source_id}/notes', tags=['Journals'], status_code=201)
async def append_note(source_id: str, request: Request, application: WorkspaceApplication):
    return json_response(Capture(application.store).append_note(source_id, await object_body(request)), 201)


@router.patch('/sources/{source_id}/notes/{note_id}', tags=['Journals'])
async def edit_note(source_id: str, note_id: str, request: Request, application: WorkspaceApplication):
    return json_response(Capture(application.store).edit_note(source_id, note_id, await object_body(request)))
