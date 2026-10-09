# 46: Achievements and grounded encouragement

Status: claimed
Grouped plan: 21
Spec: ../spec.md

**What it delivers:** Maintain a source-backed Wall of fame and offer relevant achievements as gentle counterexamples to negative self-claims.

Blocked by: 45

**Spec stories:** 46, 47, 102, 103, 104, 105, 106.

**Merged from 40-ticket draft:** 32, 33.

#### Save achievements on a Wall of fame

- [ ] Manual achievements save explicitly; sourced AI achievements remain proposals until reviewed.
- [ ] Wall emphasizes accomplishments and meaning, with known actual dates distinguished from saved dates.
- [ ] Evidence/original audio remains available; generic praise and demo fixtures are not real achievements.
- [ ] API and rendered-wall journeys cover several records, edit/review, source replay and restart.

#### Offer grounded encouragement from achievements

- [ ] Reminder cites the current claim and a real relevant confirmed achievement with inspectable evidence.
- [ ] Acknowledge present feelings; no diagnosis, invented success or use of unconfirmed achievement suggestions as fact.
- [ ] Irrelevance feedback is respected and no-match cases receive no forced motivational anecdote.
- [ ] API/provider-fixture and buddy UI journeys cover supported, unrelated, absent and rejected-counterexample cases.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.
- API evidence on 2026-10-09: `organizer/achievement-api.test.ts` covers owner-entered and original-source achievements, relevant semantic recall, unsupported/unconfirmed/unrelated counterexamples, irrelevance and restoration, actual versus unknown dates, saved project evidence, historical note refresh and restart. Generic confirmed owner entries cite their saved record with a revision pin; sourced entries retain their original source version. The configured provider receives current evidence without item histories, explicit achievement fields and truthful date instructions. `bun test organizer`: 62 tests / 431 assertions passing; organizer TypeScript and whitespace checks passed. Wall/buddy rendered journeys, audio replay and live-provider checks remain pending, so acceptance is not fully closed.

