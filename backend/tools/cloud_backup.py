"""Run a scheduled cloud backup without starting or stopping the web backend."""
import asyncio
import logging
import sqlite3

from backend.app.core.config import get_settings
from backend.app.core.errors import InputError
from backend.app.features.organizer.cloud_backup import CloudBackupConfig, CloudBackups
from backend.app.features.organizer.recovery import WorkspaceRecovery
from backend.app.features.organizer.store import Store


async def run():
    logging.getLogger('httpx').setLevel(logging.WARNING)
    settings = get_settings()
    config = CloudBackupConfig.from_environment()
    if config is None or not config.external_scheduler:
        raise InputError('Set ACTION_BACKUP_AUTOMATIC=external to run the scheduled backup command.')
    store = Store(settings.organizer_directory, read_only=True)
    backups = CloudBackups(WorkspaceRecovery(store), config)
    try:
        result = await backups.backup_if_due()
        print('Complete encrypted backup saved.' if result else 'No new backup was due.', flush=True)
    finally:
        await backups.close()
        store.close()


if __name__ == '__main__':
    try:
        asyncio.run(run())
    except InputError as error:
        print(error.message, flush=True)
        raise SystemExit(1) from None
    except (OSError, sqlite3.Error):
        print('The scheduled backup could not open the local workspace.', flush=True)
        raise SystemExit(1) from None
