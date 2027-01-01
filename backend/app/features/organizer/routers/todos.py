"""Home checklist HTTP adapters."""
from fastapi import APIRouter, Request
from backend.app.core.http import OrganizerRoute, json_response, object_body
from ..dependencies import WorkspaceApplication
from ..todos import Todos
from ..today import focused_plan

router = APIRouter(route_class=OrganizerRoute)


@router.post('/todos', tags=['Home'], status_code=201)
async def add_todo(request: Request, application: WorkspaceApplication):
    body = await object_body(request)
    todos = Todos(application.store)
    return json_response(todos.add_plan(body) if "entries" in body else todos.add(body), 201)


@router.post('/todos/plan', tags=['Home'])
async def plan_todos(request: Request, application: WorkspaceApplication):
    return json_response(await focused_plan(application.memory, await object_body(request)))


@router.patch('/todos/{todo_id}', tags=['Home'])
async def update_todo(todo_id: str, request: Request, application: WorkspaceApplication):
    return json_response(Todos(application.store).update(todo_id, await object_body(request)))
