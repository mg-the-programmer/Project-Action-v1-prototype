# Connected local organizer

## Running and restarting

Run `bun run --cwd frontend app:start` from the repository root and open `http://127.0.0.1:3011/?view=Home`. The command builds the React frontend and starts the Bun server on the local computer. Stop that terminal with Ctrl+C before starting another instance. Restarting preserves sources, reviewed knowledge, project tasks, priorities, connection decisions and Home preferences.

The organizer backend logs appear in the terminal running Bun, independently of the Python/FastAPI terminal used for Insights. When launched in the background, inspect that process's configured output/error log files. The dashboard development server on port 3000 forwards `/api` requests to the organizer on port 3011; changing backend code requires restarting that Bun process. A missing `/api/notion/open` route indicates an older backend or the wrong server, rather than a Notion credential failure.

Console logs contain JSON events for source queueing, transcription/analysis stages, completion/failure, reflection processing and API responses. Successful workspace/Notion/baseline polling is omitted. Events include local record identities, elapsed request time, HTTP status and fixed provider-failure categories where available. They omit journal text, titles, filenames, query strings, provider response messages and credentials. The app does not create persistent content logs. Known provider failures display a safe HTTP status and a fixed hint about model availability, format, credentials or quota; unknown errors retain the generic retry/manual guidance. Originals remain saved after a failure.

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

Passage playback starts at the first quoted word when word timestamps are available. Older transcripts use the start of the matching segment. Without timing, playback uses the whole journal. Transcript changes that would invalidate confirmed evidence are refused; use a follow-up source to revise the thought.

## Connections and personal memory

Connections remain tentative until kept. A reminder can be marked irrelevant with a comment; the original journals and decision history remain available. That feedback is included in later analysis context. Manual connections can be added between saved sources and confirmed thoughts.

Confirmed personal examples and learnings use shared, editable topic identities and can be attached to projects. Direct entries retain event, meaning, lesson and known event date separately. Hide and reuse controls exclude examples from assistance, including their quoted source passages. Achievements appear on the Wall of fame. Happy mornings keeps confirmed moments and original recordings available independently of optional images. Persona and Direction retain statements, chosen links and wording history.

The graph displays proposed and confirmed connections, source references, project membership and curated knowledge relationships. It supports filtering, zoom, pan, node dragging and neighborhood focus. Connection details expose evidence, review decisions, comments and user or AI origin.

Ask and portable context use confirmed eligible memory. Configured semantic retrieval ranks journal/note context across languages; provider failure falls back to word matches with a coverage warning. No suitable personal example produces an explicit no-example result.

## Provider configuration

In **Journals & notes**, **Re-transcribe all journals** queues fresh Scribe v2 transcription for every audio-backed journal, even when it already has text. Notes and text-only journals are excluded. The operation uses ElevenLabs credits and processes journals in order, with per-journal progress and failures. Duplicate triggers during a running batch do not queue another batch; journals already busy with another operation are skipped.

Successful re-transcription retains the earlier text and timestamps as a source version, pins existing knowledge and connections to their evidence version, then runs the existing journal analysis. Failed requests retain the previous text and recording; **Retry** repeats transcription when it is still pending, including after restart.

The FastAPI backend loads the existing root `.env`:

- `OPENAI_API_KEY`, `OPENAI_CHAT_MODEL`, `OPENAI_BASE_URL`: journal analysis through the configured OpenAI-compatible chat provider.
- `ELEVENLABS_API_KEY` (or the existing `ELEVENLAB_API_KEY` name): authenticated transcription through ElevenLabs `/v1/speech-to-text`, always using `scribe_v2`. Word timings are normalized into timestamped segments for playback. Language is detected automatically to preserve multilingual journals.
- Recordings are sent as byte-backed multipart files. A detected M4A container imported with an MP4 filename uses `.m4a` and `audio/mp4` only in the transcription request; its saved original and displayed metadata remain unchanged. Other formats keep their request filename and type.
- Scribe requests can run for up to 10 minutes. A refused connection receives one automatic retry after a short pause, using a fresh connection within the same deadline. HTTP provider errors and timeouts do not receive automatic retries. Failures preserve the recording and show a retry or supplied-transcript option.
- Transcription uses Scribe exclusively; no OpenAI fallback or transcription-model override is used. Without an ElevenLabs key, transcription is shown as unconfigured. OpenAI configuration continues to serve analysis and optional semantic memory independently.
- `SUPABASE_URL`, `SUPABASE_KEY`: optional import of existing knowledge.
- `OPENAI_EMBEDDING_MODEL`: optional semantic memory model; defaults to `text-embedding-3-large` with 1536 dimensions through the configured OpenAI-compatible endpoint.
- `OPENAI_IMAGE_MODEL`: optional runtime recreation model through the configured OpenAI-compatible endpoint. Without it, Happy mornings remains available and image generation shows its setup requirement.
- `NOTION_API_KEY` or `NOTION_TOKEN`: a Notion integration with read access to explicitly selected pages, data sources or databases. Credentials remain separate from Codex connectors.
- `NOTION_DATA_SOURCE_ID` and/or `NOTION_PUBLISHED_DATABASE_ID`: the published-ideas output destination. These identities are excluded from input, including directly selected pages beneath that destination.

