# Local application architecture

```mermaid
flowchart TD
    Browser[Dashboard in browser] --> Next[Next.js dashboard :3000]
    Next -->|/api/*| FastAPI[FastAPI :8000]
    Next -->|/api/legacy/* to root paths| FastAPI
    FastAPI --> Organizer[Durable Organizer module]
    Organizer --> Store[SQLite singleton and original-file library]
    Organizer --> Providers[Scribe and analysis adapters]
    Organizer --> Integrations[Memory, Notion and image adapters]
    FastAPI --> Insights[Existing retrieval and Insights module]
    Insights --> Supabase[Configured Supabase store]
```

| Location | Responsibility |
| --- | --- |
| `frontend/src/app/` | Next.js entry, metadata, client subtree |
| `frontend/src/app/(workspace)/` | Page routes, colocated UI and page-specific callers |
| `frontend/next.config.ts` | The single request-forwarding seam to 8000 |
| `frontend/src/shared/types/organizer.ts` | Dashboard contracts and pure display helpers |
| `backend/app/main.py` | FastAPI entry and existing Insights interface |
| `backend/app/features/organizer/` | Native durable workspace, processing, validation and transport adapters |
| `.local/organizer/` | Saved SQLite workspace, original audio/documents and images |
| `backend/archive/organizer/` | Retired TypeScript migration reference and historical tests |

The Organizer module has depth because journal ingestion, versioned evidence, reflection, review and confirmed work sit behind the same interface used by callers and native tests. Validation has locality in that implementation; callers do not coordinate storage and processing themselves. Injectable external transport adapters provide leverage for tests without replacing the real SQLite or filesystem implementation.

There is one backend process. Next.js does not launch a Bun organizer or own workspace storage. FastAPI does not serve the dashboard. Existing environment keys remain server-side and are loaded by the Python entry. Scribe uses the ElevenLabs key for transcription; analysis uses the existing OpenAI-compatible configuration independently.

Run the entire application with `bun run --cwd frontend app:start` after installing dependencies. That Windows launcher builds Next.js, launches frontend 3000, and runs FastAPI 8000 in the console. `bun run --cwd frontend app:dev` uses the Next.js development server. For two terminals, use `bun run --cwd frontend app:backend` and `bun run --cwd frontend app:frontend`. Stop older listeners first; the launcher refuses to take over occupied ports.

Run native isolated tests with `bun run --cwd frontend app:test`, frontend typechecking with `bun run --cwd frontend app:typecheck`, and a production build with `bun run --cwd frontend app:build`. Live Supabase tests remain explicitly marked `integration` and are separate from the substituted-transport test suite.

The source layout is recorded in [ADR 0009](adr/0009-feature-oriented-application-layout.md); see [the feature guide](project-structure.md). The migration decision is [ADR 0008](adr/0008-nextjs-and-single-fastapi-runtime.md). Evidence and incomplete acceptance are tracked in `.scratch/runtime-migration/issues/01-nextjs-fastapi.md`.

Application diagnostics use JSON events in the backend console and `[Project Action]` events in the browser console. Match `requestId` across `api.started/completed/failed`, `request.started/completed/failed`, provider requests, and queued source/thread work. HTTP responses return `X-Request-ID`; a validated caller ID is reused, otherwise the backend generates one.

Provider diagnostics include the operation, model when applicable, duration, HTTP status and safe failure category. Memory embedding requests also report input count, total tokens and largest input. `memory.fallback` identifies why semantic retrieval used word matches; the browser reports saved coverage degradation once when its affected count changes. Journal bodies, filenames, queries, credentials and raw exception/provider messages are excluded. Internal route failures record exception type and code locations.

Successful workspace, Notion-state and baseline polling are quiet; polling failures remain visible. Generic HTTPX INFO messages are suppressed because application events provide the request context. The current backend launcher has no automatic reload, so restart it after code changes. Existing saved fallback warnings require retrying the affected analysis. Memory ranking uses token-bounded passages from the entire eligible text, with bounded combined batches and the strongest passage match per candidate.
