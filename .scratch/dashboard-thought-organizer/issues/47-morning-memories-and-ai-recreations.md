# 47: Morning memories and AI recreations

Status: claimed
Implementation: merged and reviewed at afc7665
Acceptance: pending required rendered/live journeys
Grouped plan: 22
Spec: ../spec.md

**What it delivers:** Revisit confirmed happy moments and optionally generate saved, clearly labeled scenario images.

Blocked by: 26

**Spec stories:** 107, 108, 109, 110, 111.

**Merged from 40-ticket draft:** 34, 35.

#### Revisit confirmed happy moments in the morning

- [x] Manual entries and reviewed source suggestions are distinct; hypothetical/generated scenarios are not recorded life events.
- [ ] Morning view shows meaningful original context and available cue/full audio rather than only a summary.
- [x] Multiple moments remain independently selectable and durable without images.
- [ ] API and morning-page checks verify confirmation, source playback, empty state and restart.

#### Generate labeled recreations of happy moments

- [x] Owner can inspect/correct the scenario; authenticated runtime generation shows setup/progress/error states without exposing secrets.
- [x] Save image and prompt/scenario provenance against the chosen confirmed moment.
- [x] Clearly label recreation rather than photograph/evidence; image details do not create new personal events.
- [ ] Provider-boundary/API and configured live/UI journeys verify output association, restart, failure/retry and intact original playback.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are clear at afc7665 after one implementer completed all reported fixes. Final main-workspace verification passes 79 tests / 530 assertions, server/frontend typechecks and production build.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.
