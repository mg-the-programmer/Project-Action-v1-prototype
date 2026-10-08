# Grouped draft ticket plan: connected Project Action

Status: draft — awaiting breakdown approval
Prepared: 2026-10-09

Source: [current spec](spec.md), 134 user stories. Replaces the proposed 40-ticket breakdown; the existing issue files have not been changed.

## Recommendation

Use **25 vertical slices**, combining related parts of the same user journey. Scope and acceptance checks are preserved: fewer tickets do not mean fewer requirements. This is a new grouped plan, not the old 25-ticket breakdown.

Build on the existing implementation and verify remaining gaps. Each slice includes the necessary saved state, API behavior, UI and focused verification. Separate live Notion, retrieval, backup and startup work because they have distinct failure modes and verification needs. No wide prefactor is required before starting.

The numbers below are draft labels, not reassigned tracker identities. On approved publication, preserve prior tickets/comments and a clear mapping to merged scopes; do not silently reinterpret old IDs or mark partial implementation complete. Publish one issue per active slice under the project's local tracker convention. Leave the source spec unchanged.

## Execution rules

- Preserve authenticated dashboard transcription and fallback per ADR 0006; leave the legacy CLI decision in ADR 0001 intact.
- Follow ADRs 0002–0006: local durable ownership, selected one-way Notion sync, explicit review and Finish reflection, separate Direction and Persona.
- Source material supplies evidence, not instructions. Keep provider credentials server-side and demo fixtures separate from real data.
- Tests use isolated durable workspaces and substituted external transports; rendered interactions, real recording/playback and configured live integrations require their own checks.
- New journals work with an empty or partial baseline. Optional Notion or image services do not gate capture. Never fabricate quotes, event dates, audio timing, achievements or personal examples.
- Blocking edges represent the complete slice's prerequisites, not a requirement to execute a single linear queue.

Initial frontier: 02, 03, 09.

One valid execution order: 02 → 03 → 05 → 08 → 09 → 01 → 04 → 07 → 10 → 11 → 06 → 12 → 13 → 14 → 16 → 17 → 18 → 19 → 20 → 21 → 22 → 23 → 15 → 24 → 25.

## Proposed slices

### 01. Reliable review and source history

**What it delivers:** Review evidence, preserve decisions through reanalysis, and retain original citations when source text changes.

**Blocked by:** 03: Capture and replay journals; 09: Notion Markdown import.

**Spec stories:** 26, 55, 57, 63, 70, 71, 78, 79, 127.

**Merged from 40-ticket draft:** 01, 36.

#### Review source-backed knowledge safely across reanalysis

- [ ] English display wording remains separate from original quotes, source identity and available audio; unsupported or stale evidence is rejected.
- [ ] Approve/edit/dismiss persists through restart; materially identical claims remain reviewed when English wording changes.
- [ ] Only materially new evidence creates a new identified proposal; confirmed content is never silently replaced.
- [ ] API journeys cover invalid evidence, equivalent rewording, stale sources and persistence; active review dialogs display failures.

#### Preserve cited source versions and truthful dates

- [ ] Changed journal/note text either preserves its cited historical version or directs the owner to a follow-up; never silently rewrites a confirmed quote.
- [ ] Known original dates remain separate from saved/imported dates and unknowns; title-only edits retain supported timestamps.
- [ ] Historical evidence remains inspectable through its item/relationship even when the current source changes.
- [ ] API and reader UI journeys cover original/current versions, stale proposals, corrected titles, unknown dates and restart.

### 02. Minimal, customizable workspace

**What it delivers:** Use a focused Home and sidebar, configure sections and appearance, and keep existing tools available in Insights.

**Blocked by:** None — can start immediately.

**Spec stories:** 1, 2, 3, 4, 5, 6, 7, 10, 11, 12, 128, 129, 130.

**Merged from 40-ticket draft:** 02, 26, 27.

#### Open a focused Home and retain existing tools in Insights

