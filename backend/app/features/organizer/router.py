"""Register Organizer features explicitly; do not dispatch on path strings."""
from fastapi import APIRouter
from backend.app.core.http import OrganizerRoute, json_response
from .routers import capture, journals, knowledge, memory, notion, todos, workspace

router = APIRouter(prefix='/api', route_class=OrganizerRoute)
for feature in (workspace, journals, knowledge, memory, notion, capture, todos):
    router.include_router(feature.router)

@router.api_route('/{path:path}', methods=['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'HEAD', 'OPTIONS'], include_in_schema=False)
async def unknown_route(path: str):
    return json_response({'detail': 'Not found.'}, 404)
