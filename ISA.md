---
principal_stated_goal: "Make this into a proper flow. Like an end to end application"
phase: climbing
progress: 0/25
---

## Problem

The 3011 preview is split into independent memory-only demonstrations. It does not retain files or carry approved organization into its Home.

## Vision

A calm sidebar application carries a thought from capture to contextual reflection, review and chosen work. The original journal is available beside every interpretation. A finished review immediately changes the Home and linked reading pages.

## Constraints

Local desktop scope. Keep existing retrieval and analytics accessible. Never invent source quotes, personal achievements or timestamps. AI transport is configurable and manual review remains usable without it. External publishing and destructive data changes require separate authorization.

## Goal

Deliver a running, durable local application for historical import, ongoing reflection with linked follow-ups, evidence-backed review, organized collections and project tasks, using the existing minimal visual direction.

## Claims

- [ ] C1: One sidebar and navigable flow covers Home, historical import, new reflection, review, collections, journal reader and Graph. Falsifier: rendered route cannot be opened or loses selected state.
- [x] C2: Multi-file import deduplicates sources, preserves uploaded audio and transcript, reports processing failures and supports retry. Falsifier: API integration test loses originals after failure/restart or duplicates identical import.
- [x] C3: Ongoing journals retrieve inspectable older sources, allow follow-up journals, and require Finish reflection before organization suggestions. Falsifier: API test confirms work before finishing or cites unavailable evidence.
- [x] C4: Review creates confirmed records or tasks under chosen projects/ideas, maintains dismissals and supports irrelevant links with comments. Falsifier: API test regenerates dismissed suggestions or accepts an invalid task parent.
- [x] C5: Home, project work, collections and graph use the same durable state; edited priority and completed tasks survive reload. Falsifier: state round-trip test changes records or links.
- [x] C6: Configured AI analysis validates source evidence and uses English organization; unavailable services retain a useful manual flow. Falsifier: mocked transport inserts unsupported quotes or a failure removes the source.
- [ ] C7: Build, focused application tests and desktop/mobile browser verification pass, and the application has a single start command. Falsifier: failed build/test or unrenderable page.

## Anti-claims

- AI suggestions must never become confirmed work without a review decision.
- Fictional fixtures must not be imported into the real workspace by default.
- Secrets and raw provider errors must not be returned to the browser.

## Test Strategy

API-level Bun tests use a temporary isolated store and stub provider transports. Exercise upload, failure/retry, deduplication, finish, review, parent validation, irrelevant-link history and storage reopen. Typecheck/build the React dashboard. Browser-check capture, review and project work at desktop and mobile widths.

## Decisions

- 2026-10-08: New organizer state uses a local durable store for this desktop application. Existing Supabase knowledge and analytics remain available as integration inputs. This extends the earlier Supabase-only assumption; no cloud schema or production deployment is changed.
- 2026-10-08: No agents delegated; implementation and verification are performed in this session.

## Verification

2026-10-08:

- Nine Bun API/domain tests pass with 47 assertions, using isolated temporary fixtures. They cover original retention, retries, deduplication, batch validation, reflection finish gating, evidence validation, confirmed transcript protection, task placement and persistence, relevance history and feedback forwarding, and real-segment audio cue offsets.
- Server TypeScript check and frontend production build pass.
- A live check against the configured chat provider returned two valid English suggestions with supported original quotes for a mixed Tamil/English fixture. No fixture was stored in the real workspace.
- The production application is running as a hidden local process on port 3011. Home, both built assets and the workspace endpoint respond successfully over HTTP. The development proxy accepts its local page origin and rejects foreign origins.
- C1 and the browser portion of C7 remain unverified: the available browser control timed out binding and opening the local application. Desktop/mobile render, real microphone permission and live transcription are not claimed as passing.
- The app's core durable flow is implemented. Live Notion synchronization, generated morning images, complete TELOS fields, personalized Ask, semantic context ranking at scale and advanced graph layout remain outside this implementation. Existing 25 spec tickets are not marked complete.

## Current implementation scope — 2026-10-09

Implement the approved 25-slice grouped plan against the full 134-story spec. Active tracker identities are 26–50; see .scratch/dashboard-thought-organizer/map.md. Earlier claims above record the previous implementation only and are not evidence that the expanded spec is complete. Every active issue retains its own acceptance checklist and falsifiers through API journeys, rendered interactions and live capability checks.

The run uses implementer worktrees and integration review as requested by implement-spec. The inherited API seam is approved in spec Testing Decisions. Originals and pending work were captured in baseline ce96e2b. No remote push/publication is required by this local tracker.

### Current evidence and acceptance

The earlier 2026-10-08 claims above are historical. Current implementation and acceptance are tracked separately in [the active issue map](.scratch/dashboard-thought-organizer/map.md) and [acceptance evidence](docs/organizer-acceptance.md). Checked active-ticket requirements record verified behavior; an issue remains claimed while its required rendered/live journeys are incomplete. The `progress` field counts fully accepted grouped tickets, not merged code.

At integration `afc7665`, implementation for all 25 grouped slices is merged. The main workspace passes 79 Bun tests with 530 assertions and server/frontend typechecks plus production build. The existing Python regression result is 73 passing tests with 3 skips. Separate Standards and Spec reviews and their supplemental checks are clear after one implementer's test-first fixes. No active ticket is fully accepted until its required rendered/live journeys pass.

The owner explicitly approved API/browser boundaries with substituted external services and Codex browser control in place of unavailable Interceptor. Codex browser binding still timed out on `Emulation.setFocusEmulationEnabled` on 2026-10-09. Required rendered layout/navigation, microphone/audio and graph checks therefore remain pending. Runtime Notion and image credentials are unconfigured; chat and transcription configuration alone does not establish those live capabilities.

