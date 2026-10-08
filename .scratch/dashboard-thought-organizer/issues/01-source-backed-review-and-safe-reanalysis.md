# 01: Review source-backed suggestions safely across reanalysis

**What to build:** The owner can inspect and decide on an existing journal suggestion, then reanalyze that journal without losing the decision or the evidence behind it.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] A suggestion displays its original quote, journal identity, and cited moment alongside separate display wording; the owner can open the source context and audio when available.
- [ ] Approve, edit, and dismiss decisions persist after reload and after a newer analysis version processes the same source.
- [ ] Reanalysis may improve an undecided suggestion but does not create a fresh copy of the same reviewed claim or silently change an approved item.
- [ ] Tests exercise review persistence, source evidence, and idempotent reanalysis through the user-facing API; the dashboard shows the result.
