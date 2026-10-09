# 33: Direction, goals and project alignment

Status: claimed
Implementation: merged and reviewed at afc7665
Acceptance: pending required rendered/live journeys
Grouped plan: 08
Spec: ../spec.md

**What it delivers:** Maintain personal Direction and goal history, then connect projects to chosen outcomes and progress.

Blocked by: 30

**Spec stories:** 68, 69, 115, 116, 118, 119, 120.

**Merged from 40-ticket draft:** 10, 11.

#### Maintain confirmed Direction and goal history

- [x] Direction distinguishes its record types and saves owner-entered content as confirmed choices.
- [x] Goals contain current state, desired outcome and checkable finish criteria.
- [x] Revisions preserve wording, known dates and evidence; current confirmed Direction is available through the shared contextual-read boundary.
- [ ] Tests and Direction UI show manual edits, restart history and empty/partial Direction without forced priorities.

#### Link project progress to confirmed goals

- [x] Owner can link/unlink confirmed goals without duplicating them or invalidating unaligned work.
- [ ] Project context shows its outcome, current state, motivation, evidence and one unfinished task.
- [x] AI-suggested alignment remains explained and unconfirmed until reviewed.
- [ ] API/UI journeys cover links, progress edits, changed goal history and unaligned ideas/projects.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.

- 2026-10-09 backend evidence: Direction record subtypes, goal current state/outcome/finish criteria, confirmed goal links and Persona type/theme/Direction links persist. Confirmed revisions retain complete prior fields, evidence and known event dates. Invalid/dismissed goal targets are refused; exploration can stay unaligned. AI Direction/alignment fields remain source-backed suggestions until owner review; confirmed Direction appears through the shared context API. Three journeys in `organizer/direction-api.test.ts` pass; all 37 organizer tests pass with 261 assertions and organizer TypeScript checks pass. Direction/Persona UI and rendered browser verification remain pending; this slice stays claimed.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are clear at afc7665 after one implementer completed all reported fixes. Final main-workspace verification passes 79 tests / 530 assertions, server/frontend typechecks and production build.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.
