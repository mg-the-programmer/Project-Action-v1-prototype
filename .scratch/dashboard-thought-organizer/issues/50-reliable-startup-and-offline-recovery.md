# 50: Reliable startup and offline recovery

Status: claimed
Implementation: merged and reviewed at afc7665
Acceptance: pending required rendered/live journeys
Grouped plan: 25
Spec: ../spec.md

**What it delivers:** Start/restart at one local address, recover interrupted jobs and keep local work usable during provider failures.

Blocked by: 31

**Spec stories:** 19, 40, 131, 132, 133.

**Merged from 40-ticket draft:** 40.

- [x] Documented start/restart detects address conflicts and serves the built app/API together with honest setup status.
- [x] Interrupted jobs become retryable; saved sources, review and preferences survive restart.
- [x] Chat/transcription/Notion/image/legacy failures affect only their capability; saved playback and manual reflection/work remain usable.
- [ ] API/origin/restart and real browser smoke journeys verify the single address, failure recovery, inline errors and no secret exposure.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are clear at afc7665 after one implementer completed all reported fixes. Final main-workspace verification passes 79 tests / 530 assertions, server/frontend typechecks and production build.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.
