# Next.js / native FastAPI migration evidence

Date: 2026-10-09. Decision: [ADR 0008](adr/0008-nextjs-and-single-fastapi-runtime.md). Architecture: [runtime ownership](runtime-architecture.md). Tracker: `.scratch/runtime-migration/issues/01-nextjs-fastapi.md`.

## Implementation

Next.js App Router owns frontend 3000 and same-origin request forwarding. Native FastAPI owns backend 8000, durable organizer behavior and existing Insights endpoints. No Bun subprocess or loopback bridge is part of the backend. Direct startup of the retired Bun implementation refuses to run. Dashboard contracts reside in `shared/organizer.ts`; historical TypeScript tests remain available separately.

The architecture skill's delegated scan informed deepening the journal workspace and concentrating routing. An independent read-only review found and reproduced translation errors in optional AI lists, saved MIME forwarding, complete-backup size, and provider deadlines. All were fixed, with regression tests where behavior varied. The final review reported no remaining introduced P1/P2 findings.

## Verification

- `bun run app:build`: Next.js 16.4 production build passes with the 450 MB forwarding allowance required by base64-encoded 300 MiB backups.
- `bun run app:typecheck`: frontend TypeScript passes.
- `python -m pip install -e . --no-deps`: editable project installation passes after explicitly restricting Python package discovery to the intended packages.
- Native tests use isolated SQLite and original-file stores, actual application interfaces and substituted external transports. They cover validation/rollback, background scheduling, interrupted recovery, Whisper selection/M4A/MIME, safe failures, review identity/history, source versions, task selections, Direction alignment, withheld memory, Notion pagination and destination exclusion, image preservation, preferences, Range206 and complete backup/restore.
- `ORGANIZER_RUN_SLOW_NATIVE_TEST=1` native transport suite: **2 passed in 310.81 seconds**. A genuine socket response silent for 310 seconds succeeded; a stalled native request was cancelled by the same configured 600-second operation deadline using an accelerated clock.
- A real Uvicorn socket request confirms access logs redact private source names and query text while retaining route/status logging.

The final ordinary suite count is recorded below after the last source checks. Live tests marked `integration` are excluded from that suite. A pre-migration run of the five live tests produced 73 local passes, three skips and two failures from the configured Supabase hostname's DNS resolution. No passing live Supabase result is claimed by this migration.

## Actual replacement and preservation

Pre-switch ownership inventory identified Vite on 3000, Bun organizer on 3011, and old Uvicorn on 8000 by exact PID/command. Every source/thread/image job was idle. A read-only baseline captured a digest of the complete saved JSON document and SHA-256/size for every owned original file.

After switching through `bun run app:start`, process inspection identifies Next.js on 3000 and Python Uvicorn on 8000; 3011 has no listener. The backend logs startup and actual forwarded requests in the start console. `GET /api/workspace` through Next.js reports six ready journals and `whisper-1`. All six retain nonempty text and saved segment times. Every audio Range206 response matches the corresponding original's first 64 bytes. Invalid mutation returns 400 and leaves the saved revision unchanged. Favicon and FastAPI docs respond successfully. Full saved-document/file fingerprints match before and after.

## Remaining acceptance

The approved Codex browser control times out opening/binding the local dashboard (`Emulation.setFocusEmulationEnabled`). Rendered navigation, desktop/mobile appearance, microphone interaction and actual playback remain unverified; neither HTML/HTTP success nor the production build substitutes for those checks. Existing configured-live Notion/image and broader grouped-ticket acceptance remain separate.

The source/library preservation and native transport checks are verified. The migration issue retains pending rendered verification instead of closing unchecked acceptance.
