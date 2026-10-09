# 44: Detailed source pages and backlinks

Status: claimed
Implementation: merged and reviewed at afc7665
Acceptance: pending required rendered/live journeys
Grouped plan: 19
Spec: ../spec.md

**What it delivers:** Read full journals/notes and navigate references, evidence and original audio.

Blocked by: 28, 34

**Spec stories:** 72, 73, 74, 75, 76, 79.

**Merged from 40-ticket draft:** 29.

- [x] Inventory includes all source statuses; direct source links show complete original text/audio and thread membership.
- [x] References show related journals/notes and sourced thoughts, status, reasons and the correct opposite-endpoint quote.
- [ ] Follow/back navigation preserves source identity; title/transcript correction remains safe for confirmed evidence.
- [ ] Browser/API journeys use multiple real-source shapes, no-suggestion sources, references, playback and visible correction errors.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are clear at afc7665 after one implementer completed all reported fixes. Final main-workspace verification passes 79 tests / 530 assertions, server/frontend typechecks and production build.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.
