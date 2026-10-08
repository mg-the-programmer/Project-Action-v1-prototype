# 29: Historical import and baseline review

Status: ready-for-agent
Grouped plan: 04
Spec: ../spec.md

**What it delivers:** Import a mixed batch, resolve duplicates and failures, review historical proposals and inspect baseline readiness.

Blocked by: 26

**Spec stories:** 13, 14, 15, 17, 20, 21, 22, 23, 24, 25, 26, 27.

**Merged from 40-ticket draft:** 05, 06.

#### Import and retry historical journals and notes

- [ ] Audio, transcript JSON and text sources are accepted; matching audio/transcript companions form one independently playable source.
- [ ] Validate the selection before avoidable partial writes; explain size/type errors and duplicate counts without resetting the form unexpectedly.
- [ ] Per-source and overall progress include successes, failures, reused sources and no-suggestion sources; retry preserves originals.
- [ ] Explicit existing-knowledge import does not modify Supabase or invent missing audio; API and UI verify a mixed successful/failed/duplicate batch.

#### Inspect and mark the historical baseline ready

- [ ] Coverage distinguishes saved, indexed, failed and awaiting-review material, with source and review links.
- [ ] A readiness decision persists and honestly describes partial coverage; an empty/unready baseline does not prevent a current journal.
- [ ] Historical ideas, questions and other knowledge remain reviewable; old tasks are not silently made current.
- [ ] Reanalysis updates coverage without duplicates or lost decisions; test partial failure, readiness and ongoing capture against the same workspace.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.

