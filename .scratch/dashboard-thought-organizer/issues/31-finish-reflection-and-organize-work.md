# 31: Finish reflection and organize work

Status: claimed
Implementation: merged and reviewed at afc7665
Acceptance: pending required rendered/live journeys
Grouped plan: 06
Spec: ../spec.md

**What it delivers:** Finish a reflection thread, review clear English suggestions and place chosen tasks under existing or new work.

Blocked by: 30, 36

**Spec stories:** 38, 39, 40, 41, 56, 57, 58, 59, 60, 63, 64, 71.

**Merged from 40-ticket draft:** 08, 16.

#### Review English actions and create chosen tasks

- [x] Natural English titles/explanations retain exact original-language quotes and available source audio.
- [ ] Consider surrounding evidence; do not invent referents, deadlines or commitments, or fragment every sentence into a task.
- [x] Keep, edit, move or dismiss; approval creates a task under a selected existing or new valid parent and no external task.
- [ ] Mixed-language and vague-utterance journeys verify evidence, error visibility, review persistence and saved work.

#### Finish reflection and review grouped work

- [x] Finish synthesizes every thread source; later clarification changes the first thought's interpretation.
- [ ] Proposals explain category and parent placement, including existing-project extensions, duplicates and new containers; no automatic merge or approved work.
- [x] English evidence-backed ideas/tasks/questions and supported knowledge proposals are editable; clear tasks use chosen valid parents and vague fragments remain Needs context.
- [ ] Manual finishing and safe reopen preserve prior review/work; test reprocessing, follow-up reinterpretation, invalid evidence and visible errors.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.

- 2026-10-09 backend evidence: finishing synthesizes all eligible thread sources, retains exact mixed-language quotations and vague fragments as Needs context, and leaves proposals awaiting review. Provider exceptions expose safe manual/retry guidance without raw exception details. Reopening preserves approved work and permits its completion while further reflection continues. Reopened synthesis respects hidden current-source passages and rejects artificial withholding markers as original quotations. Three journeys in `organizer/finish-api.test.ts` pass; all 49 organizer tests pass with 327 assertions and organizer TypeScript checks pass. Rendered review/recording acceptance remains pending; this slice stays claimed.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are clear at afc7665 after one implementer completed all reported fixes. Final main-workspace verification passes 79 tests / 530 assertions, server/frontend typechecks and production build.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.
