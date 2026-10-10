# Page-oriented Next.js and feature-oriented FastAPI structure

Status: claimed
Pending: Local application restart approval
Type: task

## Request
Before exploring the review candidates, arrange the codebase into a proper Next.js frontend and FastAPI backend structure that makes new features easier to add.

Follow-up: place backend scripts with the backend, and organize the frontend page by page.

## Acceptance
- Next.js has real page routes with colocated implementations, one shared layout/provider, shared contracts, and aliases.
- Backend commands and ingestion live in backend/scripts with their tests; the whole-app launcher lives in tools.
- FastAPI has an application factory, central runtime configuration, explicit feature routers, and colocated backend tests.
- Existing HTTP APIs and saved links remain compatible; saved workspace identities/original files remain unchanged.
- Root launch/check commands, packaging, CI, and an adding-features guide reflect the new paths.
- Existing non-integration tests and frontend typecheck/build pass; saved workspace fingerprint matches the captured baseline.

## Constraints
Preserve existing uncommitted runtime migration and all working source. No cloud migration, public deployment, environment-secret edits, or data re-ingestion. Local activation is limited to confirmed idle application processes and awaits restart approval after automatic process-control rejection. Legacy implementation and visual prototype stay accessible outside active application source. Public deployment readiness is a separate decision from maintainable production application structure.

## Baseline
119 passed, 1 skipped, 5 integration tests deselected. Saved workspace fingerprint captured read-only in the OS temporary directory before restructuring.

## Answer

Source layout, explicit feature routes, shared configuration/lifecycle, standalone frontend launcher, packaging, clean-install CI and feature documentation are implemented. Native checks: 122 passed, one skipped, five integration tests excluded; frontend typecheck/build pass; isolated standalone HTTP smoke passes; saved state and six original files match baseline. Historical tests: 88 passed, two skipped.

Follow-up completed: backend commands and ingestion moved to backend/scripts, associated tests moved to backend/tests/scripts, and cross-app launchers moved to tools. Frontend implementations are grouped under 17 page routes with a persistent shared layout and colocated page UI; root bookmarks redirect before layout rendering. Ten frontend navigation/redirect tests pass. Final isolated HTTP smoke covers all 17 pages, three context-preserving redirects, assets and 404; saved state/file parity still passes.

Local restart was blocked by automatic approval review; no listener was stopped. Earlier public assets were restored so the old running build remains usable. Activation awaits the requested approval. See `docs/application-structure-verification.md`.

Cleanup of the ignored root scripts/__pycache__ folder was separately blocked by automatic approval review, so that cache was retained. All backend script source has moved and active imports/documented commands use the new package path.
