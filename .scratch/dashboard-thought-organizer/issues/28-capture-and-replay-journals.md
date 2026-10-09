# 28: Capture and replay journals

Status: implemented/pending-verification
Grouped plan: 03
Spec: ../spec.md

**What it delivers:** Write, upload or record a journal; preview audio, recover processing failures and replay saved originals.

Blocked by: None

**Spec stories:** 16, 18, 19, 29, 30, 31, 42, 76, 132.

**Merged from 40-ticket draft:** 03, 04.

#### Upload, write and replay a durable journal

- [x] Audio/text originals are retained before authenticated transcription/analysis; supported transcripts are readable beside full playback.
- [x] Progress, interrupted-job recovery, retry and manual transcript fallback preserve source identity and do not expose provider errors or keys.
- [x] Typed text accompanying audio is explicitly its transcript; ambiguous inputs are rejected without discarding user text.
- [ ] Duplicate capture opens the existing source/thread; API persistence checks and real audio playback/transcription checks are recorded separately.

#### Record and preview a journal in the browser

- [ ] Recording controls preview audio and allow discarding before submission without creating a source.
- [ ] Permission denial and unavailable microphones provide a useful upload/write fallback.
- [ ] Microphone tracks and temporary previews are cleaned up; switching views does not leave unexplained recording running.
- [ ] A submitted recording survives reload and processing failure; browser checks cover actual recording/playback and permission failure.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.

- API implementation evidence: six isolated capture journeys in `organizer/capture.test.ts` verify whole-batch byte/ambiguity validation, TXT/JSON pairing, durable supplied transcripts, timestamp rejection, Range playback responses, restart/retry, safe errors and concurrent duplicate identity. Full organizer suite: 15 tests passed; organizer type check passed.
- Recording lifecycle and duplicate navigation are coordinated with the workspace UI implementation. Actual microphone capture, rendered playback/seeking and live authenticated transcription remain pending; substituted providers and audio bytes do not prove those checks.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are clear at afc7665 after one implementer completed all reported fixes. Final main-workspace verification passes 79 tests / 530 assertions, server/frontend typechecks and production build.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.

## Runtime diagnostics evidence — 2026-10-09

Fix 03c6635 adds safe source/reflection processing logs, provider HTTP status and fixed hints, and byte-backed outbound M4A normalization. Three isolated API journeys verify failure/retry, log privacy and unchanged original audio/metadata; main verification passes 82 tests / 567 assertions plus typechecks/build. A real saved recording returned HTTP 400 with its old MP4 request, then HTTP 200 and 14 segments with the corrected M4A request; no transcript was stored by that probe. Stale-backend restart/retry approval and actual browser recording/playback remain pending. See docs/organizer-acceptance.md for the runtime incident.

## Whisper recovery evidence — 2026-10-09

At the owner's explicit request, organizer transcription uses `whisper-1` with the existing OpenAI key. Fixes through `fd7c98c` retain timestamps, safe failure messages, a shared ten-minute request deadline and bounded connection recovery; the separate Bun native idle limit no longer cuts Whisper requests off at five minutes. Main checks pass 88 tests / 612 assertions, typechecking and production build. Two actual native transport checks pass (10 assertions), including a 310-second delayed response and safe cancellation. Independent Standards and Spec reviews are clear.

All six previously failed owner recordings were retried through the actual application and now have ready status, saved transcripts and timestamped segments. The final source completed at 11:55:46 UTC; read-only database verification confirms all six durable results. Every original audio hash, byte count, source identity and stored filename matches the captured baseline. Safe processing logs are in `.local/whisper-backend-20261009-idle.stdout.log`. See [acceptance evidence](../../../docs/organizer-acceptance.md) for exact results. This verifies real saved transcription; actual browser recording, duplicate navigation, permission handling and rendered audio playback remain pending, so this ticket is not resolved.
