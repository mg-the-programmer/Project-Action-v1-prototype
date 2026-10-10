# Project structure and adding features

Project Action has two active applications: Next.js in `frontend/` and FastAPI in `backend/`. Frontend implementations are grouped by page. Backend domain code, ingestion commands and operational scripts live together; Python libraries, MCP, evaluation, database tooling and all backend tests also live under `backend/`. All JavaScript dependencies and tooling live in `frontend/`; Python dependencies live in `backend/.venv/`. Backend datasets and its Python environment are also contained in `backend/`. Application command shortcuts live in `frontend/package.json`.

```text
frontend/
  src/
    proxy.ts                     Redirect earlier root bookmarks before rendering
    app/
      layout.tsx                 Root metadata and global CSS
      error.tsx, not-found.tsx    Application error boundaries
      (workspace)/
        layout.tsx               One persistent workspace shell/provider
        page.tsx                 Root redirect fallback
        home/                    /home: overview and focus
        import/                  /import: earlier journals and notes
        new-journal/             /new-journal: capture and reflection
        review/                  /review: suggested thoughts and owner decisions
        journals/                /journals: original sources and evidence versions
        projects/                /projects: projects, ideas and tasks
        learnings/, examples/    Topic and experience collections
        graph/, buddy/           Connections and reminders
        achievements/            Wall of fame
        happy-mornings/           Happy memories and optional recreations
        direction/, persona/     Confirmed goals and beliefs
        ask/                     Evidence-aware memory answers
        insights/                Supabase-backed Insights
        settings/                Appearance, Notion and complete backups
        <page>/page.tsx           Next.js route entry
        <page>/_components/       UI used by that page
        insights/_lib/           Page-specific request client
    shared/
      workspace/                 Shared state, navigation, actions and dialogs
      components/                Evidence reader and reusable topic collection
      lib/organizer-client.ts     Same-origin request transport
      types/organizer.ts          Browser-safe saved contracts and pure helpers
      styles/                    Workspace-wide CSS
  tests/                         Saved-link and route-context regression tests
  scripts/start-production.ts    Standalone server and asset preparation
  public/                        Public static assets
  next.config.ts                 Server-side backend forwarding and build settings
  package.json                   Frontend and JavaScript tooling dependencies and commands
  bun.lock                       Locked frontend installation
  node_modules/                  Installed frontend dependencies (ignored)
  archive/dashboard/             Previous dashboard and generated builds
  archive/backend-tools/         Previous separate JavaScript tooling installation
  prototypes/thought-organizer/  Earlier visual prototype; outside app builds

backend/
  app/
    main.py                      Uvicorn entry point
    application.py               Application factory and router registration
    core/
      config.py                  Runtime settings and repository-relative paths
      lifespan.py                Workspace startup and shutdown ownership
      errors.py                  Expected input failures
      http.py                    Local-access policy and sanitized request logs
      logging.py                 Uvicorn access-log redaction
    features/
      organizer/
        router.py                Organizer route registration
        routers/                 Journals, knowledge, memory, Notion and workspace
        dependencies.py          Request-scoped access to the shared workspace
        runtime.py               Compose durable behavior with provider adapters
        service.py               Journal intake and processing coordination
        assistance.py            Consent, evidence snapshots and result acceptance
        reviewed_knowledge.py    Atomic owner decisions, history and relationships
        recovery.py              Complete backups, restore and interruption recovery
        store.py                 SQLite transactions
        evidence.py              Passage identities and preserved versions
        backup.py                Compatibility names for complete recovery
        providers.py             Whisper and journal-analysis transport
        memory.py                Retrieval and answer transport using prepared evidence
        notion.py                Selected-note sync and Notion transport
        images.py                Remembered-scene image generation
        knowledge.py             Learning topics and personal-memory fields
        direction.py             Confirmed Direction and Persona rules
      insights/
        router.py                Existing retrieval and journal-insight endpoints
        schemas.py               Typed request models
  scripts/                       Backend CLI modules: ingestion, transcription,
                                 chunking, embedding, tagging, storage,
                                 action extraction, smoke and preservation checks
  tests/                         Application and Organizer regression tests
    scripts/                     Backend pipeline and CLI behavior tests

  shared/                        Python libraries used by backend, MCP and CLI
  mcp_server/                    Stdio MCP server
  eval/                          Retrieval evaluation export
  tests/shared/                  Shared-library, MCP and retrieval tests
  tools/                         Launcher coordinating both applications
  supabase/                      Database configuration and migrations
  datasets/                      Source datasets; older references stay compatible
  .venv/                         Backend Python environment (ignored)
  pyproject.toml                 Python dependencies and test/package settings
  archive/organizer/             Retired Bun implementation and historical tests
  archive/runtime-migration/     Preserved earlier dispatcher and log adapter

docs/                            Cross-project documentation
.local/organizer/                Private saved state and original files; Git-ignored
```

## Frontend page workflow

Add `frontend/src/app/(workspace)/<page>/page.tsx`. Put the page's interactive UI under its `_components/` folder; add `_hooks/`, `_lib/` or local types only when needed. Private folders stay outside Next's routing. Share a module under `src/shared/` when multiple pages use it. Shared browser-safe contracts belong in `src/shared/types/`. Import through `@/…`, which resolves to `frontend/src/`.