Selected Notion reads use REST API version `2025-09-03`. `GET/PATCH /api/notion` reads or updates the durable selection and `syncOnOpen` preference. `POST /api/notion/sync` requests a refresh; `POST /api/notion/open` honors the on-open preference. Busy state, last successful read, failures and import/update/unchanged/excluded counts remain inspectable. Query and nested-block pagination are followed. Unsupported blocks or incomplete results preserve the saved note and produce an actionable failure.

Markdown exports reconcile with live pages through normalized Notion page identity. Changed note text retains previous original files and evidence versions without replacing local annotations or reviewed links. Source creation dates and import/sync dates remain distinct; a source date is not an inferred event date. Note text is edited in Notion, then reimported or synced.

The selected-read API has substituted-transport integration coverage. A configured live read of an owner-selected fixture and rendered selection controls remain separate acceptance checks.

No new credentials are exposed to the browser. Audio and selected journal context are sent to the configured providers when analysis is requested. Processing failures keep the source and provide retry/manual options. Jobs interrupted by a restart are marked for retry rather than silently discarded.

The existing retrieval and analytics endpoints run in the same FastAPI process on port 8000 for **Insights**. Next.js on port 3000 forwards both organizer and Insights requests. A workspace started in explicit local mode can be used without a Supabase connection. See [runtime architecture](runtime-architecture.md).

## Storage and backup

With the Supabase configuration present, the backend opens the live cloud workspace at startup. It uses the newest complete backup only to seed the workspace the first time. Later starts load the live state, including changes made after the last backup. Workspace data is held in memory while in use. Saved records and encrypted original audio, documents, and images are persisted in Supabase.

For a separate legacy local workspace, set `ACTION_WORKSPACE_STORAGE=local`. Its working copy lives in `.local/organizer/`. See ADR 0006 for the original local storage decision.

Settings offers a complete backup containing a logical database snapshot plus original documents, recordings and saved recreation images with integrity digests. The restore control accepts that format only into an empty workspace, validates files and relationships, and preserves an occupied workspace. Metadata export is labeled separately and cannot restore recordings.

Browser backups support up to 300 MB of original files. For larger cloud libraries, use **Settings → Supabase backups**. For a larger local library, stop the application and copy the entire `.local/organizer/` directory, including any SQLite sidecar files, to a private backup location. Restore that directory while the application is stopped and retain a copy of the previous directory.

### Supabase backup and restore

1. In the existing Supabase project, create a **private** Storage bucket named `project-action-backups`. Use a server-side secret API key from that project for this local backend. Keep it out of frontend configuration, Git, and chat.
2. On the source computer, create `.local/action-cloud-backup.env` in the project root. Fill in the following settings. Generate the encryption key once with `bun -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` in a private terminal and save that key in your password manager for Mac restore.

   ```dotenv
   ACTION_BACKUP_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   ACTION_BACKUP_SUPABASE_KEY=YOUR_SERVER_SIDE_SECRET_KEY
   ACTION_BACKUP_ENCRYPTION_KEY=YOUR_64_CHARACTER_HEX_KEY
   ACTION_BACKUP_BUCKET=project-action-backups
   ACTION_BACKUP_AUTOMATIC=true
   ```

3. For a new Supabase project, apply the [live workspace migration](../backend/supabase/migrations/20261226000000_add_action_live_workspace.sql). When migrating an existing local workspace into an empty cloud project, start the source backend with `ACTION_WORKSPACE_STORAGE=local` and use **Settings → Supabase backups → Back up now**. Restart in Supabase mode after the complete snapshot appears. With automatic backups enabled, the backend checks at startup and every 15 minutes while running. It creates a daily snapshot if the workspace changed. A snapshot appears once every encrypted part has uploaded.
4. Follow [Open your Supabase workspace on a Mac](../README.md#open-your-supabase-workspace-on-a-mac). Each subsequent start opens the live workspace automatically. **Settings → Supabase backups → Find cloud backups** is available when you need to inspect recovery snapshots.

Cloud snapshots include the workspace and its original files, including recordings and images. Each uploaded object is at most about 5 MiB, so the cloud format can accommodate a workspace larger than the single-file limit and the browser export limit, subject to available Supabase Storage quota. Snapshots are retained in the bucket. Track available capacity under Storage and keep the encryption key separately. Each restored workspace is a point-in-time copy.

In local mode, you can run backups from Windows Task Scheduler or another operating-system scheduler with `ACTION_BACKUP_AUTOMATIC=external`. Run `python -m backend.tools.cloud_backup` from the project root using the project's virtual environment. In cloud mode the running backend handles backups directly from Supabase when automatic backups are enabled.

## Scope and verification

The active implementation targets the approved 25 grouped slices, tracked as issues 26–50; the earlier tickets are preserved. See [acceptance evidence](organizer-acceptance.md) for current automated results, review findings and pending acceptance. Implementation and automated verification do not close a ticket's rendered or configured-live checks.

The owner authorized Codex browser control on this Windows host because Interceptor is unavailable. Codex browser control also timed out while binding the local app (`Emulation.setFocusEmulationEnabled`), including a retry on 2026-10-09. Desktop/smaller-width layout, actual recording and playback, and rendered graph gestures remain unverified. Configured live Notion reading and image generation also require their own fixture checks.
