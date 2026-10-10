"""Request dependencies; no feature router creates its own saved workspace."""
from typing import Annotated
from fastapi import Depends, Request
from .runtime import Application
from .service import InputError

async def get_application(request: Request) -> Application:
    application = getattr(request.app.state, "application", None)
    if application is None:
        raise InputError("The local workspace is opening. Start the FastAPI application normally.", 503)
    return application

WorkspaceApplication = Annotated[Application, Depends(get_application)]
