# 45: Buddy reminders and relevance feedback

Status: claimed
Implementation: merged and reviewed at afc7665
Acceptance: pending required rendered/live journeys
Grouped plan: 20
Spec: ../spec.md

**What it delivers:** Revisit old moments conversationally, comment on irrelevant reminders and preserve changing views.

Blocked by: 36

**Spec stories:** 43, 44, 45, 47, 48, 49, 50, 51, 52, 53, 54, 55.

**Merged from 40-ticket draft:** 30, 31.

#### Present connections as buddy reminders

- [x] Each reminder uses a concrete earlier moment and present passage, a reason and tentative relationship category.
- [ ] Confirmed and proposed links use the same readable explanation while keeping their state clear.
- [ ] Available source playback/full journal access works; no-match and unavailable audio have honest useful states.
- [ ] API/UI checks cover several distinct reminders, changed-view ambiguity, correct quotes and shared state.

#### Record changing relevance and apply feedback

- [x] Require a comment for irrelevance and preserve wording, decision timestamps, sources and prior comments.
- [ ] Editing/restoring updates buddy, Connections and reference treatment consistently.
- [x] Later analysis receives and respects feedback; a rejected interpretation is not reasserted as a current belief.
- [ ] API later-journal/restart and browser dialog checks verify feedback, restoration and error visibility.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are clear at afc7665 after one implementer completed all reported fixes. Final main-workspace verification passes 79 tests / 530 assertions, server/frontend typechecks and production build.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.
