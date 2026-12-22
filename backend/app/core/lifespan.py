"""Open workspace state at startup and close all owned work at shutdown."""
from contextlib import asynccontextmanager
import logging
from .config import get_settings
from .logging import install_access_filter

@asynccontextmanager
async def lifespan(app):
    from backend.app.features.organizer.runtime import attach_application, build_application
    settings = app.state.settings_override or get_settings()
    app.state.settings = settings
    install_access_filter()
    # Application diagnostics carry operation and request IDs; HTTPX's generic
    # per-request INFO lines add noise and can expose configured URLs.
    logging.getLogger('httpx').setLevel(logging.WARNING)
    workspace = build_application(settings.organizer_directory)
    attach_application(app, workspace)
    try:
        yield
    finally:
        await workspace.close()
