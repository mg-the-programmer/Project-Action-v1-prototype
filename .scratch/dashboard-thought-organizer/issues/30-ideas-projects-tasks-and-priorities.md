# 30: Ideas, projects, tasks and priorities

Status: claimed
Implementation: merged and reviewed at afc7665
Acceptance: pending required rendered/live journeys
Grouped plan: 05
Spec: ../spec.md

**What it delivers:** Create and organize work, promote ideas, choose Now/Next/Later and manage concrete next actions.

Blocked by: 27

**Spec stories:** 8, 61, 62, 65, 66, 67, 68, 119.

**Merged from 40-ticket draft:** 07.

- [x] Ideas remain distinct from chosen projects; promotion preserves identity, sources and related records.
- [x] Projects retain outcome/current state/motivation and one next task; missing goal links are valid.
- [x] Tasks require a project/idea parent and support edit/move/complete/reopen and owner-selected lanes.
- [ ] Reject invalid parents/cycles and category changes stranding children; API journeys and Home/work views show durable updates.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.

- 2026-10-09 backend evidence: manual work retains current state, outcome, motivation and a chosen unfinished next task. Promotion preserves identity; movement/completion clears stale next-task selection; confirmed edits retain the full earlier record/evidence. Invalid lanes, dangling task selections and review/category changes stranding children are refused. Three API journeys in `organizer/work-api.test.ts` pass; all 28 organizer tests pass with 181 assertions and organizer TypeScript checks pass. UI/browser work remains pending, so this slice stays claimed.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are clear at afc7665 after one implementer completed all reported fixes. Final main-workspace verification passes 79 tests / 530 assertions, server/frontend typechecks and production build.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.
