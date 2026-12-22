# Simple Home to-do list

Status: resolved

Add a simple checklist near the top of Home: type a reminder, add it, check it off, and reopen completed entries. Save it durably without needing a project or idea.

## Verification criteria

- Added to-dos survive reload/reopening and complete backup/restore.
- Completing and reopening preserves the reminder and stores the correct state.
- Invalid writes leave the workspace untouched; retried adds reuse their capture key.
- Existing project-task parent rules remain intact.
- Home displays an accessible, usable add form on desktop and narrow screens.

Implementation and evidence: [simple checklist](issues/01-simple-checklist.md).
