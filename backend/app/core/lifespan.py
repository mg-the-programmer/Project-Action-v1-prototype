"""Open workspace state at startup and close all owned work at shutdown."""
from contextlib import asynccontextmanager
from .config import get_settings
from .logging import install_access_filter

@asynccontextmanager
async def lifespan(app):
    from backend.app.features.organizer.runtime import attach_application, build_application
    settings = app.state.settings_override or get_settings()
    app.state.settings = settings
    install_access_filter()
    workspace = build_application(settings.organizer_directory)
    attach_application(app, workspace)
    try:
        yield
    finally:
        await workspace.close()
