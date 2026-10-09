# 41: Graph exploration and manual connections

Status: claimed
Implementation: merged and reviewed at afc7665
Acceptance: pending required rendered/live journeys
Grouped plan: 16
Spec: ../spec.md

**What it delivers:** Explore source, work and knowledge nodes; focus/filter the graph and create persistent labeled links.

Blocked by: 37, 39

**Spec stories:** 80, 81, 82, 84, 85, 97, 117.

**Merged from 40-ticket draft:** 23, 24.

#### Explore a focused graph and draw manual links

- [ ] Stable source/work nodes expose provenance/membership and support pan, zoom, filtering, dragging and neighborhood focus.
- [x] Manual create/edit/remove decisions preserve truthful user origin; reject missing endpoints and invalid links.
- [ ] Selected details open source/work evidence and available audio with readable keyboard interaction.
- [ ] API relationship persistence and browser canvas checks verify navigation, gestures and reload.

#### Connect curated knowledge in the Graph

- [x] Knowledge identities and relationship types remain consistent with their owning views.
- [ ] Project-goal, example-topic and belief-Direction relationships are visible; available achievement/happy records use their existing identities.
- [ ] Selected nodes open evidence and owning views; empty types do not create dummy data.
- [ ] API/UI checks use a representative mixed graph and verify relationship edits across views and reload.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are clear at afc7665 after one implementer completed all reported fixes. Final main-workspace verification passes 79 tests / 530 assertions, server/frontend typechecks and production build.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.
