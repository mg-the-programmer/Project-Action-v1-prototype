# 46: Achievements and grounded encouragement

Status: claimed
Implementation: merged and reviewed at afc7665
Acceptance: pending required rendered/live journeys
Grouped plan: 21
Spec: ../spec.md

**What it delivers:** Maintain a source-backed Wall of fame and offer relevant achievements as gentle counterexamples to negative self-claims.

Blocked by: 45

**Spec stories:** 46, 47, 102, 103, 104, 105, 106.

**Merged from 40-ticket draft:** 32, 33.

#### Save achievements on a Wall of fame

- [x] Manual achievements save explicitly; sourced AI achievements remain proposals until reviewed.
- [ ] Wall emphasizes accomplishments and meaning, with known actual dates distinguished from saved dates.
- [x] Evidence/original audio remains available; generic praise and demo fixtures are not real achievements.
- [ ] API and rendered-wall journeys cover several records, edit/review, source replay and restart.

#### Offer grounded encouragement from achievements

- [x] Reminder cites the current claim and a real relevant confirmed achievement with inspectable evidence.
- [ ] Acknowledge present feelings; no diagnosis, invented success or use of unconfirmed achievement suggestions as fact.
- [x] Irrelevance feedback is respected and no-match cases receive no forced motivational anecdote.
- [ ] API/provider-fixture and buddy UI journeys cover supported, unrelated, absent and rejected-counterexample cases.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.
- API evidence on 2026-10-09: `organizer/achievement-api.test.ts` covers owner-entered and original-source achievements, relevant semantic recall, unsupported/unconfirmed/unrelated counterexamples, irrelevance and restoration, actual versus unknown dates, saved project evidence, historical note refresh and restart. Generic confirmed owner entries cite their saved record with a revision pin; sourced entries retain their original source version. The configured provider receives current evidence without item histories, explicit achievement fields and truthful date instructions. `bun test organizer`: 62 tests / 431 assertions passing; organizer TypeScript and whitespace checks passed. Wall/buddy rendered journeys, audio replay and live-provider checks remain pending, so acceptance is not fully closed.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are clear at afc7665 after one implementer completed all reported fixes. Final main-workspace verification passes 79 tests / 530 assertions, server/frontend typechecks and production build.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.
