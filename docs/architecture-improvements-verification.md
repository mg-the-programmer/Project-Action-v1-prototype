# Architecture improvements verification

Date: 2026-10-10. Decision: [ADR 0012](adr/0012-deepen-organizer-lifecycle-modules.md).
Scope: all four candidates from the owner's architecture review, with the
inherited page-based frontend and consolidated backend layout.

## Implemented behavior

- Assistance evidence owns consent projection, preserved source versions,
  freshness and permitted analysis/citations. A task-local evidence guard
  rechecks before each outbound ranking or generation request, including
  translation followed by embeddings and subsequent embedding batches.
- The workspace client owns ordered snapshots, polling lifetime, pending
  mutations and refresh recovery. Successful writes remain successful when
  refresh fails, and retry only reads. Notion selection retains acknowledged
  local values until a newer snapshot arrives.
- Reviewed knowledge applies evidence, history and relationships in one
  transaction. Combined connection decision/comment/wording edits are atomic;
  restore shares final-state parent, Direction, topic and next-task validation.
- Workspace recovery shares interrupted journal, reflection, Notion and image
  normalization across startup and restore. All originals are validated and
  staged before installation; failed installation or SQLite commit removes
  only attempt-owned files. The backup format and empty-only restore remain.

## Checks

- Active backend suite: **145 passed**, one opt-in native transport test skipped,
  five live integration tests excluded. No live-provider calls were used.
- Frontend suite: **18 passed**, including eight workspace interaction regressions.
- Generated Next.js route types and TypeScript checking passed.
- Production build passed with Next.js 16.4/Turbopack and all 17 page routes.
  The normal output directory is locked by the running app, so validation used
  an isolated copy with the same source, configuration and frozen lockfile.
  SHA-256 comparisons confirmed all 75 source/public/script/configuration files
  match the working tree. An incomplete local dependency cache required a fresh
  uncached installation and a clean isolated output before this successful build.
- Standalone frontend HTTP checks passed for all 17 pages, three root/bookmark
  redirects retaining source/version/reflection context, compiled JavaScript,
  favicon, missing-page 404 and same-origin workspace forwarding. A separate
  native backend process passed readiness, empty temporary workspace and local
  host protection. These owned validation processes were stopped afterward.
  Frontend forwarding checked the existing local backend at the build's default
  URL; the new native backend's domain behavior is covered by the HTTP test suite.
- Shared legacy dataset resolution now covers relative paths, absolute paths
  and file URIs while rejecting audio outside the repository.
- Read-only workspace fingerprint matches the pre-change baseline: six sources,
  18 items, three links, zero threads, one batch, zero topics and six originals.

## Standards

The independent Standards review compared the working tree to the owner's
selected baseline, `fc5c8c1a390d0d4edc6376644be4174e96081b55`, including the earlier
folder restructuring. It found stale Notion selection after refresh failure,
missing shared file-URI decoding, and a duplicated category declaration. All
three findings were fixed. Re-review found no remaining documented-standard
breaches, material correctness findings or actionable smells in those fixes.

## Spec

The independent Spec review used the same baseline and the local architecture
spec. It reproduced an outbound disclosure after consent changed during query
translation and before embeddings. The request guard and two transport-level
regressions fixed both that case and consent changes between embedding batches.
A concurrent-task check confirmed that one workspace's guard does not affect
another task and restores its scope afterward. Re-review found no residual
requirements missing, incorrect behavior or scope creep.

Review outcome: **zero remaining Standards findings; zero remaining Spec findings**.

## Runtime scope

The existing application listeners were not restarted; they continue using the
earlier imported/backend code and frontend build. The new source and isolated
build are ready for the next application restart. Rendered browser interaction,
microphone use and playback were not verified in this session because the
required browser verifier was unavailable. The single-process local deployment
scope documented in ADRs 0008–0012 still applies.
