"""Home checklist HTTP adapters."""
from fastapi import APIRouter, Request
from backend.app.core.http import OrganizerRoute, json_response, object_body
from ..dependencies import WorkspaceApplication
from ..todos import Todos

router = APIRouter(route_class=OrganizerRoute)


@router.post('/todos', tags=['Home'], status_code=201)
async def add_todo(request: Request, application: WorkspaceApplication):
    return json_response(Todos(application.store).add(await object_body(request)), 201)


@router.patch('/todos/{todo_id}', tags=['Home'])
async def update_todo(todo_id: str, request: Request, application: WorkspaceApplication):
    return json_response(Todos(application.store).update(todo_id, await object_body(request)))
