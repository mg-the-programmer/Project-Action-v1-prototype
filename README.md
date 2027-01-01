# Project Action

## Application structure

Next.js lives in `frontend/`, grouped page by page under `src/app/(workspace)/`. FastAPI domain code lives in `backend/app/`, backend commands in `backend/scripts/`, and the launcher for both applications in `backend/tools/`. See [project structure and adding features](docs/project-structure.md) for the folder map, development workflow and deployment scope.

The root contains the two applications and shared documentation. Frontend owns JavaScript dependencies and backend owns Python dependencies. Application commands live in `frontend/package.json`. Datasets and the Python environment live in `backend/`. Previous backend code is in `backend/archive/`, and earlier dashboard builds and prototypes are under `frontend/`.

## Connected local application

The dashboard is a Next.js project on **port 3000**. FastAPI on **port 8000** handles journals, transcription, saved knowledge, and Insights.

For normal startup, configure the [Supabase workspace](docs/connected-organizer.md#supabase-backup-and-restore) first. From the project folder on Windows, install dependencies and start the application.

```powershell
python -m pip install -e "./backend[dev]"
bun install --cwd frontend --frozen-lockfile
bun run --cwd frontend app:start
```

Open **http://127.0.0.1:3000/home**. Earlier root `?view=…` bookmarks redirect to the matching page with their saved context. Keep the start terminal running. The start command builds Next.js, launches it on 3000, and runs FastAPI on 8000 with backend request and processing logs in that terminal. Next.js logs are written to the printed `.local/next-*.log` paths. Stop earlier listeners on these ports before starting. Use `bun run --cwd frontend app:dev` for frontend development.

To run each project in its own terminal instead:

```powershell
# Backend terminal, from the repository root
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000

# Frontend terminal, from the repository root
bun run --cwd frontend app:frontend
```

FastAPI's endpoint documentation is at **http://127.0.0.1:8000/docs**. Next.js forwards `/api/` requests to this backend; it does not own workspace processing or storage. See [runtime architecture](docs/runtime-architecture.md).

The connected flow is:

1. **Import old journals & notes:** upload audio, transcript JSON, text or Notion Markdown exports. Review processing progress and retry failures. Matching audio/transcript pairs become one source; repeat uploads reuse the original.
2. **Review inbox:** edit English suggestions and decide what to keep. Projects, ideas, learnings, open questions, examples and other knowledge enter the shared workspace only after review.
3. **New journal:** upload, record or write a current journal. Your buddy proposes connections to older passages. Add follow-up journals in the same reflection, then explicitly finish it before organizing work.
4. **Projects & ideas:** approve tasks under a project or idea, choose Now / Next / Later, and complete tasks. Home shows the same saved work.
5. **Journals & notes / Connections:** read the originals, play saved audio, inspect references and confirm or draw relationships. Irrelevant reminders retain your explanation and can be restored.

Analysis uses the existing `.env` chat configuration. Keys stay on the server. Recordings remain saved if automatic transcription fails; a transcript can be added manually. The application also supports manual organization when analysis is unavailable.

With Supabase configured, the backend opens and saves your workspace in the cloud. Local-mode workspaces live in **`.local/organizer/`**, excluded from Git. **Settings → Complete workspace backup** can download a backup with original recordings and uploaded documents. **Export metadata only** is an inspection export. See [Supabase backup and restore](docs/connected-organizer.md#supabase-backup-and-restore).

See [connected application notes](docs/connected-organizer.md) for configuration, verification and remaining integrations. The older knowledge-base pipeline and Insights setup are documented below.

## Open your Supabase workspace on a Mac

Use Python 3.11 or newer and Bun. Update the Mac checkout to the cloud-enabled code and privately copy `.local/action-cloud-backup.env` from the existing installation to the same path on the Mac. The file contains the Supabase server key and the encryption key needed to open the shared workspace. Keep it out of Git.

Run this once from the repository root to install dependencies and restrict access to the configuration file.

```sh
test -x backend/.venv/bin/python || python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -e ./backend
bun install --cwd frontend --frozen-lockfile
chmod 600 .local/action-cloud-backup.env
```

Stop the previous backend if it is running, then start the updated backend from the repository root.

```sh
backend/.venv/bin/python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

The first backend to connect to an uninitialized cloud workspace imports the latest complete Supabase snapshot. Later starts open the live workspace automatically, including edits made since the last backup. The backend writes changes directly to Supabase and keeps workspace data in memory while running. Startup reports an error if it cannot open the cloud workspace.

Start the frontend in a second terminal with `bun run --cwd frontend app:frontend`. Open [Journals & notes](http://127.0.0.1:3000/journals), check a recent entry, and play an original recording.

### Import directly from Mac Voice Memos

Run `./macos/install.sh` from the repository root to build and install the **Project Action** Share extension in your Applications folder. The installer uses the Mac's Swift toolchain. Keep the Project Action backend running on port 8000.

In Voice Memos, select a recording and choose **Share → Project Action → Import recording**. Project Action saves it as an imported journal and sends its suggestions to the Review inbox after processing. If the option is hidden, open the installed **Project Action** app once, then check **Share → Edit Extensions…** in Voice Memos.

### Check which workspace the backend is using

The app header shows **Saved in Supabase** when the running backend is connected to the live cloud workspace. You can also query the backend from a Mac terminal.

```sh
curl -fsS http://127.0.0.1:8000/api/workspace |
  python3 -c 'import json, sys; w = json.load(sys.stdin); print(w["configuration"]["storage"]); print(len(w["sources"]), "sources,", len(w["items"]), "organized items")'
```

- `supabase` means the backend reads and saves the workspace in Supabase.
- `this-computer` means the backend uses a local SQLite workspace. Restart a backend that was already running before the cloud update and check the value again.

In the Supabase dashboard, the encrypted live workspace is in `public.action_live_workspace`. Its encrypted originals are under `live-originals/` in the configured private Storage bucket. The old `.local/organizer/` folder can still exist after migration. The app header and API report the storage used by the process that is running now.

Supabase is the default. Set `ACTION_WORKSPACE_STORAGE=local` to open a separate legacy local workspace. To provision a different Supabase project, apply the [live workspace migration](backend/supabase/migrations/20261226000000_add_action_live_workspace.sql) and provide a complete initial backup in the configured private bucket. Set `ACTION_BACKUP_AUTOMATIC=true` to enable periodic recovery snapshots alongside live saves.

## Local setup

1. Create and activate a Python 3.11+ virtual environment, then install the project:

   ```powershell
   python -m venv backend/.venv
   .\backend\.venv\Scripts\Activate.ps1
   python -m pip install -e "./backend[dev]"
   ```

2. Copy `.env.example` to `.env`. Set `SUPABASE_URL` and `SUPABASE_KEY` to the cloud project URL and anon key. `OPENAI_CHAT_MODEL`, `OPENAI_EMBEDDING_MODEL`, and `OPENAI_BASE_URL` configure the OpenAI-compatible clients used by the later pipeline steps; `OPENAI_API_KEY` and `HCAPTCHA_TOKEN` provide their credentials.
3. Install the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) as a project dependency, then authenticate, link the cloud project, and push the migration:

   ```powershell
   bun install --cwd frontend --frozen-lockfile
   bun run --cwd frontend db:cli -- login
   bun run --cwd frontend db:cli -- link --project-ref your-project-ref
   bun run --cwd frontend db:cli -- db push
   ```

4. Prove the cloud data layer:

   ```powershell
   python -m backend.scripts.smoke_test
   ```

The smoke test reads `.env` automatically and inserts then retrieves a temporary entry through the cloud Supabase API.

## Audio transcription

Transcribe one supported audio file or all supported files in a folder with ElevenLabs Scribe v2:

```powershell
python -m backend.scripts.transcribe raw/audio
```

The command writes a `<name>.json` transcript beside each audio file, with text, timestamped segments, and timestamped words. Existing JSON transcripts are skipped.

## Chunking

Create embedding-ready chunks from transcript JSON files or Notion Markdown exports:

```powershell
python -m backend.scripts.chunk raw/audio --strategy pause
python -m backend.scripts.chunk raw/audio --strategy semantic
python -m backend.scripts.chunk raw/notes
```

Audio outputs are written beside each transcript as `<name>.pause.chunks.json` or `<name>.semantic.chunks.json`, so both strategies can be compared on the same source. Markdown outputs use `<name>.chunks.json`. The semantic strategy requires `OPENAI_API_KEY` and uses the configured `OPENAI_EMBEDDING_MODEL` (defaulting to `text-embedding-3-large`).

Compare the boundaries from three to five existing voice-memo transcripts before choosing a default:

```powershell
python -m backend.scripts.compare_chunking backend/datasets/voice_journals --limit 3 --dry-run
python -m backend.scripts.compare_chunking raw/audio --limit 3 --transcribe
```

The report aligns each chunk start as `chunk number: first 100 characters` and labels starts belonging to only one strategy as split/merge disagreements. Omit `--dry-run` to embed, tag, and upsert both strategies; each stays independently queryable by `chunk_strategy`. Use `--store-only` to verify strategy storage without remote enrichment.

## Full ingestion

Run the complete pipeline for a folder of audio files or exported Notion Markdown:

```powershell
python -m backend.scripts.ingest raw/audio --type audio
python -m backend.scripts.ingest raw/notes --type notes
```

Each run logs files processed, chunks created, and entries upserted. Entries are
upserted by source file, chunk index, and chunking strategy, so rerunning a
folder does not create duplicate rows.

## Schema

The `entries` table stores one knowledge-base chunk, its optional 1536-dimensional embedding, generated full-text search vector, source metadata, and labels. The vector index uses cosine distance; full-text search and tags use GIN indexes. `trigger_words` stores exact-match boost terms, while `retrieval_logs` records search results and optional 1–5 ratings.

## Claude Desktop MCP server

The stdio server exposes `search_entries`, `get_entry_context`, `list_by_tag`,
`list_by_date_range`, `ingest_entry`, `log_feedback`, `rate_retrieval`,
`get_persona_prompt`, and `export_memory_snapshot` to Claude Desktop.
`get_persona_prompt` returns pasteable `system_prompt` and `user_context`
formats regenerated from the latest 100 entries; `export_memory_snapshot`
returns a focused (`query`, `topic`, and optional two-item `date_range`) or
full-KB Markdown briefing. `search_entries` returns both the results and a
`log_id` that can be passed to `rate_retrieval`. It loads the project `.env`
itself, then runs as:

```powershell
.\backend\.venv\Scripts\python.exe backend\mcp_server\server.py
```

The Claude Desktop configuration entry uses that same interpreter and script
path. Restart Claude Desktop after changing its MCP configuration, then confirm
the `personal-kb` server has a green connected status before using its tools.

## Notion curated ideas

`push_to_notion` publishes one entry by `entry_id`, all unsynced entries with a
given `tag`, or the last seven days of unsynced `youtube-idea` and
`instagram-idea` entries. It publishes through a Notion MCP Streamable HTTP
server, not the Notion REST API. Set `NOTION_MCP_URL` to that server and
`NOTION_DATA_SOURCE_ID` to the curated database's data-source ID. The database
must provide `Title`, `Topic`, `Mood`, `Tags`, `Date`, and `Source` properties.
After Notion returns a page ID, it is stored in `entries.notion_page_id`, so a
subsequent sequential push skips the entry.

## Retrieval evaluation export

Export all rated retrieval logs with `python -m backend.eval.export_pairs`. This writes
`backend/eval/pairs.json` using `{query, expected_entry_ids, actual_results, rating,
comment}` objects. Ratings do not identify a single expected entry, so the
export deliberately leaves `expected_entry_ids` empty rather than inventing
ground truth. After configuring `LANGSMITH_API_KEY` and `LANGSMITH_PROJECT`,
use `python -m backend.eval.export_pairs --push` to upload those pairs to the configured
project-named dataset (or pass `--dataset` to override that dataset name).

## Existing search and Insights service

Insights runs inside the same FastAPI process as the organizer. For separate development terminals:

```powershell
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
bun run --cwd frontend app:frontend
```

The dashboard's **Insights** view uses `/api/legacy/` paths that Next.js forwards to the existing FastAPI root endpoints. Organizer paths use `/api/`. Both reach port 8000. Supabase-backed Insights can report a connection failure independently of the local journal workspace.

### Journal inventory and action review

The dashboard's **Voice journal inventory** groups ingested `voice_memo`
chunks by source file and exposes the canonical pause-chunk context. The
**Action suggestions for review** queue is local to Supabase: approval or
dismissal only changes that queue and never creates a Notion or other external
task.

Extraction is intentionally explicit. After applying migrations, run this
command (or use the dashboard's **Extract suggestions** button):

```powershell
python -m backend.scripts.extract_actions
```

It uses the configured OpenAI-compatible chat provider. Each action must retain
verbatim evidence from a cited source chunk; unchanged journals are skipped on
later runs. `--dry-run` calls the extractor without writing suggestions or
extraction markers.
