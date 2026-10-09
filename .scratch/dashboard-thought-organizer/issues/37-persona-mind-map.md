# 37: Persona mind map

Status: claimed
Grouped plan: 12
Spec: ../spec.md

**What it delivers:** Confirm and organize beliefs, values and frameworks with evidence and revision history.

Blocked by: 26, 33

**Spec stories:** 112, 113, 114, 117.

**Merged from 40-ticket draft:** 17.

- [x] Manual statements save explicitly; AI historical/finished-source suggestions require evidence/review and do not convert passing questions into beliefs.
- [ ] Show a themed map, current statements and original evidence, with history for revised wording and known dates.
- [ ] Link relevant Direction records without duplicating statements; absent links do not hide valid beliefs.
- [ ] API and rendered-map checks verify review, themes, revisions, source inspection and restart.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are running, with all fixes assigned to one implementer.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.
