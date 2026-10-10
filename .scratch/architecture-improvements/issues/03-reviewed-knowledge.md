# Reviewed knowledge transitions

Type: task
Status: resolved

Implement requirement 3 in ../spec.md. One owner decision is one transaction;
restore reuses final-state relationships.

## Answer

`ReviewedKnowledge` owns create, edit, review, evidence and history transitions.
`validate_relationships` is shared with restore. Eight HTTP regressions cover
combined link edits, rejected edits and final-state parent, goal, topic and
next-task relationships.
Full-suite and two-axis review evidence:
../../../docs/architecture-improvements-verification.md.
