"""Open workspace state at startup and close all owned work at shutdown."""
from contextlib import asynccontextmanager
import asyncio
from dataclasses import replace
import logging
import os
from .config import get_settings
from .errors import InputError
from .logging import install_access_filter

@asynccontextmanager
async def lifespan(app):
    from backend.app.features.organizer.runtime import attach_application, build_application
    from backend.app.features.organizer.cloud_backup import CloudBackupConfig, CloudBackups
    from backend.app.features.organizer.cloud_workspace import CloudWorkspace
    from backend.app.features.organizer.recovery import WorkspaceRecovery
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
    cloud_store = None
    if app.state.settings_override is None:
        mode = os.environ.get('ACTION_WORKSPACE_STORAGE', 'supabase').strip().lower() or 'supabase'
        if mode not in {'local', 'supabase'}:
            raise InputError('ACTION_WORKSPACE_STORAGE must be local or supabase.')
        config = options.get('cloud_backup')
        if mode == 'supabase':
            if config is None:
                raise InputError(options.get('cloud_backup_error') or 'The Supabase workspace needs a Server key and its existing encryption key.')
            cloud_store = CloudWorkspace(config)
            try:
                await asyncio.to_thread(cloud_store.verify_storage)
                if not await asyncio.to_thread(cloud_store.load):
                    bootstrap = CloudBackups(WorkspaceRecovery(cloud_store), config)
                    try:
                        await bootstrap.initialize_workspace()
                    finally:
                        await bootstrap.close()
            except BaseException:
                cloud_store.close()
                raise
            options['store'] = cloud_store
            options['cloud_backup'] = replace(config, external_scheduler=False)
    try:
        workspace = build_application(settings.organizer_directory, options=options)
    except BaseException:
        if cloud_store is not None:
            cloud_store.close()
        raise
    attach_application(app, workspace)
    workspace.cloud_backups.start()
    try:
        yield
    finally:
        await workspace.close()
