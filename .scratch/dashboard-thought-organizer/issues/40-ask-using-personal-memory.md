# 40: Ask using personal memory

Status: claimed
Grouped plan: 15
Spec: ../spec.md

**What it delivers:** Answer questions with relevant eligible learnings and life examples, citations and portable context.

Blocked by: 39, 48

**Spec stories:** 99, 100, 101.

**Merged from 40-ticket draft:** 22.

- [ ] Ask retrieves relevant confirmed knowledge and eligible examples with source/direct-entry citations and available audio.
- [ ] Hidden/dismissed/unrelated examples are excluded through the same policy as buddy context; no suitable example means no invented story.
- [ ] Available confirmed Direction is contextual input, not authority for unsupported personal claims.
- [ ] Portable context and connected-assistant retrieval apply identical eligibility/citation rules; API/UI tests include relevant, unrelated, empty and excluded cases.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are running, with all fixes assigned to one implementer.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.
