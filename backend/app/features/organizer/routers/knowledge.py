"""Reviewed knowledge, learning topics and graph links."""
from fastapi import APIRouter, Request
from backend.app.core.http import OrganizerRoute, json_response, object_body
from ..dependencies import WorkspaceApplication
from ..reviewed_knowledge import ReviewedKnowledge

router = APIRouter(route_class=OrganizerRoute)


@router.post('/items', tags=['Knowledge'], status_code=201)
async def create_item(request: Request, application: WorkspaceApplication):
    return json_response(application.organizer.addItem(await object_body(request)), 201)

@router.patch('/items/{item_id}', tags=['Knowledge'])
async def edit_item(item_id: str, request: Request, application: WorkspaceApplication):
    return json_response(application.organizer.editItem(item_id, await object_body(request)))

@router.post('/items/review', tags=['Knowledge'])
async def review_items(request: Request, application: WorkspaceApplication):
    body = await object_body(request)
    return json_response(ReviewedKnowledge(application.store).review_items(body.get('itemIds'), body.get('status')))


@router.patch('/sources/{source_id}/review', tags=['Knowledge'])
async def set_source_review(request: Request, source_id: str, application: WorkspaceApplication):
    body = await object_body(request)
    return json_response(ReviewedKnowledge(application.store).set_source_review_ignored(source_id, body.get('ignored')))


@router.post('/topics', tags=['Knowledge'], status_code=201)
async def create_topic(request: Request, application: WorkspaceApplication):
    return json_response(application.knowledge.saveTopic(await object_body(request)), 201)

@router.patch('/topics/{topic_id}', tags=['Knowledge'])
async def edit_topic(topic_id: str, request: Request, application: WorkspaceApplication):
    return json_response(application.knowledge.saveTopic(await object_body(request), topic_id))

@router.post('/links', tags=['Connections'], status_code=201)
async def create_link(request: Request, application: WorkspaceApplication):
    body = await object_body(request)
    return json_response(application.organizer.addLink(body.get('from'), body.get('to'), body.get('label')), 201)

@router.post('/links/goal-decision', tags=['Connections'], status_code=201)
async def record_goal_decision(request: Request, application: WorkspaceApplication):
    body = await object_body(request)
    link = ReviewedKnowledge(application.store).create_link(
        body.get('goalId'), body.get('decisionId'), 'Led to this decision', goal_reason=body.get('reason') or '',
    )
    return json_response(link, 201)


@router.patch('/links/{link_id}', tags=['Connections'])
async def edit_link(link_id: str, request: Request, application: WorkspaceApplication):
    return json_response(application.organizer.editLink(link_id, await object_body(request)))