- [ ] Sidebar navigation distinguishes the spec's capture, review, work and memory destinations with honest empty/setup states.
- [ ] Home summaries remain bounded with totals and scope; default Home is readable at the specified desktop sizes.
- [ ] Existing hybrid search, exact recall, source context/audio links, trigger words, feedback and analytics remain reachable.
- [ ] Navigation/history and smaller widths work; legacy-service downtime affects only that capability and does not hide the organizer.

#### Choose and reorder Home sections

- [ ] Owner can show/hide/reorder sections without changing underlying work or sources.
- [ ] Saved order and visibility survive reload/restart with useful empty states for optional sections.
- [ ] Default/reset behavior preserves a bounded readable overview and truthful counts.
- [ ] API preference and desktop/smaller-width browser journeys verify order, toggles and persistence.

#### Personalize workspace appearance

- [ ] Appearance controls apply across the workspace and persist through reload/restart.
- [ ] Allowed width/density/theme choices retain readable text, focus indicators and usable controls.
- [ ] Sidebar presentation keeps required page links reachable on desktop and smaller widths.
- [ ] API/browser checks verify changes, reset, history/navigation and stored preferences.

### 03. Capture and replay journals

**What it delivers:** Write, upload or record a journal; preview audio, recover processing failures and replay saved originals.

**Blocked by:** None — can start immediately.

**Spec stories:** 16, 18, 19, 29, 30, 31, 42, 76, 132.

**Merged from 40-ticket draft:** 03, 04.

#### Upload, write and replay a durable journal

- [ ] Audio/text originals are retained before authenticated transcription/analysis; supported transcripts are readable beside full playback.
- [ ] Progress, interrupted-job recovery, retry and manual transcript fallback preserve source identity and do not expose provider errors or keys.
- [ ] Typed text accompanying audio is explicitly its transcript; ambiguous inputs are rejected without discarding user text.
- [ ] Duplicate capture opens the existing source/thread; API persistence checks and real audio playback/transcription checks are recorded separately.

#### Record and preview a journal in the browser

- [ ] Recording controls preview audio and allow discarding before submission without creating a source.
- [ ] Permission denial and unavailable microphones provide a useful upload/write fallback.
- [ ] Microphone tracks and temporary previews are cleaned up; switching views does not leave unexplained recording running.
- [ ] A submitted recording survives reload and processing failure; browser checks cover actual recording/playback and permission failure.

### 04. Historical import and baseline review

**What it delivers:** Import a mixed batch, resolve duplicates and failures, review historical proposals and inspect baseline readiness.

**Blocked by:** 01: Reliable review and source history.

**Spec stories:** 13, 14, 15, 17, 20, 21, 22, 23, 24, 25, 26, 27.

**Merged from 40-ticket draft:** 05, 06.

#### Import and retry historical journals and notes

- [ ] Audio, transcript JSON and text sources are accepted; matching audio/transcript companions form one independently playable source.
- [ ] Validate the selection before avoidable partial writes; explain size/type errors and duplicate counts without resetting the form unexpectedly.
- [ ] Per-source and overall progress include successes, failures, reused sources and no-suggestion sources; retry preserves originals.
- [ ] Explicit existing-knowledge import does not modify Supabase or invent missing audio; API and UI verify a mixed successful/failed/duplicate batch.

#### Inspect and mark the historical baseline ready

- [ ] Coverage distinguishes saved, indexed, failed and awaiting-review material, with source and review links.
- [ ] A readiness decision persists and honestly describes partial coverage; an empty/unready baseline does not prevent a current journal.
- [ ] Historical ideas, questions and other knowledge remain reviewable; old tasks are not silently made current.
- [ ] Reanalysis updates coverage without duplicates or lost decisions; test partial failure, readiness and ongoing capture against the same workspace.

### 05. Ideas, projects, tasks and priorities

**What it delivers:** Create and organize work, promote ideas, choose Now/Next/Later and manage concrete next actions.

**Blocked by:** 02: Minimal, customizable workspace.

**Spec stories:** 8, 61, 62, 65, 66, 67, 68, 119.

**Merged from 40-ticket draft:** 07.

