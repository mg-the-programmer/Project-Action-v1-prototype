# 48: Relevant multilingual memory and exclusions

Status: claimed
Grouped plan: 23
Spec: ../spec.md

**What it delivers:** Retrieve relevant context from a larger multilingual library while preventing hidden anecdotes from resurfacing.

Blocked by: 38, 45

**Spec stories:** 32, 33, 34, 91, 100.

**Merged from 40-ticket draft:** 37, 38.

#### Retrieve relevant moments across languages and a larger library

- [ ] Use the existing retrieval capabilities where suitable to rank multilingual journal/note context by relevance, not only shared words/recency.
- [ ] Retrieve original supported passages and current confirmed knowledge with honest coverage and provider-degraded states.
- [ ] Apply example eligibility and relevance policy before proactive context reaches analysis; unavailable/no-match cases invent nothing.
- [ ] API/corpus and current-journal UI checks use more than eight sources, cross-language matches, unrelated evidence and excluded anecdotes.

#### Exclude hidden examples throughout memory retrieval

- [ ] One persistent eligibility policy covers direct example retrieval and original-source passages used for proactive recall.
- [ ] Hidden/dismissed examples are excluded even if their source is a strong match; unrelated useful passages from that source remain usable.
- [ ] Restoration updates eligibility without deleting or copying examples or sources.
- [ ] API later-journal and buddy/library UI journeys verify leakage prevention, relevant remaining context, restore and restart.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are running, with all fixes assigned to one implementer.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.
