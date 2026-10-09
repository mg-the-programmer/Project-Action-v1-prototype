# 43: Project context on Home

Status: claimed
Implementation: merged and reviewed at afc7665
Acceptance: pending required rendered/live journeys
Grouped plan: 18
Spec: ../spec.md

**What it delivers:** Select a project and inspect its next tasks, starting motivation, sources and personal examples inline.

Blocked by: 30, 38

**Spec stories:** 3, 4, 9, 10, 69.

**Merged from 40-ticket draft:** 28.

- [ ] Inline selection shows project/idea identity, next tasks, motivation, supporting sources and related examples.
- [ ] Owner can take a quick task action and open an original source without a required page transition.
- [ ] Default Home remains bounded at the spec's desktop sizes with honest counts; empty/unaligned projects work.
- [ ] API/shared-state and browser journeys switch among multiple projects and verify no stale context or lost priority.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are clear at afc7665 after one implementer completed all reported fixes. Final main-workspace verification passes 79 tests / 530 assertions, server/frontend typechecks and production build.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.
