# 27: Minimal, customizable workspace

Status: claimed
Implementation: merged and reviewed at afc7665
Acceptance: pending required rendered/live journeys
Grouped plan: 02
Spec: ../spec.md

**What it delivers:** Use a focused Home and sidebar, configure sections and appearance, and keep existing tools available in Insights.

Blocked by: None

**Spec stories:** 1, 2, 3, 4, 5, 6, 7, 10, 11, 12, 128, 129, 130.

**Merged from 40-ticket draft:** 02, 26, 27.

#### Open a focused Home and retain existing tools in Insights

- [ ] Sidebar navigation distinguishes the spec's capture, review, work and memory destinations with honest empty/setup states.
- [ ] Home summaries remain bounded with totals and scope; default Home is readable at the specified desktop sizes.
- [ ] Existing hybrid search, exact recall, source context/audio links, trigger words, feedback and analytics remain reachable.
- [ ] Navigation/history and smaller widths work; legacy-service downtime affects only that capability and does not hide the organizer.

#### Choose and reorder Home sections

- [x] Owner can show/hide/reorder sections without changing underlying work or sources.
- [x] Saved order and visibility survive reload/restart with useful empty states for optional sections.
- [ ] Default/reset behavior preserves a bounded readable overview and truthful counts.
- [ ] API preference and desktop/smaller-width browser journeys verify order, toggles and persistence.

#### Personalize workspace appearance

- [x] Appearance controls apply across the workspace and persist through reload/restart.
- [ ] Allowed width/density/theme choices retain readable text, focus indicators and usable controls.
- [ ] Sidebar presentation keeps required page links reachable on desktop and smaller widths.
- [ ] API/browser checks verify changes, reset, history/navigation and stored preferences.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are clear at afc7665 after one implementer completed all reported fixes. Final main-workspace verification passes 79 tests / 530 assertions, server/frontend typechecks and production build.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.
