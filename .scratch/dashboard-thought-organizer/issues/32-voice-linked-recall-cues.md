# 32: Voice-linked recall cues

Status: claimed
Grouped plan: 07
Spec: ../spec.md

**What it delivers:** Save source-backed cues and replay a moment with context or the full journal.

Blocked by: 26

**Spec stories:** 48, 77, 78, 129.

**Merged from 40-ticket draft:** 09.

- [x] Cue identity, wording, source and supported timing persist with review decisions, separate from search trigger words.
- [x] Seek about five seconds before the supported moment, clamped to zero, including passages spanning timestamped segments.
- [x] Missing reliable timing means explicitly offered full playback rather than fabricated offsets.
- [ ] API validation and actual browser audio checks verify cue/full playback, dismissal and restart.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.


## Implementation evidence — 2026-10-09

Implementation is on the integration branch `codex/dashboard-thought-organizer`; the per-slice code and automated evidence are recorded in [acceptance evidence](../../../docs/organizer-acceptance.md). Independent Standards and Spec reviews are running, with all fixes assigned to one implementer.

This is not an acceptance closure. Required rendered interactions remain pending because sanctioned Codex browser control times out while binding the local application. Configured live service and owner-fixture checks are also pending where this ticket requires them. Checkboxes containing those journeys remain open; passing isolated API tests and builds does not replace them.
