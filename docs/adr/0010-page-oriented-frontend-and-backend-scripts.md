# Group frontend code by page and place backend commands with FastAPI

**Status:** accepted, 2026-10-09

The owner clarifies that root scripts are backend code and requests frontend organization page by page.

Backend Python commands, including ingestion, move to `backend/scripts/`, with corresponding regression tests in `backend/tests/scripts/`. Commands run as `python -m backend.scripts.<command>`. Packaging, imports, MCP/evaluation consumers and current documentation use those paths. Shared environment loading lives in `shared/environment.py` and stays usable without importing a CLI. The launcher that owns both applications belongs in root `tools/`; the frontend standalone launcher remains in `frontend/scripts/`.

The frontend uses `src/app/(workspace)/<page>/page.tsx` with colocated `_components/` and page-specific helpers such as Insights `_lib/`. Existing page render bodies are extracted from the monolithic workspace component. Home owns its local project selection. Shared cards, evidence readers, dialogs, request transport and workspace state belong under `src/shared/`; topic collection behavior reused by Learnings and Examples stays shared.

A persistent workspace group layout owns the browser-only shell, shared provider, loading and microphone cleanup. Navigation uses Next's router with distinct paths such as `/journals`, `/review` and `/projects`. A root-only Next proxy redirects earlier query links before rendering that browser-only layout, retaining source IDs, evidence versions and reflection prompts. Reload/history lookup resolves the page from the path. Compatibility tests cover this context, server redirect responses and local fallback for unknown legacy view values.

This refines ADR 0009's frontend feature grouping and script locations. Saved-state ownership, review rules, local deployment scope and the runtime decision in ADR 0008 remain unchanged.
