# Capture Codex discoveries in Action

Status: resolved

Create one categorized finding MCP tool for learnings, ideas, projects, persona, examples and tasks, plus tools for notes, journals and journal annotations against the dashboard workspace. Save useful chat discoveries as suggestions with provenance, retaining original journal evidence. Configure this as a global Codex preference.

## Verification criteria

- Every new write is visible through the workspace API and survives reopening storage; an entry missing after reopening falsifies this.
- Repeated capture keys reuse records; duplicated records or silently changed content falsify this.
- Suggested tasks may await a parent; confirmed tasks require a confirmed idea/project. Invalid relationships must leave storage unchanged.
- Journal annotations preserve transcript, source version, and original files, and survive complete backup/restore.
- MCP schemas expose the unified finding tool, three source/annotation write tools, and two local read tools without requiring Supabase or model calls.
- Global Codex guidance and server configuration reach future chats; existing configuration stays intact.

## Scope

Research capture is an agent instruction executed through MCP while Action is running. It is not background interception of other chats or retrospective ingestion.

Implementation and verification: [categorized chat capture](issues/01-categorized-chat-capture.md).
