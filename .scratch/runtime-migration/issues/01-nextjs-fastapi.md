# Consolidate the local application in Next.js and FastAPI

Status: implemented/pending-verification
Type: task

The owner requests Next.js on port 3000 and one native FastAPI backend on port 8000, with architecture guided by improve-codebase-architecture. The organizer must no longer serve the frontend or run on 3011.

## Acceptance

- [x] Next.js builds and typechecks; active scripts no longer launch Vite.
- [x] FastAPI owns every organizer endpoint and the existing Insights endpoints without a Bun subprocess or proxy backend.
- [x] Saved workspace records and every original file survive with identical fingerprints.
- [x] Tests exercise capture, supplied and Whisper transcripts, failure/retry, reflection, review, work, knowledge, direction, memory, Notion, recreation, preferences, backup and restore through the native interface.
- [x] Runtime uses only frontend 3000 and backend 8000; logs identify the native backend.
- [ ] Rendered dashboard navigation and source playback are checked using the approved Codex browser control.

## Comments

2026-10-09: The original 25 grouped issues remain unchanged. This migration has its own acceptance gates; previous Bun tests are historical evidence, not proof of the Python implementation. The architecture skill's candidate-selection stop is unnecessary because the owner already selected Next.js/FastAPI and requested implementation. Three delegates own frontend, core durable behavior, and HTTP/integration adapters.

2026-10-09 implementation evidence: Next.js 16.4 production build and frontend typecheck pass. Native Python tests cover actual SQLite/files and substituted external transports; see `docs/runtime-migration-evidence.md` for final counts. The opt-in real Whisper transport test survived 310 seconds of response silence, and native socket cancellation passed (2 tests, 310.81 seconds). Actual listeners are Next.js 3000 and Python Uvicorn 8000; 3011 has no listener. Every saved record and original file matches the pre-switch fingerprint. All six journals retain ready status, nonempty text and genuine saved segments; all six audio range requests through Next.js match saved original bytes. Invalid same-origin mutation is rejected without changing revision.

An independent review reproduced and resolved optional AI array handling, original MIME forwarding, whole-request provider deadlines, and complete-backup forwarding size. Final review reports no remaining introduced P1/P2 findings. Native Uvicorn access logs redact private search text/source names, with a real socket regression test. Existing live Supabase checks fail DNS resolution and remain separate from migration acceptance. Browser binding still times out on `Emulation.setFocusEmulationEnabled`; rendered navigation/playback is explicitly pending. This status reflects that missing check and does not close the original grouped tickets.
