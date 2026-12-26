"""Compose the durable Organizer and its real or substituted adapters."""
from __future__ import annotations
from dataclasses import dataclass
from types import SimpleNamespace
from fastapi import FastAPI
from backend.app.core.config import REPOSITORY_ROOT
from .store import Store
from .recovery import WorkspaceRecovery
from .cloud_backup import CloudBackups
from .service import Organizer
from .providers import ConfiguredProviders
from .images import Images, ConfiguredImages
from .knowledge import Knowledge
from .notion import NotionSync, ConfiguredNotion
from .memory import Memory, ConfiguredMemory

ROOT = REPOSITORY_ROOT

@dataclass
class Application:
    store: Store
    organizer: Organizer
    providers: object
    images: Images
    memory: Memory
    notion: NotionSync
    knowledge: Knowledge
    recovery: WorkspaceRecovery
    cloud_backups: CloudBackups

    async def close(self):
        # Cancel pending transport work before closing SQLite. The saved source
        # state is recovered as retryable on the next application startup.
        await self.cloud_backups.close()
        await self.organizer.close()
        self.store.close()


def build_application(directory=None, providers=None, options=None):
    providers = providers or ConfiguredProviders()
    options = options or {}
    store = options.get('store') or Store(directory or ROOT/'.local'/'organizer')
    organizer = Organizer(store, providers)
    images = Images(store, organizer, options.get('images') or ConfiguredImages())
    notion = NotionSync(store, organizer, options.get('notion') or ConfiguredNotion())
    memory_provider = options.get('memory') or (ConfiguredMemory() if isinstance(
        providers, ConfiguredProviders) else SimpleNamespace(configured=False))
    memory = Memory(store, memory_provider)
    organizer.memory = memory
    recovery = WorkspaceRecovery(store)
    cloud_backups = CloudBackups(recovery, options.get('cloud_backup'),
        transport=options.get('cloud_backup_transport'), configuration_error=options.get('cloud_backup_error'))
    return Application(store, organizer, providers, images, memory, notion, Knowledge(store), recovery, cloud_backups)


def attach_application(app, application):
    app.state.application = application
    for name in ['store', 'organizer', 'images', 'memory', 'notion', 'knowledge', 'recovery']:
        setattr(app.state, name, getattr(application, name))


def create_application(directory, providers=None, options=None):
    """Isolated application factory: consumers test through the HTTP interface."""
    app = FastAPI(title='Project Action Organizer')
    attach_application(app, build_application(directory, providers, options))
    from .router import router
    app.include_router(router)
    return app
