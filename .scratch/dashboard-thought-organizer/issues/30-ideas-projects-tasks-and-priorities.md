# 30: Ideas, projects, tasks and priorities

Status: claimed
Grouped plan: 05
Spec: ../spec.md

**What it delivers:** Create and organize work, promote ideas, choose Now/Next/Later and manage concrete next actions.

Blocked by: 27

**Spec stories:** 8, 61, 62, 65, 66, 67, 68, 119.

**Merged from 40-ticket draft:** 07.

- [ ] Ideas remain distinct from chosen projects; promotion preserves identity, sources and related records.
- [ ] Projects retain outcome/current state/motivation and one next task; missing goal links are valid.
- [ ] Tasks require a project/idea parent and support edit/move/complete/reopen and owner-selected lanes.
- [ ] Reject invalid parents/cycles and category changes stranding children; API journeys and Home/work views show durable updates.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.

- 2026-10-09 backend evidence: manual work retains current state, outcome, motivation and a chosen unfinished next task. Promotion preserves identity; movement/completion clears stale next-task selection; confirmed edits retain the full earlier record/evidence. Invalid lanes, dangling task selections and review/category changes stranding children are refused. Three API journeys in `organizer/work-api.test.ts` pass; all 28 organizer tests pass with 181 assertions and organizer TypeScript checks pass. UI/browser work remains pending, so this slice stays claimed.

