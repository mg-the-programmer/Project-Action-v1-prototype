# Next.js frontend

From the repository root, install with `bun install --cwd frontend --frozen-lockfile`. Run `bun run --cwd frontend app:frontend` for development or `bun run --cwd frontend app:start` for the complete local production build and application.

`src/app/(workspace)/` groups implementations by page. Each page has a `page.tsx` entry and page-specific `_components/`; Insights also owns its `_lib/` client. The group layout shares one workspace shell and provider. `src/shared/` contains reusable UI, workspace state/actions, browser-safe contracts, styles and transport. `@/` resolves to `src/`.

Pages have ordinary paths such as `/journals`, `/projects` and `/settings`. Existing root `?view=…` bookmarks redirect with their saved source IDs, evidence versions and reflection context.

Run `bun run --cwd frontend app:test:frontend`, `bun run --cwd frontend app:typecheck` and `bun run --cwd frontend app:build` from the root. Typechecking generates current Next route types first. The production launcher prepares public/static assets and runs the standalone Node server. Server-side `BACKEND_URL` is resolved during the build; credentials stay in FastAPI.

Read [the feature guide](../docs/project-structure.md) for adding features and configuration.

This folder owns all JavaScript dependencies, including Supabase CLI tooling. `bun run --cwd frontend db:cli -- <command>` from the root forwards database commands with `backend/` as the Supabase working directory. Earlier separate backend tooling dependencies are preserved in `archive/backend-tools/`.
