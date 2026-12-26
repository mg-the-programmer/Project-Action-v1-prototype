"""Open workspace state at startup and close all owned work at shutdown."""
from contextlib import asynccontextmanager
import logging
from .config import get_settings
from .errors import InputError
from .logging import install_access_filter

@asynccontextmanager
async def lifespan(app):
    from backend.app.features.organizer.runtime import attach_application, build_application
    from backend.app.features.organizer.cloud_backup import CloudBackupConfig
    settings = app.state.settings_override or get_settings()
    app.state.settings = settings
    install_access_filter()
    # Application diagnostics carry operation and request IDs; HTTPX's generic
    # per-request INFO lines add noise and can expose configured URLs.
    logging.getLogger('httpx').setLevel(logging.WARNING)
    options = {}
    if app.state.settings_override is None:
        try:
            options['cloud_backup'] = CloudBackupConfig.from_environment()
        except InputError as error:
            options['cloud_backup_error'] = error.message
    workspace = build_application(settings.organizer_directory, options=options)
    attach_application(app, workspace)
    workspace.cloud_backups.start()
    try:
        yield
    finally:
        await workspace.close()
