# Project Action

## Application structure

Next.js lives in `frontend/`, grouped page by page under `src/app/(workspace)/`. FastAPI domain code lives in `backend/app/`, backend commands in `backend/scripts/`, and the launcher for both applications in `backend/tools/`. See [project structure and adding features](docs/project-structure.md) for the folder map, development workflow and deployment scope.

The root contains the two applications, shared documentation and saved data. Frontend owns JavaScript dependencies; backend owns Python dependencies. Application commands live in `frontend/package.json`; datasets and the Python environment live in `backend/`. Previous backend code is preserved in `backend/archive/`; previous dashboard builds and visual prototypes are in `frontend/archive/` and `frontend/prototypes/`.

## Connected local application

The dashboard is a Next.js project on **port 3000**. One native FastAPI project on **port 8000** owns journals, Whisper processing, saved knowledge, and Insights. Port 3011 is retired.

From the project folder, install dependencies once and start the application:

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

Data lives in **`.local/organizer/`**, excluded from Git. **Settings → Complete workspace backup** downloads a local backup including original recordings and uploaded documents. For a large library, stop the application and copy the entire directory. **Export metadata only** is an inspection export. For automatic encrypted backups and Mac restores, see [Supabase backup and restore](docs/connected-organizer.md#supabase-backup-and-restore).

See [connected application notes](docs/connected-organizer.md) for configuration, verification and remaining integrations. The older knowledge-base pipeline and Insights setup are documented below.

## Restore a Supabase backup on a Mac

These steps use Python 3.11 or newer and Bun. From Windows, transfer `project-action-supabase-backup.patch` and `.local/action-cloud-backup.env` to the Mac's `~/Downloads/` folder. Transfer the `.env` file privately. It contains the Supabase server key and the encryption key that unlocks the existing backups.

### Apply the patch and install dependencies

Run these commands from the **Project Action repository root** on the Mac. If your checkout already includes the cloud-backup change, start with the dependency commands.

```sh
git apply --check "$HOME/Downloads/project-action-supabase-backup.patch" && \
  git apply "$HOME/Downloads/project-action-supabase-backup.patch"

test -x backend/.venv/bin/python || python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -e ./backend
bun install --cwd frontend --frozen-lockfile
```

### Install the private backup configuration

The commands reuse the Windows keys, set the Mac to restore on demand, and refuse to overwrite an existing Mac backup configuration. If the file already exists, check locally that it uses the same bucket and encryption key and set `ACTION_BACKUP_AUTOMATIC=false` before starting the app.

```sh
(
  set -euC
  mkdir -p .local
  test -r "$HOME/Downloads/action-cloud-backup.env"
  umask 077
  sed 's/^ACTION_BACKUP_AUTOMATIC=.*/ACTION_BACKUP_AUTOMATIC=false/' \
    "$HOME/Downloads/action-cloud-backup.env" > .local/action-cloud-backup.env
  grep -qx 'ACTION_BACKUP_AUTOMATIC=false' .local/action-cloud-backup.env
)
```

### Start the app and restore the latest snapshot

Stop the old Mac backend and frontend if they are running. From the repository root, start the backend in one terminal and leave it running.

```sh
backend/.venv/bin/python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

This uses the current Mac workspace. Restore requires an empty workspace. If you already saved data on the Mac, start the backend with `ORGANIZER_DIRECTORY=.local/organizer-from-supabase` before the command above to use a separate folder. Use the same setting each time you start that restored workspace.

In another terminal at the repository root, run this to restore the newest complete Supabase snapshot.

```sh
backend/.venv/bin/python - <<'PY'
import json
from urllib.error import HTTPError
from urllib.request import Request, urlopen

api = "http://127.0.0.1:8000/api/cloud-backup"
try:
    with urlopen(f"{api}/snapshots", timeout=60) as response:
        backups = json.load(response)
    if not backups:
        raise SystemExit("No complete Supabase backups were found.")
    latest = max(backups, key=lambda backup: backup["createdAt"])
    request = Request(
        f"{api}/restore",
        data=json.dumps({"id": latest["id"]}).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urlopen(request, timeout=900) as response:
        result = json.load(response)
    print(f"Restored {result['sources']} sources and {result['originals']} original files.")
except HTTPError as error:
    raise SystemExit(json.load(error).get("detail", str(error))) from None
PY
```

In the second terminal, start the frontend.

```sh
bun run --cwd frontend app:frontend
```

Open [Project Action](http://127.0.0.1:3000/journals), check a recent journal, and play an original recording. To choose a different snapshot, use **Settings → Supabase backups → Find cloud backups** in an empty workspace. When the Mac becomes your primary installation, set `ACTION_BACKUP_AUTOMATIC=true` in `.local/action-cloud-backup.env` and restart its backend to enable daily backups there while it runs.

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
