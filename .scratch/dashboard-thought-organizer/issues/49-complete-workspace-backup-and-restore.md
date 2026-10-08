# 49: Complete workspace backup and restore

Status: ready-for-agent
Grouped plan: 24
Spec: ../spec.md

**What it delivers:** Back up organization and original files, then restore safely with playable sources intact.

Blocked by: 28, 30

**Spec stories:** 132, 133, 134.

**Merged from 40-ticket draft:** 39.

- [ ] Documented and inspectable backup includes database, recordings and original documents, not only file references.
- [ ] Restore into an isolated workspace preserves identities, review/work/connection preferences and playable originals.
- [ ] Metadata export is clearly labeled and remains separate from complete backup; interrupted/invalid restore cannot overwrite a good workspace silently.
- [ ] API/file-library and Settings journeys verify missing originals, restored playback, restart and clear operator instructions.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.

