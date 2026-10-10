# FastAPI backend

From the repository root, install with `python -m pip install -e "./backend[dev]"` and run `bun run --cwd frontend app:backend`. The entry point is `backend.app.main:app`; Swagger documentation is available at `http://127.0.0.1:8000/docs`.

`app/application.py` composes the application. `app/core/` owns settings, lifecycle and private request logging. `app/features/` contains Organizer and Insights; `tests/` exercises the application with temporary storage and substituted transports.

`scripts/` owns backend ingestion and operational commands. Run them from the repository root as modules, for example `python -m backend.scripts.ingest raw/notes --type notes` or `python -m backend.scripts.transcribe --help`. Their regression tests live in `tests/scripts/`. `tools/` contains the launcher for both applications; frontend build tooling stays in `frontend/scripts/`.

`shared/` contains Python libraries used by the API, CLI, MCP server and retrieval evaluation. Import these through `backend.shared`. `mcp_server/` owns the stdio server and `eval/` owns evaluation export. Their tests live in `tests/shared/`. Retired backend implementations are preserved in `archive/`.

Python dependencies are declared in `pyproject.toml`. The Python environment lives in `.venv/` inside this backend folder. Source datasets live in `datasets/`; saved references using the old root dataset path still resolve to the moved files. `supabase/` contains the database configuration and migrations. Install all JavaScript tooling from the root with `bun install --cwd frontend --frozen-lockfile`; `bun run --cwd frontend db:cli -- --help` uses the frontend's Supabase CLI with `backend/` as its project directory. Backend has no active JavaScript manifest or `node_modules/`.

Run `bun run --cwd frontend app:test` from the root. Read [the feature guide](../docs/project-structure.md) before adding a feature. Saved data remains at root `.local/organizer/`; the application uses one backend process and one owner.
