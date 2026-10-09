# 35: Selected live Notion sync

Status: implemented/pending-verification
Grouped plan: 10
Spec: ../spec.md

**What it delivers:** Choose pages/databases and refresh one-way on open or on demand without losing annotations or cited history.

Blocked by: 26

**Spec stories:** 121, 122, 123, 124, 125, 126, 127.

**Merged from 40-ticket draft:** 13.

- [x] Runtime setup and selected-source controls keep credentials server-side and separate from Codex connectors.
- [x] One-way on-open/Sync now updates display last-success and actionable failures without erasing local relationships.
- [x] Page identity reconciles matching exports; source versions preserve confirmed evidence through changes.
- [ ] Exclude the published-ideas destination; substituted transport journeys and a configured live read verify selection, updates, reconciliation and failure.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.

- Seven isolated public API journeys in `organizer/notion.test.ts` pass: export/live identity reconciliation and pinned evidence, selected page/database/data-source sync, query and recursive block pagination, source-parent output exclusion, failures/last-success preservation, unsupported/incomplete responses, selection validation, on-open opt-out, interrupted restart and identity isolation from note text. Full current organizer suite: 41 tests/299 assertions; server typecheck passed.
- API contract: `GET/PATCH /api/notion`, `POST /api/notion/sync`, `POST /api/notion/open`; selection/settings, busy state, last-success/error and summaries are durable. The configured transport reads official REST endpoints with API version `2025-09-03`, server-side `NOTION_API_KEY` or `NOTION_TOKEN`, and excluded `NOTION_DATA_SOURCE_ID` / `NOTION_PUBLISHED_DATABASE_ID`. It never writes to Notion. Parent pages and data-source database parents are checked independently of selection.
- UI controls are coordinated with the workspace worker. No selected real Notion fixture was supplied for a live read; live configured acceptance and rendered controls remain pending, not closed by substituted providers.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are clear at afc7665 after one implementer completed all reported fixes. Final main-workspace verification passes 79 tests / 530 assertions, server/frontend typechecks and production build.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.
