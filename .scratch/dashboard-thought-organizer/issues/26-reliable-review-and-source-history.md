# 26: Reliable review and source history

Status: claimed
Grouped plan: 01
Spec: ../spec.md

**What it delivers:** Review evidence, preserve decisions through reanalysis, and retain original citations when source text changes.

Blocked by: 28, 34

**Spec stories:** 26, 55, 57, 63, 70, 71, 78, 79, 127.

**Merged from 40-ticket draft:** 01, 36.

#### Review source-backed knowledge safely across reanalysis

- [ ] English display wording remains separate from original quotes, source identity and available audio; unsupported or stale evidence is rejected.
- [ ] Approve/edit/dismiss persists through restart; materially identical claims remain reviewed when English wording changes.
- [ ] Only materially new evidence creates a new identified proposal; confirmed content is never silently replaced.
- [ ] API journeys cover invalid evidence, equivalent rewording, stale sources and persistence; active review dialogs display failures.

#### Preserve cited source versions and truthful dates

- [ ] Changed journal/note text either preserves its cited historical version or directs the owner to a follow-up; never silently rewrites a confirmed quote.
- [ ] Known original dates remain separate from saved/imported dates and unknowns; title-only edits retain supported timestamps.
- [ ] Historical evidence remains inspectable through its item/relationship even when the current source changes.
- [ ] API and reader UI journeys cover original/current versions, stale proposals, corrected titles, unknown dates and restart.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.

- 2026-10-09 API implementation: reanalysis uses original passage identity, improves pending wording, preserves reviewed wording/decisions and promoted categories, and rejects results when analyzed evidence changes asynchronously. Source-backed knowledge endpoints resolve their original evidence; confirmed transcript corrections require a follow-up. Records pin source versions for historical reimport support. Five API journeys in `organizer/review-api.test.ts` pass; all 14 organizer tests pass with 74 assertions, and organizer TypeScript checks pass. Historical-version reader acceptance awaits the import slice; real browser, audio and date presentation checks remain pending. Status stays claimed until those checks complete.

