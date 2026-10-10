# Application structure verification

Date: 2026-10-09. Decisions: [ADR 0009](adr/0009-feature-oriented-application-layout.md) and [ADR 0010](adr/0010-page-oriented-frontend-and-backend-scripts.md). Guide: [adding pages and features](project-structure.md).

The active source is in `frontend/` and `backend/`. The existing uncommitted runtime migration was preserved. Backend commands and ingestion now live in `backend/scripts/`, their regression tests in `backend/tests/scripts/`, and the whole-app launcher in `tools/`. The frontend has 17 actual page routes with colocated UI, a persistent shared workspace layout/provider, reusable UI and shared contracts. Root startup/check commands, Python packaging, aliases, imports and current documentation target these paths.

## Evidence

- Before restructuring: 119 local tests passed, one opt-in slow transport test skipped, five live integration tests excluded.
- After restructuring: `bun run app:test` passed 122 local tests with the same skip/exclusion scope. Three added checks cover application startup/shutdown ownership and readiness, documented feature routes with unique operation IDs, and repository-root resolution of relative workspace configuration.
- `bun run app:typecheck` passed with the installed TypeScript 7 compiler; aliases use `paths` without its removed `baseUrl` setting.
- `bun run app:test:frontend` passed 10 checks for saved evidence IDs/versions, reflection context, history/page lookup, server redirect responses and local fallback for unknown views.
- `bun run app:build` passed the Next.js 16.4 standalone production build with all 17 page routes and the root bookmark proxy.
- Editable Python package installation with the `dev` extra and no dependency changes passed after updating package discovery.
- Final standalone HTTP smoke on an isolated temporary port: all 17 pages returned 200; root plus two saved evidence/reflection bookmarks returned 307 with the correct context; compiled static JavaScript and favicon returned 200; missing page returned 404. The owned smoke process was stopped afterward. This is HTTP evidence, not rendered browser verification.
- Backend transcription, chunking, comparison and ingestion package-module entry points returned their help successfully. Shared environment loading and repository paths still resolve after moving the scripts.
- Archived source preservation: 88 historical Bun tests passed, two opt-in native transport tests skipped. These checks do not substitute for native backend tests.
- Read-only saved-state and original-file fingerprints match the pre-restructure baseline: all saved records and all six original files are unchanged.
- A clean-install GitHub Actions workflow was added; it has not been executed on GitHub in this session.

## Running application

The existing Next.js 3000 and FastAPI 8000 listeners still run their previous imported/built code. Their identities were confirmed by listener/process inspection; journal, reflection, image and Notion processing was idle. Automatic approval review rejected the local process-control command as blocked by policy. No restart occurred from that command.

The previous frontend's public assets were restored at its original path after moving the source, and its favicon again returned 200. Its ignored build/dependency artifacts remain in `dashboard/` until the older process is retired. New application commands use `frontend/`. Restart approval is pending to activate the new source on the familiar ports.

Automatic approval review also rejected cleanup of the earlier generated `scripts/__pycache__/` folder as blocked by policy. That ignored cache remains; no backend source remains in root `scripts/` and no active imports use it.

Browser appearance, microphone interaction and playback are not verified by this restructuring; the unavailable Interceptor verifier remains a separate limitation. Public hosting, authentication and multi-worker operation are outside this local structure change.