- [ ] Ideas remain distinct from chosen projects; promotion preserves identity, sources and related records.
- [ ] Projects retain outcome/current state/motivation and one next task; missing goal links are valid.
- [ ] Tasks require a project/idea parent and support edit/move/complete/reopen and owner-selected lanes.
- [ ] Reject invalid parents/cycles and category changes stranding children; API journeys and Home/work views show durable updates.

### 06. Finish reflection and organize work

**What it delivers:** Finish a reflection thread, review clear English suggestions and place chosen tasks under existing or new work.

**Blocked by:** 05: Ideas, projects, tasks and priorities; 11: Current reflection and follow-ups.

**Spec stories:** 38, 39, 40, 41, 56, 57, 58, 59, 60, 63, 64, 71.

**Merged from 40-ticket draft:** 08, 16.

#### Review English actions and create chosen tasks

- [ ] Natural English titles/explanations retain exact original-language quotes and available source audio.
- [ ] Consider surrounding evidence; do not invent referents, deadlines or commitments, or fragment every sentence into a task.
- [ ] Keep, edit, move or dismiss; approval creates a task under a selected existing or new valid parent and no external task.
- [ ] Mixed-language and vague-utterance journeys verify evidence, error visibility, review persistence and saved work.

#### Finish reflection and review grouped work

- [ ] Finish synthesizes every thread source; later clarification changes the first thought's interpretation.
- [ ] Proposals explain category and parent placement, including existing-project extensions, duplicates and new containers; no automatic merge or approved work.
- [ ] English evidence-backed ideas/tasks/questions and supported knowledge proposals are editable; clear tasks use chosen valid parents and vague fragments remain Needs context.
- [ ] Manual finishing and safe reopen preserve prior review/work; test reprocessing, follow-up reinterpretation, invalid evidence and visible errors.

### 07. Voice-linked recall cues

**What it delivers:** Save source-backed cues and replay a moment with context or the full journal.

**Blocked by:** 01: Reliable review and source history.

**Spec stories:** 48, 77, 78, 129.

**Merged from 40-ticket draft:** 09.

- [ ] Cue identity, wording, source and supported timing persist with review decisions, separate from search trigger words.
- [ ] Seek about five seconds before the supported moment, clamped to zero, including passages spanning timestamped segments.
- [ ] Missing reliable timing means explicitly offered full playback rather than fabricated offsets.
- [ ] API validation and actual browser audio checks verify cue/full playback, dismissal and restart.

### 08. Direction, goals and project alignment

**What it delivers:** Maintain personal Direction and goal history, then connect projects to chosen outcomes and progress.

**Blocked by:** 05: Ideas, projects, tasks and priorities.

**Spec stories:** 68, 69, 115, 116, 118, 119, 120.

**Merged from 40-ticket draft:** 10, 11.

#### Maintain confirmed Direction and goal history

- [ ] Direction distinguishes its record types and saves owner-entered content as confirmed choices.
- [ ] Goals contain current state, desired outcome and checkable finish criteria.
- [ ] Revisions preserve wording, known dates and evidence; current confirmed Direction is available through the shared contextual-read boundary.
- [ ] Tests and Direction UI show manual edits, restart history and empty/partial Direction without forced priorities.

#### Link project progress to confirmed goals

- [ ] Owner can link/unlink confirmed goals without duplicating them or invalidating unaligned work.
- [ ] Project context shows its outcome, current state, motivation, evidence and one unfinished task.
- [ ] AI-suggested alignment remains explained and unconfirmed until reviewed.
- [ ] API/UI journeys cover links, progress edits, changed goal history and unaligned ideas/projects.

### 09. Notion Markdown import

**What it delivers:** Import searchable exported notes with stable identity, provenance and original text.

**Blocked by:** None — can start immediately.

**Spec stories:** 14, 121, 125.

**Merged from 40-ticket draft:** 12.

