# Frontend and backend consolidation

Status: resolved

## Goal

“Organize the folders properly too many folders are there for example node_modules are stored outside. Organize into frontend and backend folders”

## Claims

- [x] F1: Application source, tests, CLI tools, dependency manifests and installed JavaScript dependencies belong to frontend or backend. Falsifier: a root source/dependency directory remains outside those applications.
- [x] F2: Existing launch, Python imports, MCP, Supabase and check commands resolve the relocated files. Falsifier: install, local tests, typecheck, build, CLI or HTTP readiness fails.
- [x] F3: All saved records, original recordings and environment configuration are preserved. Falsifier: workspace fingerprint or environment hash changes.

## Constraints and anti-claims

Preserve pre-existing uncommitted changes and historical code. Root documentation, Git/editor configuration, environment credentials and the saved journal workspace remain in place. Do not change credentials, perform remote publication, or run live integration tests.

The owner clarified: “Still datasets, venv is not in the backend. package.json also should be in the frontend right?” This overrides the earlier root environment/dataset/dispatcher exceptions. Move datasets and the environment into backend, merge root commands into the existing frontend manifest, and preserve old dataset links and original bytes.

- [x] F4: No root `datasets`, `.venv` or `package.json` remains. Falsifier: root inventory shows any of these items.
- [x] F5: Dataset bytes and saved references survive the move. Falsifier: dataset hash manifest or migrated dataset audio/source-link journeys fail.
- [x] F6: The relocated environment, frontend command shortcuts and application launch work. Falsifier: installed Python command launchers, application checks or restarted readiness fail.

The owner further clarifies: “Even node_modules belongs to frontend only right”. Consolidate all active JavaScript manifests and installed dependencies in frontend; keep the backend database configuration and Python environment in backend.

- [x] F7: Backend has no `node_modules`, JavaScript package manifest or Bun lockfile. Falsifier: backend inventory finds an active JavaScript dependency project or installed modules.
- [x] F8: Frontend installation, types, build and database tooling work after consolidation. Falsifier: frozen installation, frontend checks or forwarded Supabase CLI fails.

## Test strategy

Compare the pre-move and post-move workspace fingerprints and environment hash; run the existing 122-test Python baseline, frontend tests, typecheck and production build. Probe relocated CLI/MCP entry points and actual local frontend/backend HTTP routes. Review the root inventory and documentation for stale paths.

## Evidence

- F1: Root directory inventory; no root source, archive, tools, `node_modules` or dependency manifest remains except the dependency-free command dispatcher. See ADR 0011 for root workspace/data exceptions.
- F2: 122 Python tests passed, one skipped and five live integration tests deselected; 10 frontend tests passed; frontend types and production build passed. Historical Bun tests: 88 passed and two opt-in tests skipped. Editable installation and a normal wheel build passed, including isolated installed-package imports. Supabase CLI reports 2.117.0 from backend tooling; moved CLI/MCP entry points load. Actual frontend/backend readiness, page HTTP responses, workspace forwarding and all six original audio byte-range responses passed.
- F3: Full workspace fingerprint matches the pre-move baseline: six sources, 18 items, three links, one batch and six originals; environment hash is unchanged.
- F4: Root inventory and explicit absence checks pass; commands are merged into `frontend/package.json`, and the earlier root manifest is archived.
- F5: All 182 dataset files retain identical lengths and SHA-256 hashes. API audio tests cover old relative and absolute paths and reject repository escape; mocked Notion publication covers moved relative, absolute and file-URI links without rewriting saved identities.
- F6: `bun run --cwd frontend app:check` passes 124 backend tests, 10 frontend tests, typechecking and production build. Relocated pip, pytest and Uvicorn launchers and isolated installed-package imports pass. `bun run --cwd frontend app:start` runs the app on 3000/8000; direct/proxied workspace, readiness and all six saved audio byte ranges pass. Full saved-workspace fingerprint and environment hash remain unchanged after restart.
- F7: Recursive backend directory inspection finds no `node_modules`; backend root has no JavaScript manifest or lockfile. Earlier backend tooling is preserved inside `frontend/archive/backend-tools/`.
- F8: Frozen frontend installation, 10 frontend tests, route types/typechecking and production build pass. Supabase CLI retains version 2.117.0 and runs from frontend with `--workdir ../backend`. The running frontend initially locked its standalone output; rebuilding after stopping the owned launcher passed. Application readiness, workspace forwarding, all six saved audio ranges and workspace fingerprint pass after restart.
