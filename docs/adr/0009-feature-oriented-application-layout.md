# Separate application roots and group code by feature

**Status:** accepted, 2026-10-09

Frontend grouping and CLI ownership are refined by [ADR 0010](0010-page-oriented-frontend-and-backend-scripts.md); the separate application roots and backend feature design remain in effect.

Before pursuing deeper architecture candidates, the owner asks for a proper Next.js frontend and FastAPI backend structure that makes adding features easier.

The active applications move to `frontend/` and `backend/`. Next.js uses `src/app` for route composition, named feature folders for interactive implementations, shared browser-safe contracts, and `@/` imports. FastAPI uses an application factory, central configuration/lifespan, and feature routers. Organizer routes are explicit FastAPI endpoints rather than one string dispatcher; its saved-state implementation and provider adapters retain their behavior. Application tests are colocated under `backend/tests/`.

The runtime decision in ADR 0008 remains: Next.js owns frontend 3000, one native FastAPI process owns backend 8000, and saved state/originals stay under `.local/organizer/`. Existing HTTP URLs and query links remain compatible. Root launch and verification commands target the new directories. The standalone frontend includes an asset-preparation launcher; clean-install CI runs local tests, typechecking and a production build.

The retired TypeScript implementation moves to `archive/organizer/`, earlier migrated routing source remains in `archive/runtime-migration/`, and the visual prototype moves to `prototypes/thought-organizer/`. These are excluded from active application packaging/builds. Shared Python ingestion/retrieval libraries remain at the root because the backend, CLI and MCP entry points all consume them.

Folder organization does not settle the reviewed assistance-evidence, atomic-review, request-ordering or recovery designs. Those remain separate changes. Authentication, multi-worker jobs, public hosting and cross-device storage are also separate deployment decisions; the application retains local single-owner behavior.