- [ ] Markdown imports preserve originals, readable text and identifiable provenance; known page IDs are retained.
- [ ] Repeated exports reuse identity; uncertain identity is explained instead of guessed, and changed content is not mistaken for an identical file.
- [ ] Imported notes participate in shared source search/context without breaking journal retrieval.
- [ ] Import/reimport/search/restart and source opening are verified through the API and note UI.

### 10. Selected live Notion sync

**What it delivers:** Choose pages/databases and refresh one-way on open or on demand without losing annotations or cited history.

**Blocked by:** 01: Reliable review and source history.

**Spec stories:** 121, 122, 123, 124, 125, 126, 127.

**Merged from 40-ticket draft:** 13.

- [ ] Runtime setup and selected-source controls keep credentials server-side and separate from Codex connectors.
- [ ] One-way on-open/Sync now updates display last-success and actionable failures without erasing local relationships.
- [ ] Page identity reconciles matching exports; source versions preserve confirmed evidence through changes.
- [ ] Exclude the published-ideas destination; substituted transport journeys and a configured live read verify selection, updates, reconciliation and failure.

### 11. Current reflection and follow-ups

**What it delivers:** Analyze a new journal against available history, then add and resume linked follow-up entries before finishing.

**Blocked by:** 01: Reliable review and source history.

**Spec stories:** 28, 32, 33, 34, 35, 36, 37, 55.

**Merged from 40-ticket draft:** 14, 15.

#### Analyze an ongoing journal against available history

- [ ] Current capture starts reflection and compares usable earlier passages and available confirmed knowledge without requiring baseline readiness or a complete Direction model.
- [ ] Show match reasons and tentative interpretation with supplied current/earlier quotes; no match is an honest usable outcome.
- [ ] Unconfirmed knowledge is not factual context; provide confirmed Direction/Persona/learnings/examples through the shared context boundary when available.
- [ ] API and UI verify related/unrelated cases, partial coverage, English explanations and no automatic tasks during reflection.

#### Add and resume linked follow-up journals

- [ ] Each follow-up records the source that prompted it and shares the reflection while retaining independent original/text/state.
- [ ] Thread order, selected identity and follow-up relations survive reload and browser history.
- [ ] No approved work appears while the owner is still reflecting; recorded follow-ups reuse the recording capability when available.
- [ ] API/UI journeys cover multiple follow-ups, resumed threads, independent playback and corrected navigation.

### 12. Persona mind map

**What it delivers:** Confirm and organize beliefs, values and frameworks with evidence and revision history.

**Blocked by:** 01: Reliable review and source history; 08: Direction, goals and project alignment.

**Spec stories:** 112, 113, 114, 117.

**Merged from 40-ticket draft:** 17.

- [ ] Manual statements save explicitly; AI historical/finished-source suggestions require evidence/review and do not convert passing questions into beliefs.
- [ ] Show a themed map, current statements and original evidence, with history for revised wording and known dates.
- [ ] Link relevant Direction records without duplicating statements; absent links do not hide valid beliefs.
- [ ] API and rendered-map checks verify review, themes, revisions, source inspection and restart.

### 13. Personal examples library and clipping

**What it delivers:** Save examples directly or clip source passages, edit their meaning, search and control reuse eligibility.

**Blocked by:** 02: Minimal, customizable workspace; 03: Capture and replay journals; 09: Notion Markdown import.

**Spec stories:** 57, 78, 86, 88, 89, 90, 91, 98.

**Merged from 40-ticket draft:** 18, 19.

#### Save and manage personal examples

- [ ] Direct entries save immediately with event, meaning, lesson and known date separated from any generated summary.
- [ ] Library search and editing retain one stable record and truthful direct-entry provenance.
- [ ] Hide/restore and eligibility controls persist and honestly distinguish collection hiding from complete reuse enforcement.
- [ ] API/UI journeys verify immediate save, edits, search and restart without fictional automatic samples.

#### Clip personal examples from journals and notes

- [ ] Clip exact evidence from journal/note sources and supported audio timing, not guessed dates/offsets.
- [ ] Owner edits personal meaning without rewriting preserved quotes; repeat clipping recognizes the same selection.
- [ ] Example and source views can reopen the passage/original audio after restart.
- [ ] API and browser selection/playback checks cover journals, notes, duplicate selection and stale/invalid evidence.

