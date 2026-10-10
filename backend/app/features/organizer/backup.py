"""Compatibility adapters for the complete-workspace recovery interface."""
from .recovery import HOME_SECTIONS, LIMIT, WorkspaceRecovery


async def complete_backup(store, organizer):
    return await WorkspaceRecovery(store).backup(organizer)


async def restore_backup(store, organizer, backup):
    return await WorkspaceRecovery(store).restore(organizer, backup)