Each `page.tsx` composes its own page components. The shared workspace layout mounts the browser-only shell and provider once, so navigation keeps one workspace loader and shared dialogs. Mark interactive modules with `"use client"` and keep server secrets out of client imports. Pages access workspace state/actions through `useWorkspaceContext()`. Put local UI state in the page, such as Home's selected project.

For a sidebar page, register its view/path in `shared/workspace/routes.ts` and its label/icon in `WorkspaceShell.tsx`. Use `go(view, id, thread, version, promptedBy)` for existing workspace actions; it navigates through Next's router and preserves supported context. `src/proxy.ts` redirects root `/?view=…` bookmarks before the browser-only layout renders, retaining their query parameters. Direct page links, reloads and history navigation resolve the active page from the path.

Use the same-origin request transport for Organizer requests and the Insights page's `_lib/insights-client.ts` for existing retrieval paths. Never put server credentials in `NEXT_PUBLIC_*` configuration. `shared/workspace/workspace-client.ts` owns ordered snapshots, polling lifetime, serialized writes and refresh recovery; `use-workspace.ts` binds it to the persistent layout. Use the workspace context's `mutate` for writes and inspect its `saved` result, or use `act` for ordinary success messages. A successful write remains saved if its refresh fails; the shell retries the read. Capture is used by both Import and New journal, and its microphone cleanup remains owned by the persistent workspace.

## Backend feature workflow

For a new independent feature, add `backend/app/features/<feature>/` with a `router.py`, request schemas where needed, and the implementation that owns its behavior. Register its router in `application.py`. For an additional Organizer capability, add a route in the relevant `organizer/routers/` module or register another router in `organizer/router.py`.

Organizer routes use `OrganizerRoute` and `WorkspaceApplication`: every request gets the same local-access checks, safe error response, request limit and private logging policy, while the application lifespan owns one workspace. The route adapter translates HTTP input and calls domain behavior; it should not construct storage or start another backend process. New Organizer routes must use the guarded route class, and their route shape should be added to the safe log formatter if useful.

Put behavior changes with the module that owns the rule; keep saved changes in `Store.update` transactions. Preserve source evidence, review history and original bytes. Add regression tests under `backend/tests/` that call the application interface with a temporary store and substituted external transports. Shared-library, MCP and evaluation tests live in `backend/tests/shared/`.

## Scripts and tools

Run backend scripts as package modules from the repository root, after installing the Python project:

```powershell
python -m backend.scripts.transcribe raw/audio
python -m backend.scripts.chunk raw/audio --strategy pause
python -m backend.scripts.ingest raw/notes --type notes
python -m backend.scripts.compare_chunking backend/datasets/voice_journals --limit 3 --dry-run
python -m backend.scripts.workspace_fingerprint --directory .local/organizer
```

The scripts are importable by the backend, MCP and tests. They resolve repository environment paths independently of the new folder depth. `backend/shared/environment.py` owns shared environment loading so application settings do not import a transcription command. `backend/tools/start-app.ps1` and `backend/tools/start_app.py` coordinate both applications. `frontend/scripts/start-production.ts` belongs to frontend build/start operations.

## Running and checking

From the repository root on Windows:

```powershell
python -m pip install -e "./backend[dev]"
bun install --cwd frontend --frozen-lockfile
bun run --cwd frontend app:dev
```

For the production build and local standalone launcher:

```powershell
bun run --cwd frontend app:start
```

The launcher owns frontend port 3000 and backend port 8000 and refuses occupied ports. The FastAPI entry is `backend.app.main:app`; the frontend production command prepares `.next/standalone` assets and runs its Node server. Existing listeners must finish before starting the reorganized application. Moving source does not restart a currently running build.

Checks:

```powershell
bun run --cwd frontend app:check
```

That runs local Python tests, frontend navigation tests, generated route types/typechecking and a production build. Live integration tests are excluded and remain explicit. GitHub Actions repeats these checks on a clean Linux installation with the frontend lockfile. Historical Bun tests are optional via `bun run --cwd frontend app:test:legacy` and are not evidence for the active backend.

## Configuration and deployment scope

Python dependencies live in `backend/pyproject.toml`; test dependencies are in its `dev` extra. Existing server-side `.env` keys are loaded from the repository root. `ORGANIZER_DIRECTORY` optionally selects the saved workspace; relative paths resolve from the repository root. `ALLOWED_ORIGINS` is a comma-separated list, defaulting to the two local frontend origins. The Organizer's local-host guard remains enforced.

`BACKEND_URL` is a server-side **build-time** frontend setting, defaulting to `http://127.0.0.1:8000`. Rebuild when changing its origin. `/api/` still forwards to Organizer and `/api/legacy/` to the existing root Insights routes. The standalone frontend respects `PORT` and `HOSTNAME`. `/health` reports backend readiness without sending credentials or querying external providers.

This is a production-buildable local application foundation. The current storage and background work still assume one owner and one backend process; use one Uvicorn worker. Public hosting requires explicit authentication, authorization, trusted ingress, backup operations and a durable job/deployment design. Multi-worker or cross-device operation is not established by this folder restructuring.

The source organization follows the documented Next.js [`src/app` conventions](https://nextjs.org/docs/app/getting-started/project-structure) and FastAPI [multiple-router composition](https://fastapi.tiangolo.com/tutorial/bigger-applications/). Their guidance informs the structure; the feature grouping and compatibility choices are project decisions.