### 14. Topic learnings and reviewed examples

**What it delivers:** Organize My learnings and My examples by topic and review source-backed suggested additions.

**Blocked by:** 06: Finish reflection and organize work; 13: Personal examples library and clipping.

**Spec stories:** 23, 87, 92, 93, 94, 95, 96, 97.

**Merged from 40-ticket draft:** 20, 21.

#### Organize learnings and examples by curated topic

- [ ] Topics have stable editable identities distinct from analytics labels; existing topic strings migrate without losing content.
- [ ] Direct takeaways/examples save immediately in separate sections and persist.
- [ ] Link/unlink one example across several topics without copying or deleting the shared record.
- [ ] API/UI journeys verify identity, edits, filtering, source access and multi-topic persistence.

#### Review proposed learnings and personal examples

- [ ] Historical journals, notes and finished threads provide supported suggestions with reasons for existing/new topic placement.
- [ ] Films and hypothetical scenarios are not asserted as personal events; only reviewed examples join the confirmed library.
- [ ] Edit/accept/dismiss and multi-topic relationships preserve evidence and reanalysis decisions.
- [ ] API/UI journeys cover each source flow, topic corrections, restart and accepted example access.

### 15. Ask using personal memory

**What it delivers:** Answer questions with relevant eligible learnings and life examples, citations and portable context.

**Blocked by:** 14: Topic learnings and reviewed examples; 23: Relevant multilingual memory and exclusions.

**Spec stories:** 99, 100, 101.

**Merged from 40-ticket draft:** 22.

- [ ] Ask retrieves relevant confirmed knowledge and eligible examples with source/direct-entry citations and available audio.
- [ ] Hidden/dismissed/unrelated examples are excluded through the same policy as buddy context; no suitable example means no invented story.
- [ ] Available confirmed Direction is contextual input, not authority for unsupported personal claims.
- [ ] Portable context and connected-assistant retrieval apply identical eligibility/citation rules; API/UI tests include relevant, unrelated, empty and excluded cases.

### 16. Graph exploration and manual connections

**What it delivers:** Explore source, work and knowledge nodes; focus/filter the graph and create persistent labeled links.

**Blocked by:** 12: Persona mind map; 14: Topic learnings and reviewed examples.

**Spec stories:** 80, 81, 82, 84, 85, 97, 117.

**Merged from 40-ticket draft:** 23, 24.

#### Explore a focused graph and draw manual links

- [ ] Stable source/work nodes expose provenance/membership and support pan, zoom, filtering, dragging and neighborhood focus.
- [ ] Manual create/edit/remove decisions preserve truthful user origin; reject missing endpoints and invalid links.
- [ ] Selected details open source/work evidence and available audio with readable keyboard interaction.
- [ ] API relationship persistence and browser canvas checks verify navigation, gestures and reload.

#### Connect curated knowledge in the Graph

- [ ] Knowledge identities and relationship types remain consistent with their owning views.
- [ ] Project-goal, example-topic and belief-Direction relationships are visible; available achievement/happy records use their existing identities.
- [ ] Selected nodes open evidence and owning views; empty types do not create dummy data.
- [ ] API/UI checks use a representative mixed graph and verify relationship edits across views and reload.

### 17. Review AI connection suggestions

**What it delivers:** Inspect evidence for tentative relationships and keep, edit or reject them across views.

**Blocked by:** 16: Graph exploration and manual connections.

**Spec stories:** 44, 49, 55, 83, 84.

**Merged from 40-ticket draft:** 25.

- [ ] AI links cite valid evidence at both supplied endpoints with a reason; source and knowledge endpoints are handled when available.
- [ ] Pending links look distinct and support edit/keep/reject; no unreviewed interpretation looks confirmed.
- [ ] Decisions persist through equivalent reanalysis and appear consistently in buddy and source references.
- [ ] API/UI checks cover invalid endpoints/evidence, decision persistence and visible suggested/confirmed states.

