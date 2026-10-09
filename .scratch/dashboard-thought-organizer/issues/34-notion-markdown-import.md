# 34: Notion Markdown import

Status: implemented/pending-verification
Grouped plan: 09
Spec: ../spec.md

**What it delivers:** Import searchable exported notes with stable identity, provenance and original text.

Blocked by: None

**Spec stories:** 14, 121, 125.

**Merged from 40-ticket draft:** 12.

- [x] Markdown imports preserve originals, readable text and identifiable provenance; known page IDs are retained.
- [x] Repeated exports reuse identity; uncertain identity is explained instead of guessed, and changed content is not mistaken for an identical file.
- [x] Imported notes participate in shared source search/context without breaking journal retrieval.
- [ ] Import/reimport/search/restart and source opening are verified through the API and note UI.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.

- API evidence: four isolated public application journeys in `organizer/notion-import.test.ts` verify page IDs from filenames/frontmatter, renamed/unchanged/changed exports, original version downloads, retained confirmed annotations and evidence, restart, local source search across notes/journals, explicit dates, one-way Notion text ownership, distinct page identities and conflicting/missing-ID explanations. Organizer type check passed.
- New notes retain `notionPageId`, `notionUrl`, `importIdentity`, `identityWarning`, `importedAt` and explicit `recordedAt` when known. Changed notes retain earlier `sourceVersion` snapshots and original files. Identical content without a page ID is reused; changed unknown-identity exports are separate rather than guessed matches.
- Note source UI and live Notion acceptance remain pending separate verification. Markdown import uses the durable local source/context search; preserved legacy retrieval routes are unchanged.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are clear at afc7665 after one implementer completed all reported fixes. Final main-workspace verification passes 79 tests / 530 assertions, server/frontend typechecks and production build.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.
