# Workspace interaction lifecycle

Type: task
Status: resolved

Implement requirement 2 in ../spec.md. Keep page drafts local and concentrate
polling, snapshot ordering, pending saves and read-only refresh recovery.

## Answer

The shared workspace client orders reads, owns polling cleanup, invalidates
pre-save requests and reports saved/refreshed outcomes separately. Organizer,
Notion settings, recreations and restore use it; the shell offers read-only
refresh retry. Regression cases cross the client interface with delayed reads
and successful or failed writes.
Acknowledged Notion values survive failed refresh until a newer snapshot.
Full-suite and two-axis review evidence:
../../../docs/architecture-improvements-verification.md.