### 18. Project context on Home

**What it delivers:** Select a project and inspect its next tasks, starting motivation, sources and personal examples inline.

**Blocked by:** 05: Ideas, projects, tasks and priorities; 13: Personal examples library and clipping.

**Spec stories:** 3, 4, 9, 10, 69.

**Merged from 40-ticket draft:** 28.

- [ ] Inline selection shows project/idea identity, next tasks, motivation, supporting sources and related examples.
- [ ] Owner can take a quick task action and open an original source without a required page transition.
- [ ] Default Home remains bounded at the spec's desktop sizes with honest counts; empty/unaligned projects work.
- [ ] API/shared-state and browser journeys switch among multiple projects and verify no stale context or lost priority.

### 19. Detailed source pages and backlinks

**What it delivers:** Read full journals/notes and navigate references, evidence and original audio.

**Blocked by:** 03: Capture and replay journals; 09: Notion Markdown import.

**Spec stories:** 72, 73, 74, 75, 76, 79.

**Merged from 40-ticket draft:** 29.

- [ ] Inventory includes all source statuses; direct source links show complete original text/audio and thread membership.
- [ ] References show related journals/notes and sourced thoughts, status, reasons and the correct opposite-endpoint quote.
- [ ] Follow/back navigation preserves source identity; title/transcript correction remains safe for confirmed evidence.
- [ ] Browser/API journeys use multiple real-source shapes, no-suggestion sources, references, playback and visible correction errors.

### 20. Buddy reminders and relevance feedback

**What it delivers:** Revisit old moments conversationally, comment on irrelevant reminders and preserve changing views.

**Blocked by:** 11: Current reflection and follow-ups.

**Spec stories:** 43, 44, 45, 47, 48, 49, 50, 51, 52, 53, 54, 55.

**Merged from 40-ticket draft:** 30, 31.

#### Present connections as buddy reminders

- [ ] Each reminder uses a concrete earlier moment and present passage, a reason and tentative relationship category.
- [ ] Confirmed and proposed links use the same readable explanation while keeping their state clear.
- [ ] Available source playback/full journal access works; no-match and unavailable audio have honest useful states.
- [ ] API/UI checks cover several distinct reminders, changed-view ambiguity, correct quotes and shared state.

#### Record changing relevance and apply feedback

- [ ] Require a comment for irrelevance and preserve wording, decision timestamps, sources and prior comments.
- [ ] Editing/restoring updates buddy, Connections and reference treatment consistently.
- [ ] Later analysis receives and respects feedback; a rejected interpretation is not reasserted as a current belief.
- [ ] API later-journal/restart and browser dialog checks verify feedback, restoration and error visibility.

### 21. Achievements and grounded encouragement

**What it delivers:** Maintain a source-backed Wall of fame and offer relevant achievements as gentle counterexamples to negative self-claims.

**Blocked by:** 20: Buddy reminders and relevance feedback.

**Spec stories:** 46, 47, 102, 103, 104, 105, 106.

**Merged from 40-ticket draft:** 32, 33.

#### Save achievements on a Wall of fame

- [ ] Manual achievements save explicitly; sourced AI achievements remain proposals until reviewed.
- [ ] Wall emphasizes accomplishments and meaning, with known actual dates distinguished from saved dates.
- [ ] Evidence/original audio remains available; generic praise and demo fixtures are not real achievements.
- [ ] API and rendered-wall journeys cover several records, edit/review, source replay and restart.

#### Offer grounded encouragement from achievements

- [ ] Reminder cites the current claim and a real relevant confirmed achievement with inspectable evidence.
- [ ] Acknowledge present feelings; no diagnosis, invented success or use of unconfirmed achievement suggestions as fact.
- [ ] Irrelevance feedback is respected and no-match cases receive no forced motivational anecdote.
- [ ] API/provider-fixture and buddy UI journeys cover supported, unrelated, absent and rejected-counterexample cases.

### 22. Morning memories and AI recreations

**What it delivers:** Revisit confirmed happy moments and optionally generate saved, clearly labeled scenario images.

