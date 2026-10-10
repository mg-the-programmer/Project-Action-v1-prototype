# Complete workspace recovery

Type: task
Status: resolved

Implement requirement 4 in ../spec.md. Keep complete backups compatible and
preserve existing originals on write and commit failures.

## Answer

`WorkspaceRecovery` shares interruption policy across startup and restore and
owns inventory, validation, staging, atomic installation and rollback. Five
HTTP regressions exercise combined interruption state, partial install and
commit failures, preserved pre-existing bytes and safe retry.
Full-suite and two-axis review evidence:
../../../docs/architecture-improvements-verification.md.
