# Concentrate Organizer lifecycle rules

**Status:** accepted, 2026-10-10

The owner requests all four improvements from the architecture review. Extend
the feature and page layout in ADRs 0008–0011 with internal modules that own
complete decisions and recovery rules.

`AssistanceEvidence` prepares consent-projected personal evidence and returns a
prepared snapshot that checks permitted results against current consent,
source text and preserved versions. Reflection and memory questions share this
policy. Ranking and generation remain replaceable transport adapters.

The frontend workspace client owns snapshot ordering, polling lifetime and
serialized writes. A successful write and failed refresh produce a saved
outcome with a refresh warning. Retry performs a read. Notion settings,
recreation requests, restore and ordinary owner actions use the same interface;
page drafts and capture remain local.

`ReviewedKnowledge` applies owner decisions, evidence and history in one
SQLite transaction. Its final-state relationship validator is shared with
restore. Invalid parent, goal, topic or next-task state rejects the entire
change, including proposed topic creation. A connection's review decision,
comment and wording are one transition.

`WorkspaceRecovery` owns interruption normalization and complete backup/restore.
It validates and stages all original bytes, atomically installs files without
overwriting existing originals, and removes only files installed by a failed
attempt. Startup uses the same normalization. Portable format version one and
empty-workspace-only restore remain unchanged.

Storage retains the existing single-process assumption. Atomic installation
uses hard links on the workspace filesystem; unsupported filesystems reject
restore without changing saved state. Ordinary write/commit failures roll back
attempt-owned files; sudden process or power loss can leave unreferenced files,
whose matching bytes are accepted on retry. This is not a distributed restore
protocol.
