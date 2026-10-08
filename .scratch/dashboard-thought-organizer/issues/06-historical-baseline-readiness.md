# 06: Inspect and mark the historical baseline ready

**What to build:** The owner can see how much history has become searchable, what failed, and what still awaits review before marking the baseline ready.

**Blocked by:** 01: Review source-backed suggestions safely across reanalysis; 05: Import and retry a historical journal batch.

**Status:** ready-for-agent

- [ ] A baseline summary shows imported, successfully indexed, failed, and pending-review counts with links to the affected journals and current suggestions.
- [ ] The owner can mark the baseline ready after inspecting coverage; the screen makes incomplete or failed sources visible and does not claim they were analyzed.
- [ ] Re-running analysis updates coverage and available proposals without resetting an earlier review decision or duplicating source records.
- [ ] The baseline is searchable using successfully indexed evidence, and tests verify counts and readiness after a partial batch failure.
