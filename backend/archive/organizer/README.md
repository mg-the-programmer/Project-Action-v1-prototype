# Historical organizer implementation

The active backend is the native Python package at `backend/app/features/organizer/`, mounted by `backend.app.main` on port 8000. The active dashboard is the Next.js project in `frontend/`, on port 3000.

This TypeScript implementation and its tests remain as migration references. Running `backend/archive/organizer/server.ts` directly refuses to start the retired Bun runtime. The optional `bun run --cwd frontend app:test:legacy` checks the historical behavior; it does not verify the native backend. Shared dashboard contracts and pure helpers live in `frontend/src/shared/types/organizer.ts`.