Configured live chat, synthetic English transcription with real timestamp output, and a narrow English-query/Tamil-memory semantic fixture passed without importing fixtures into the workspace. Owner-provided mixed-language audio/corpus and live Notion/image acceptance remain pending. Automatic approval review blocked the command to restart the existing local app; the verified old listener was preserved while explicit restart approval was requested.

### Runtime incident — 2026-10-09

The owner reported Notion 404s and missing backend logs on port 3000. Verified forwarding to the stale Bun listener on 3011 (PID 43504, started 2026-10-08) explains the missing route. Six original recordings remain preserved after transcription HTTP 400. A real saved M4A container sent with its existing MP4 request reproduced the provider's format rejection; the same bytes sent as a byte-backed M4A file returned HTTP 200 and 14 timestamped segments without changing the workspace.

At `03c6635`, the integration branch includes outbound-only M4A normalization, safe backend request/source/reflection diagnostics, typed provider HTTP hints and an explicit favicon. Main-workspace checks pass 82 tests / 567 assertions, server typechecking and production build. Originals, filenames and MIME metadata remain intact. Restart/retry approval is pending following the earlier automatic-review rejection; rendered acceptance remains pending because browser control still times out. No overall ticket acceptance is claimed from this incident fix.

### Whisper recovery follow-up — 2026-10-09

The owner revised the transcription requirement: "But still the transcription is not working. Use the whisper model for the transcription instead of elevenlabs. use the same openai api key for that".

- [x] W1: Organizer recordings use `whisper-1` and the existing `OPENAI_API_KEY`, even when an ElevenLabs key or old model override is present. Falsifier: authenticated API transport journey selects another model/provider, or the deployed workspace reports another model. Evidence: `60db5ec` API journeys and actual port-3000 workspace configuration.
- [x] W2: Every one of the six previously failed original recordings has a saved nonempty transcript and genuine segment times through the application processing flow. Falsifier: any original source remains failed/empty, or timestamped results exist only in a separate direct probe. Evidence: actual API and read-only database verification at 11:55:52 UTC; all six ready with saved segments.
- [x] W3: Recovery preserves all six original audio hashes and source identities. Falsifier: comparison with the pre-restart baseline changes a hash, byte count or identity. Evidence: final comparison of every source ID, stored filename, byte count and SHA-256 hash passed after all six completed.

Fixes `4d0fdab` and `5f8b004` retain a ten-minute request deadline, give safe timeout/connection hints and permit one connection-refusal recovery. Main automated verification passes 88 tests / 612 assertions and typechecking; separate Standards and Spec reviews are clear. Five actual recordings are ready with saved transcripts and segments. The remaining request still failed after 300.6 seconds, revealing Bun's native idle limit independently of the application deadline. Its direct authenticated Whisper probe succeeded but does not close W2. The narrow native-timeout correction is in progress. Browser recording/playback and overall ticket acceptance remain pending.

Final follow-up: `fd7c98c` disables only Whisper's native idle timer while retaining the shared ten-minute cancellation deadline. Both opt-in native transport tests pass (10 assertions), including a real 310-second silent response and safe cancellation. Main checks pass 88 tests / 612 assertions, typechecking and production build; both review axes are clear. Actual processing completed all six sources, with segment counts 1133, 556, 139, 946, 5 and 7. The last source completed at 11:55:46 UTC. Read-only database inspection confirms durable results; every original hash and identity is unchanged. PID 22632 served that code, with safe logs in `.local/whisper-backend-20261009-idle.stdout.log`, until the runtime migration below replaced it. The narrow transcription recovery is verified; browser recording/playback and overall grouped-ticket acceptance remain open. The clean merged implementer worktree was removed; one disposable fictional test folder remains after automatic cleanup review returned `rejected: blocked by policy`.

## Runtime migration — 2026-10-09

The owner requests: “convert the frontend into an next js project. and keep the backend running on 8000 port only. Convert the backend into an project fastapi project.” Architecture is guided by the explicitly invoked improve-codebase-architecture skill.

Vision: one dashboard and one backend with an obvious request path and visible backend logs, preserving the already saved journal library. Antecedent: the startup command prints the two addresses and shows FastAPI processing/request logs in the same console.

- [x] M1: The active frontend is Next.js on 3000 and active backend is native FastAPI on 8000. Falsifier: Vite/Bun startup remains active, native backend depends on a Bun child, or 3011 still listens. Evidence: actual process commands and listener inventory, production build, direct native HTTP journeys.
- [x] M2: The saved workspace and every original file survive unchanged. Falsifier: full saved JSON digest, file count, byte length or file digest differs from pre-switch baseline. Evidence: `scripts/workspace_fingerprint.py --compare`, before and after replacement; six sources, 18 items, three links, one batch, six original files.
- [x] M3: Native interface journeys preserve capture, failure/retry, evidence, reflection, review, work, Direction, memory, Notion, recreations and backups. Falsifier: a native acceptance journey fails. Evidence: isolated native tests, real Whisper socket checks, live audio ranges for all six journals; `docs/runtime-migration-evidence.md`.
- [ ] M4 [DEFERRED-VERIFY]: Rendered dashboard navigation and journal playback preserve their behavior. Falsifier: actual browser navigation/playback fails. Current approved Codex browser binding still times out; no rendered claim is closed on HTTP/build evidence.

Anti-claims: no original journal or saved decision is deleted/re-ingested, no `.env` credential is changed, no Supabase migration or remote publication is performed. The existing 25 grouped tickets retain their independent rendered/live acceptance gates. The migration tracker is `.scratch/runtime-migration/issues/01-nextjs-fastapi.md`.

