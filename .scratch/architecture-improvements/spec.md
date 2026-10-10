# Implement the architecture review

Status: resolved

The owner requests all four changes in the architecture report at
`C:/Users/alpha/AppData/Local/Temp/architecture-review-2026-10-09T16-13-29-334Z.html`.
The report references earlier paths; ADRs 0008–0011 locate the active implementation
in `backend/app/features/organizer/` and `frontend/src/`.

## Requirements

1. Assistance evidence owns consent projection, preserved evidence versions,
   passage identity, freshness across awaits, and permitted results. Reflection,
   recall and memory questions share that lifecycle; provider transports remain
   replaceable. Historical private passages and stale consent must not escape it.
2. Workspace interactions own snapshot ordering, polling lifetime, pending work,
   save outcomes and refresh recovery. An older response cannot replace a newer
   view. A completed write remains successful if refresh fails, and recovery
   retries the read without repeating the write. Organizer, Notion settings,
   recreation requests and complete restore use this interface. Drafts and
   recording remain in their existing views.
3. Reviewed knowledge owns final-state relationships, evidence, history and
   atomic edits. One combined connection edit commits its decision, comment,
   wording and history together. Parent hierarchy, confirmed Direction goals,
   topics and next-task invariants are shared with restore. Rejected transitions
   leave both saved state and revision unchanged.
4. Complete workspace recovery owns interrupted journal, reflection, Notion
   and recreation normalization, original-file inventory and restoration.
   Startup and restore share normalization. Validate and stage all originals
   before installation; write or commit failure leaves saved state and existing
   files unchanged and permits a safe retry.

## Constraints

Preserve source identities, original bytes, evidence versions, owner review,
finished reflection, complete backup version one, and empty-workspace-only
restore. Retain page-by-page Next.js organization, backend scripts, one FastAPI
runtime, local-host protection and same-origin requests. No remote publication,
live-provider tests or changes to the saved workspace or credentials.

The user selected the current Git commit as the final review baseline, including
the earlier folder restructuring: `fc5c8c1a390d0d4edc6376644be4174e96081b55`.
The folder consolidation spec and ADRs 0008–0011 describe that inherited work.

## Verification

Exercise the public evidence, workspace-client and HTTP interfaces using
substituted providers, delayed reads, and file/commit failures. Run the active
backend suite, frontend tests, typechecking and production build, then compare
the saved-workspace fingerprint to the read-only pre-change baseline. Review
Standards and Spec independently before committing the authorized code changes.

## Evidence

All four requirements are implemented. The backend suite passes 145 tests and
the frontend passes 18; types, isolated production build, HTTP route checks and
saved-workspace parity pass. Both review axes have zero remaining findings.
See ../../docs/architecture-improvements-verification.md for checks and limits.
