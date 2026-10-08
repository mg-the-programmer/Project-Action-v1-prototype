# Connected local organizer

## Running and restarting

Run `bun run app:start` from the repository root and open `http://127.0.0.1:3011/?view=Home`. The command builds the React frontend and starts the Bun server on the local computer. Stop that terminal with Ctrl+C before starting another instance. Restarting preserves sources, reviewed knowledge, project tasks, priorities, connection decisions and Home preferences.

On the first launch, import your historical library or create a journal. The real workspace starts empty; fictional prototype examples are not inserted automatically. **Bring in existing knowledge** reads the configured Supabase entries without modifying them. This imports text, rather than reconstructing audio that was never stored in those entries.

## Historical knowledge flow

- Upload up to 30 files and 50 MB total per selection. Accepted files: `.txt`, `.md`, `.json`, `.m4a`, `.mp3`, `.mp4`, `.wav`, `.webm`, `.ogg`, `.flac`.
- Include `journal.m4a` alongside `journal.m4a.json` or `journal.json` to keep audio and its supplied transcript together. Transcript JSON accepts a `text` field and optional timestamped `segments`; standalone JSON also accepts `content`.
- Originals are saved before provider analysis. Progress and failure reasons remain visible. Add a transcript from the journal reader or retry after resolving provider configuration.
- Review larger thoughts instead of accepting every sentence as a task. AI titles and explanations are requested in English, while original passages remain in their original language.
- Keep projects and ideas first, then assign concrete tasks to them. Unclear suggestions can be edited into open questions or left unconfirmed.

## Current reflection flow

1. Start or reopen a reflection from **New journal**. Upload one journal, record with the browser microphone, or write your own words. Typed text supplied with audio is its transcript.
2. A saved source is compared with older sources and confirmed knowledge. Buddy reminders show passages from both journals and allow revisiting the recording.
3. Add another recording or written journal as a follow-up. Each source keeps its original identity within the reflection.
4. **Finish reflection & organize** generates reviewable categories and work. During reflection, analysis proposes connections without creating tasks. **Finish with manual review** remains available when the provider fails.
5. Review suggestions and choose a project or idea for each task. Edited titles and descriptions retain earlier versions. Changes appear in Home, collections and the graph from the same store.

When supplied transcript timestamps support a passage, audio starts five seconds before that passage. Otherwise playback uses the whole journal, with no invented offset. Transcript changes that would invalidate confirmed evidence are refused; use a follow-up source to revise the thought.

## Connections and personal memory

Connections remain tentative until kept. A reminder can be marked irrelevant with a comment; the original journals and decision history remain available. That feedback is included in later analysis context. Manual connections can be added between saved sources and confirmed thoughts.

Confirmed personal examples and learnings can be grouped by multiple comma-separated topics and attached to projects. Achievements appear on the Wall of fame. Happy mornings shows confirmed happy moments and original recordings. Persona and direction retain confirmed beliefs and goals with their wording history.

The graph displays confirmed connections, source references and project membership. It supports type filtering, zoom, selecting a neighborhood and opening the source. Its layout is a simple local visualization, not a full Obsidian graph engine.

## Provider configuration

The Bun server loads the existing root `.env`:

- `OPENAI_API_KEY`, `OPENAI_CHAT_MODEL`, `OPENAI_BASE_URL`: journal analysis through the configured OpenAI-compatible chat provider.
- `ELEVENLABS_API_KEY`: authenticated Scribe v2 transcription when available.
- Otherwise `OPENAI_API_KEY`, `OPENAI_BASE_URL`, optional `OPENAI_TRANSCRIPTION_MODEL` (default `whisper-1`): the provider's transcription endpoint. A compatible chat endpoint does not guarantee transcription support.
- `SUPABASE_URL`, `SUPABASE_KEY`: optional import of existing knowledge.
- `NOTION_API_KEY` or `NOTION_TOKEN`: a Notion integration with read access to explicitly selected pages, data sources or databases. Credentials remain separate from Codex connectors.
- `NOTION_DATA_SOURCE_ID` and/or `NOTION_PUBLISHED_DATABASE_ID`: the published-ideas output destination. These identities are excluded from input, including directly selected pages beneath that destination.

Selected Notion reads use REST API version `2025-09-03`. `GET/PATCH /api/notion` reads or updates the durable selection and `syncOnOpen` preference. `POST /api/notion/sync` requests a refresh; `POST /api/notion/open` honors the on-open preference. Busy state, last successful read, failures and import/update/unchanged/excluded counts remain inspectable. Query and nested-block pagination are followed. Unsupported blocks or incomplete results preserve the saved note and produce an actionable failure.

Markdown exports reconcile with live pages through normalized Notion page identity. Changed note text retains previous original files and evidence versions without replacing local annotations or reviewed links. Source creation dates and import/sync dates remain distinct; a source date is not an inferred event date. Note text is edited in Notion, then reimported or synced.

The selected-read API has substituted-transport integration coverage. A configured live read of an owner-selected fixture and rendered selection controls remain separate acceptance checks.

No new credentials are exposed to the browser. Audio and selected journal context are sent to the configured providers when analysis is requested. Processing failures keep the source and provide retry/manual options. Jobs interrupted by a restart are marked for retry rather than silently discarded.

The previous FastAPI search and analytics service can run on port 8000 for **Insights**. It is proxied through the same local app; an offline Insights service does not disable organizing journals.

## Storage and backup

The local application owns `.local/organizer/workspace.sqlite`, `audio/` and `originals/`. This extends the earlier spec's Supabase-only storage assumption for this computer; see ADR 0006. It does not provide cloud or cross-device synchronization.

For a complete backup, stop the application and copy the whole `.local/organizer/` directory. Restore it to the same location while the application is stopped. Workspace JSON export contains the organized state and file references, but not the uploaded files, and has no UI import/restore command.

## Scope and verification

The connected core is implemented: import → review → saved knowledge → current reflection with buddy context → finish → organized project work. This does not close all 25 tickets or satisfy every story in the broader spec.

Still outstanding: selected-page live Notion sync; runtime AI scene images for Happy mornings; the complete TELOS mission/current/ideal-state model; personalized Ask; semantic retrieval across a large multilingual library; and advanced graph editing/layout. Context selection currently ranks lexical overlap and recency, supplies up to eight older sources, and includes up to sixty confirmed knowledge items.

Verification on 2026-10-08:

- Bun API/domain integration tests pass, including failure/retry, original-file retention, batch validation, deduplication, reflection gating, quote validation, task placement, review persistence, relevance comments and timestamped cues.
- Server TypeScript check and production frontend build pass.
- The configured live chat provider returned valid English suggestions with original evidence for an isolated mixed Tamil/English fixture. Fixture data was not imported into the real workspace.
- Live microphone/transcription and desktop/mobile rendered-browser checks remain unverified. The available browser control timed out when binding and opening the local app. HTTP availability and API checks are separate evidence and do not establish visual correctness.
