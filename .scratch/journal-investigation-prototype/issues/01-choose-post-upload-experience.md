# Choose the post-upload journal experience

Status: ready for design feedback

## Question

Which structure makes it easiest to understand a journal and choose an optional next step: A's focused conversation, B's thought map, C's journal margin, or a combination?

## Prototype

`http://127.0.0.1:3000/new-journal?prototype=investigation&variant=A`

Switch with the floating bottom bar or the `variant=A|B|C` URL parameter. Run `bun run --cwd frontend prototype:investigation` if the existing development server is stopped.

Primary-source branch: `codex/journal-investigation-prototype`.

## Acceptance evidence

See `../NOTES.md` for scope, verified flows, and limitations. This is read-only UI using the actual **Workshop for kids** journal, recording and existing categorized thoughts. Theme browsing, progressive details, full original search, passage exploration and per-thought draft retention are implemented. All 14 reader pages reproduce the complete source exactly. Decisions and new recordings remain memory-only; real task creation, AI follow-up generation and ongoing-session recovery belong to a later implementation after design feedback.

## Answer

Awaiting the principal's preference. No production variant has been chosen.

The principal requested that the prototype use their actual journal and handle its full density. The fixed fictional three-thought dataset has been removed. A's theme → detail → focused question structure is the default; B and C explore alternate browsing structures over the same real data.
