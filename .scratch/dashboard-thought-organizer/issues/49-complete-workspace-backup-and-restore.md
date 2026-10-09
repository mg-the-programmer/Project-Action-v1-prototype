# 49: Complete workspace backup and restore

Status: claimed
Implementation: merged and reviewed at afc7665
Acceptance: pending required rendered/live journeys
Grouped plan: 24
Spec: ../spec.md

**What it delivers:** Back up organization and original files, then restore safely with playable sources intact.

Blocked by: 28, 30

**Spec stories:** 132, 133, 134.

**Merged from 40-ticket draft:** 39.

- [x] Documented and inspectable backup includes database, recordings and original documents, not only file references.
- [x] Restore into an isolated workspace preserves identities, review/work/connection preferences and playable originals.
- [x] Metadata export is clearly labeled and remains separate from complete backup; interrupted/invalid restore cannot overwrite a good workspace silently.
- [ ] API/file-library and Settings journeys verify missing originals, restored playback, restart and clear operator instructions.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are clear at afc7665 after one implementer completed all reported fixes. Final main-workspace verification passes 79 tests / 530 assertions, server/frontend typechecks and production build.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.
