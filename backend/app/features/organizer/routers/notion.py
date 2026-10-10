"""Selected Notion sources remain authoritative for note text."""
from fastapi import APIRouter, Request
from backend.app.core.http import OrganizerRoute, json_response, object_body
from ..dependencies import WorkspaceApplication

router = APIRouter(route_class=OrganizerRoute)


@router.get('/notion', tags=['Notion'])
async def status(application: WorkspaceApplication):
    return json_response(application.notion.status())

@router.patch('/notion', tags=['Notion'])
async def select(request: Request, application: WorkspaceApplication):
    return json_response(application.notion.select(await object_body(request)))

@router.post('/notion/sync', tags=['Notion'])
async def sync(application: WorkspaceApplication):
    result = application.notion.queue(False)
    return json_response(result, 202 if result['queued'] else 200)

@router.post('/notion/open', tags=['Notion'])
async def on_open(application: WorkspaceApplication):
    result = application.notion.queue(True)
    return json_response(result, 202 if result['queued'] else 200)