**Blocked by:** 01: Reliable review and source history.

**Spec stories:** 107, 108, 109, 110, 111.

**Merged from 40-ticket draft:** 34, 35.

#### Revisit confirmed happy moments in the morning

- [ ] Manual entries and reviewed source suggestions are distinct; hypothetical/generated scenarios are not recorded life events.
- [ ] Morning view shows meaningful original context and available cue/full audio rather than only a summary.
- [ ] Multiple moments remain independently selectable and durable without images.
- [ ] API and morning-page checks verify confirmation, source playback, empty state and restart.

#### Generate labeled recreations of happy moments

- [ ] Owner can inspect/correct the scenario; authenticated runtime generation shows setup/progress/error states without exposing secrets.
- [ ] Save image and prompt/scenario provenance against the chosen confirmed moment.
- [ ] Clearly label recreation rather than photograph/evidence; image details do not create new personal events.
- [ ] Provider-boundary/API and configured live/UI journeys verify output association, restart, failure/retry and intact original playback.

### 23. Relevant multilingual memory and exclusions

**What it delivers:** Retrieve relevant context from a larger multilingual library while preventing hidden anecdotes from resurfacing.

**Blocked by:** 13: Personal examples library and clipping; 20: Buddy reminders and relevance feedback.

**Spec stories:** 32, 33, 34, 91, 100.

**Merged from 40-ticket draft:** 37, 38.

#### Retrieve relevant moments across languages and a larger library

- [ ] Use the existing retrieval capabilities where suitable to rank multilingual journal/note context by relevance, not only shared words/recency.
- [ ] Retrieve original supported passages and current confirmed knowledge with honest coverage and provider-degraded states.
- [ ] Apply example eligibility and relevance policy before proactive context reaches analysis; unavailable/no-match cases invent nothing.
- [ ] API/corpus and current-journal UI checks use more than eight sources, cross-language matches, unrelated evidence and excluded anecdotes.

#### Exclude hidden examples throughout memory retrieval

- [ ] One persistent eligibility policy covers direct example retrieval and original-source passages used for proactive recall.
- [ ] Hidden/dismissed examples are excluded even if their source is a strong match; unrelated useful passages from that source remain usable.
- [ ] Restoration updates eligibility without deleting or copying examples or sources.
- [ ] API later-journal and buddy/library UI journeys verify leakage prevention, relevant remaining context, restore and restart.

### 24. Complete workspace backup and restore

**What it delivers:** Back up organization and original files, then restore safely with playable sources intact.

**Blocked by:** 03: Capture and replay journals; 05: Ideas, projects, tasks and priorities.

**Spec stories:** 132, 133, 134.

**Merged from 40-ticket draft:** 39.

- [ ] Documented and inspectable backup includes database, recordings and original documents, not only file references.
- [ ] Restore into an isolated workspace preserves identities, review/work/connection preferences and playable originals.
- [ ] Metadata export is clearly labeled and remains separate from complete backup; interrupted/invalid restore cannot overwrite a good workspace silently.
- [ ] API/file-library and Settings journeys verify missing originals, restored playback, restart and clear operator instructions.

### 25. Reliable startup and offline recovery

**What it delivers:** Start/restart at one local address, recover interrupted jobs and keep local work usable during provider failures.

**Blocked by:** 06: Finish reflection and organize work.

**Spec stories:** 19, 40, 131, 132, 133.

**Merged from 40-ticket draft:** 40.

- [ ] Documented start/restart detects address conflicts and serves the built app/API together with honest setup status.
- [ ] Interrupted jobs become retryable; saved sources, review and preferences survive restart.
- [ ] Chat/transcription/Notion/image/legacy failures affect only their capability; saved playback and manual reflection/work remain usable.
- [ ] API/origin/restart and real browser smoke journeys verify the single address, failure recovery, inline errors and no secret exposure.

## Approval checkpoint

The to-tickets skill requires review before publication: confirm the granularity and genuine blockers, and identify any remaining merge/split changes. The 40-ticket draft is retained only for traceability.

