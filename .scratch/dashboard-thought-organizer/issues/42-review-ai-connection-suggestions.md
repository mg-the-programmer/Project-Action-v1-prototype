# 42: Review AI connection suggestions

Status: claimed
Grouped plan: 17
Spec: ../spec.md

**What it delivers:** Inspect evidence for tentative relationships and keep, edit or reject them across views.

Blocked by: 41

**Spec stories:** 44, 49, 55, 83, 84.

**Merged from 40-ticket draft:** 25.

- [ ] AI links cite valid evidence at both supplied endpoints with a reason; source and knowledge endpoints are handled when available.
- [ ] Pending links look distinct and support edit/keep/reject; no unreviewed interpretation looks confirmed.
- [x] Decisions persist through equivalent reanalysis and appear consistently in buddy and source references.
- [ ] API/UI checks cover invalid endpoints/evidence, decision persistence and visible suggested/confirmed states.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are running, with all fixes assigned to one implementer.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.
