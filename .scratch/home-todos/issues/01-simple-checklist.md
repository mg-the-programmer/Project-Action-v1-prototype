# Add a persistent checklist to Home

Type: task
Status: resolved

## Answer

Home now shows a simple To-do card near the top. Type a reminder and add it or press Enter; use its checkbox to complete it. Completed reminders are collapsed under Completed and can be unchecked to reopen. Blank input is rejected; failed saves keep the draft; retries reuse the capture key. No project or idea selection is needed.

The `todos` workspace collection has independent reminders, preserving the existing project-task relationship rules. Local `POST /api/todos` and `PATCH /api/todos/{id}` save through SQLite transactions. Complete backups validate and restore the checklist, including completion dates, and protect a workspace containing reminders from being overwritten by restore. Existing workspaces and backups without `todos` remain compatible.

## Verification

- Backend suite: 164 passed, 1 skipped, 5 external integration tests deselected.
- Frontend: 22 passed; type check and production build passed.
- HTTP tests verified adds, completion/reopening, retry reuse, unchanged state after invalid input, reopen of saved storage, and complete backup/restore.
- Live backend restarted after a complete private backup; the new routes are active.
- Browser verified the Home card and add-button availability for blank/nonblank drafts. User reminders were not populated with test data.
- Screenshot: [Home To-do](../previews/home-todo.png).
