# Connected thought organizer implementation map

Approved plan: newer 25-slice grouped plan, 2026-10-09.
Earlier issues 01–25 remain intact for provenance. New tracker identities are 26–50; grouped labels 01–25 map to these by adding 25.

## Decisions-so-far

- Implementation integration branch: `codex/dashboard-thought-organizer`; baseline: `ce96e2b`.
- API/application and browser seams are carried forward from the approved spec Testing Decisions.
- 2026-10-09: The owner authorized Codex browser control for rendered checks on this Windows host. Binding the organizer still timed out on `Emulation.setFocusEmulationEnabled`; browser acceptance remains pending. See [acceptance evidence](../../docs/organizer-acceptance.md).
- Earlier tickets 01–25 remain preserved. Implementation merged and acceptance complete are tracked separately; active tickets are not resolved while required rendered/live checks remain open.
- Final implementation tip: `afc7665`, covering all 25 active slices. Both review axes are clear after fixes. Main-workspace checks: 79 tests / 530 assertions, server/frontend typechecks and production build. Active issue headers record implementation and acceptance separately; checklists mark verified requirements while leaving required rendered/live journeys open.

## Active tickets

- [26: Reliable review and source history](issues/26-reliable-review-and-source-history.md) — grouped 01.
- [27: Minimal, customizable workspace](issues/27-minimal-customizable-workspace.md) — grouped 02.
- [28: Capture and replay journals](issues/28-capture-and-replay-journals.md) — grouped 03.
- [29: Historical import and baseline review](issues/29-historical-import-and-baseline-review.md) — grouped 04.
- [30: Ideas, projects, tasks and priorities](issues/30-ideas-projects-tasks-and-priorities.md) — grouped 05.
- [31: Finish reflection and organize work](issues/31-finish-reflection-and-organize-work.md) — grouped 06.
- [32: Voice-linked recall cues](issues/32-voice-linked-recall-cues.md) — grouped 07.
- [33: Direction, goals and project alignment](issues/33-direction-goals-and-project-alignment.md) — grouped 08.
- [34: Notion Markdown import](issues/34-notion-markdown-import.md) — grouped 09.
- [35: Selected live Notion sync](issues/35-selected-live-notion-sync.md) — grouped 10.
- [36: Current reflection and follow-ups](issues/36-current-reflection-and-follow-ups.md) — grouped 11.
- [37: Persona mind map](issues/37-persona-mind-map.md) — grouped 12.
- [38: Personal examples library and clipping](issues/38-personal-examples-library-and-clipping.md) — grouped 13.
- [39: Topic learnings and reviewed examples](issues/39-topic-learnings-and-reviewed-examples.md) — grouped 14.
- [40: Ask using personal memory](issues/40-ask-using-personal-memory.md) — grouped 15.
- [41: Graph exploration and manual connections](issues/41-graph-exploration-and-manual-connections.md) — grouped 16.
- [42: Review AI connection suggestions](issues/42-review-ai-connection-suggestions.md) — grouped 17.
- [43: Project context on Home](issues/43-project-context-on-home.md) — grouped 18.
- [44: Detailed source pages and backlinks](issues/44-detailed-source-pages-and-backlinks.md) — grouped 19.
- [45: Buddy reminders and relevance feedback](issues/45-buddy-reminders-and-relevance-feedback.md) — grouped 20.
- [46: Achievements and grounded encouragement](issues/46-achievements-and-grounded-encouragement.md) — grouped 21.
- [47: Morning memories and AI recreations](issues/47-morning-memories-and-ai-recreations.md) — grouped 22.
- [48: Relevant multilingual memory and exclusions](issues/48-relevant-multilingual-memory-and-exclusions.md) — grouped 23.
- [49: Complete workspace backup and restore](issues/49-complete-workspace-backup-and-restore.md) — grouped 24.
- [50: Reliable startup and offline recovery](issues/50-reliable-startup-and-offline-recovery.md) — grouped 25.

## Fog

- Real microphone, live configured Notion/image and rendered browser acceptance require separate evidence; never close them on substituted transport tests.
- Codex browser control is sanctioned for this task, but its connection is failing. A queued panel opening or HTTP success is not rendered verification.
