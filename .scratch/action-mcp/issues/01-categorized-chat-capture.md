# Categorized MCP findings and persistent journal notes

Type: task
Status: resolved

Implement chat-to-Action capture. The final scope follows the owner's request for one finding tool with a category instead of separate tools per knowledge category.

## Answer

`create_finding` routes learning, idea, project, persona, example and task into the native local workspace. Optional details carry project progress, persona type, or personal example event/meaning/lesson/date/reuse eligibility. Chat discoveries default to suggestions, confirmed tasks require a confirmed parent, and original source evidence remains validated.

Source tools create written notes/journals and append separate persistent annotations. The original journal page and prototype A both save/edit additional notes. Review and collection cards display chat/source provenance. Stable capture keys reuse a successful save on retry; changed content conflicts.

Global Codex configuration now includes the existing personal-kb server. Global instructions point to private capture guidance and pending-outbox handling. Original global files are backed up under `C:/Users/alpha/.codex/backups/action-mcp-20261014/`.

## Verification

- Backend: 162 passed, 1 skipped, 5 integration tests deselected; final targeted capture/recovery run: 11 passed.
- Frontend: 22 passed, type check and production build passed.
- Each of the six finding categories verified through real MCP schema invocation -> ASGI HTTP -> SQLite, including preserved example/persona details and complete backup/restore.
- Actual stdio MCP server lists 19 tools (13 legacy + 6 Action tools). Saved one real learning and one follow-up task in the running workspace, retried both without duplication, and read them back.
- Review UI visibly shows the saved learning and actual consulted source links.
- Global configuration parsed and compared: every existing setting preserved, Action registration matches project registration.
- A complete private workspace backup was taken before restarting the backend. Dummy test records stayed in temporary storage.

## Comments

- Final shape uses one categorized finding tool; no individual idea/learning/task tools are published.
- Current Codex sessions can retain their old catalog. Reconnect MCP or restart Codex to load these tools. Future local chats use the global capture guidance; the backend must be running, and failed captures are pending rather than reported as saved.
