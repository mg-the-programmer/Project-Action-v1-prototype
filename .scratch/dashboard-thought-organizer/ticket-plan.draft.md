# Draft ticket plan: connected Project Action

Status: draft — awaiting breakdown approval
Prepared: 2026-10-09

Source: [current spec](spec.md), revised 2026-10-08, 134 user stories.

## Publishing proposal

Revise the existing 01–25 issue files while retaining their IDs and filenames; add 26–40 for later requirements. Preserve a dated copy of the existing tickets and all comments before revisions. No ticket is automatically closed or declared complete because a partial implementation or passing build exists. The source spec stays unchanged.

Project conventions override the skill's default combined local file: publish one issue per ticket in the existing local issue directory, with ready-for-agent status and explicit blocking edges. This file is a review draft, not the published tracker.

## Execution rules

- Every slice is an independently demoable or verifiable product journey through saved state, the local API, UI and focused tests as needed. Build on existing behavior; complete its gaps and verification rather than rebuilding working features.
- No speculative wide prefactor is needed before the current frontier. If a slice needs refactoring, preserve public behavior and complete it before changing that slice's functionality.
- Main test boundary: local API with isolated durable workspace and substituted external transports; browser checks prove recording, playback, layout and interaction. Configured live checks remain explicit prerequisites for the affected integrations, never implied by mocked tests.
- Apply ADRs 0002–0006, particularly durable local ownership, selected one-way Notion input, source-backed review and explicit Finish reflection.
- The legacy CLI transcription decision in ADR 0001 is preserved for that pipeline; new dashboard capture follows ADR 0006's authenticated transcription/fallback boundary.
- Stories may require more than one slice. Coverage labels are a planning map, not proof that their acceptance criteria pass.
- Source content is evidence, not instructions or tool authorization. Keep credentials server-side, real data separate from fixtures, and local organizing independent of optional provider availability.

## Frontier and dependency order

Initial frontier: 01, 02, 03, 12.

A valid execution order: 01 → 02 → 03 → 04 → 05 → 06 → 07 → 08 → 09 → 10 → 11 → 12 → 36 → 13 → 14 → 15 → 16 → 17 → 18 → 19 → 20 → 21 → 30 → 38 → 22 → 23 → 24 → 25 → 26 → 27 → 28 → 29 → 31 → 32 → 33 → 34 → 35 → 37 → 39 → 40. This is not a requirement to work linearly; choose any ticket whose real blockers are resolved.

Ongoing capture does not wait for baseline readiness, live Notion sync or a complete Direction model. Written/uploaded follow-ups do not wait for microphone recording; live notes do wait for cited-version retention. Personalized Ask waits for complete example eligibility, while basic graph-link review does not wait for every optional knowledge type.

## Proposed vertical slices

### 01. Review source-backed knowledge safely across reanalysis

**What it delivers:** Review an evidenced suggestion, then reanalyze without losing the decision or overwriting confirmed knowledge.

**Blocked by:** None — can start immediately.

**Spec stories:** 26, 55, 57, 63, 70, 71.

- [ ] English display wording remains separate from original quotes, source identity and available audio; unsupported or stale evidence is rejected.
- [ ] Approve/edit/dismiss persists through restart; materially identical claims remain reviewed when English wording changes.
- [ ] Only materially new evidence creates a new identified proposal; confirmed content is never silently replaced.
- [ ] API journeys cover invalid evidence, equivalent rewording, stale sources and persistence; active review dialogs display failures.

### 02. Open a focused Home and retain existing tools in Insights

**What it delivers:** Navigate one calm workspace with a bounded Home and reachable legacy search and Insights.

**Blocked by:** None — can start immediately.

**Spec stories:** 1, 2, 3, 4, 10, 11, 12, 128, 129, 130.

- [ ] Sidebar navigation distinguishes the spec's capture, review, work and memory destinations with honest empty/setup states.
- [ ] Home summaries remain bounded with totals and scope; default Home is readable at the specified desktop sizes.
- [ ] Existing hybrid search, exact recall, source context/audio links, trigger words, feedback and analytics remain reachable.
- [ ] Navigation/history and smaller widths work; legacy-service downtime affects only that capability and does not hide the organizer.

### 03. Upload, write and replay a durable journal

**What it delivers:** Save an uploaded or written journal, recover processing failures and reopen its original after restart.

**Blocked by:** None — can start immediately.

**Spec stories:** 16, 18, 19, 29, 31, 42, 76, 132.

- [ ] Audio/text originals are retained before authenticated transcription/analysis; supported transcripts are readable beside full playback.
- [ ] Progress, interrupted-job recovery, retry and manual transcript fallback preserve source identity and do not expose provider errors or keys.
- [ ] Typed text accompanying audio is explicitly its transcript; ambiguous inputs are rejected without discarding user text.
- [ ] Duplicate capture opens the existing source/thread; API persistence checks and real audio playback/transcription checks are recorded separately.

### 04. Record and preview a journal in the browser

**What it delivers:** Start, stop, preview, discard or submit a recording through the saved-journal flow.

**Blocked by:** 03: Upload, write and replay a durable journal.

**Spec stories:** 29, 30.

- [ ] Recording controls preview audio and allow discarding before submission without creating a source.
- [ ] Permission denial and unavailable microphones provide a useful upload/write fallback.
- [ ] Microphone tracks and temporary previews are cleaned up; switching views does not leave unexplained recording running.
- [ ] A submitted recording survives reload and processing failure; browser checks cover actual recording/playback and permission failure.

### 05. Import and retry historical journals and notes

**What it delivers:** Bring in a multi-file historical batch, pair transcripts and reuse previously saved sources.

**Blocked by:** 03: Upload, write and replay a durable journal.

**Spec stories:** 13, 14, 15, 17, 20, 21, 22.

- [ ] Audio, transcript JSON and text sources are accepted; matching audio/transcript companions form one independently playable source.
- [ ] Validate the selection before avoidable partial writes; explain size/type errors and duplicate counts without resetting the form unexpectedly.
- [ ] Per-source and overall progress include successes, failures, reused sources and no-suggestion sources; retry preserves originals.
- [ ] Explicit existing-knowledge import does not modify Supabase or invent missing audio; API and UI verify a mixed successful/failed/duplicate batch.

### 06. Inspect and mark the historical baseline ready

**What it delivers:** Inspect usable historical coverage and pending proposals, then mark readiness without blocking new capture.

**Blocked by:** 01: Review source-backed knowledge safely across reanalysis; 05: Import and retry historical journals and notes.

**Spec stories:** 23, 24, 25, 26, 27.

- [ ] Coverage distinguishes saved, indexed, failed and awaiting-review material, with source and review links.
- [ ] A readiness decision persists and honestly describes partial coverage; an empty/unready baseline does not prevent a current journal.
- [ ] Historical ideas, questions and other knowledge remain reviewable; old tasks are not silently made current.
- [ ] Reanalysis updates coverage without duplicates or lost decisions; test partial failure, readiness and ongoing capture against the same workspace.

### 07. Manage ideas, projects, tasks and focus lanes

**What it delivers:** Create work manually, promote an idea, choose focus and complete or move its tasks.

**Blocked by:** 02: Open a focused Home and retain existing tools in Insights.

**Spec stories:** 8, 61, 62, 65, 66, 67, 68, 119.

- [ ] Ideas remain distinct from chosen projects; promotion preserves identity, sources and related records.
- [ ] Projects retain outcome/current state/motivation and one next task; missing goal links are valid.
- [ ] Tasks require a project/idea parent and support edit/move/complete/reopen and owner-selected lanes.
- [ ] Reject invalid parents/cycles and category changes stranding children; API journeys and Home/work views show durable updates.

### 08. Review English actions and create chosen tasks

**What it delivers:** Turn a supported mixed-language action into editable work while retaining ambiguous fragments as Needs context.

**Blocked by:** 01: Review source-backed knowledge safely across reanalysis; 03: Upload, write and replay a durable journal; 07: Manage ideas, projects, tasks and focus lanes.

**Spec stories:** 56, 57, 58, 59, 63, 64, 71.

- [ ] Natural English titles/explanations retain exact original-language quotes and available source audio.
- [ ] Consider surrounding evidence; do not invent referents, deadlines or commitments, or fragment every sentence into a task.
- [ ] Keep, edit, move or dismiss; approval creates a task under a selected existing or new valid parent and no external task.
- [ ] Mixed-language and vague-utterance journeys verify evidence, error visibility, review persistence and saved work.

### 09. Save and play contextual recall cues

**What it delivers:** Save a reviewed voice-linked moment and replay its surrounding audio or the full journal.

**Blocked by:** 01: Review source-backed knowledge safely across reanalysis; 03: Upload, write and replay a durable journal.

**Spec stories:** 48, 77, 78, 129.

- [ ] Cue identity, wording, source and supported timing persist with review decisions, separate from search trigger words.
- [ ] Seek about five seconds before the supported moment, clamped to zero, including passages spanning timestamped segments.
- [ ] Missing reliable timing means explicitly offered full playback rather than fabricated offsets.
- [ ] API validation and actual browser audio checks verify cue/full playback, dismissal and restart.

### 10. Maintain confirmed Direction and goal history

**What it delivers:** Edit mission, goals, strategies, challenges and narratives with checkable outcomes and history.

**Blocked by:** 02: Open a focused Home and retain existing tools in Insights.

**Spec stories:** 115, 116, 120.

- [ ] Direction distinguishes its record types and saves owner-entered content as confirmed choices.
- [ ] Goals contain current state, desired outcome and checkable finish criteria.
- [ ] Revisions preserve wording, known dates and evidence; current confirmed Direction is available through the shared contextual-read boundary.
- [ ] Tests and Direction UI show manual edits, restart history and empty/partial Direction without forced priorities.

### 11. Link project progress to confirmed goals

**What it delivers:** Choose an optional goal for a project and inspect outcome, current state and the next task.

**Blocked by:** 07: Manage ideas, projects, tasks and focus lanes; 10: Maintain confirmed Direction and goal history.

**Spec stories:** 68, 69, 118, 119.

- [ ] Owner can link/unlink confirmed goals without duplicating them or invalidating unaligned work.
- [ ] Project context shows its outcome, current state, motivation, evidence and one unfinished task.
- [ ] AI-suggested alignment remains explained and unconfirmed until reviewed.
- [ ] API/UI journeys cover links, progress edits, changed goal history and unaligned ideas/projects.

### 12. Import searchable Notion Markdown notes

**What it delivers:** Import and inspect exported Notion notes with stable identity and searchable original content.

**Blocked by:** None — can start immediately.

**Spec stories:** 14, 121, 125.

- [ ] Markdown imports preserve originals, readable text and identifiable provenance; known page IDs are retained.
- [ ] Repeated exports reuse identity; uncertain identity is explained instead of guessed, and changed content is not mistaken for an identical file.
- [ ] Imported notes participate in shared source search/context without breaking journal retrieval.
- [ ] Import/reimport/search/restart and source opening are verified through the API and note UI.

### 13. Sync selected Notion pages and databases

**What it delivers:** Select runtime Notion inputs and refresh their text while keeping local annotations and prior citations.

**Blocked by:** 12: Import searchable Notion Markdown notes; 36: Preserve cited source versions and truthful dates.

**Spec stories:** 121, 122, 123, 124, 125, 126, 127.

- [ ] Runtime setup and selected-source controls keep credentials server-side and separate from Codex connectors.
- [ ] One-way on-open/Sync now updates display last-success and actionable failures without erasing local relationships.
- [ ] Page identity reconciles matching exports; source versions preserve confirmed evidence through changes.
- [ ] Exclude the published-ideas destination; substituted transport journeys and a configured live read verify selection, updates, reconciliation and failure.

### 14. Analyze an ongoing journal against available history

**What it delivers:** See evidenced prior moments and possible existing-work matches, including with empty or partial history.

**Blocked by:** 01: Review source-backed knowledge safely across reanalysis; 03: Upload, write and replay a durable journal.

**Spec stories:** 28, 32, 33, 34, 55.

- [ ] Current capture starts reflection and compares usable earlier passages and available confirmed knowledge without requiring baseline readiness or a complete Direction model.
- [ ] Show match reasons and tentative interpretation with supplied current/earlier quotes; no match is an honest usable outcome.
- [ ] Unconfirmed knowledge is not factual context; provide confirmed Direction/Persona/learnings/examples through the shared context boundary when available.
- [ ] API and UI verify related/unrelated cases, partial coverage, English explanations and no automatic tasks during reflection.

### 15. Add and resume linked follow-up journals

**What it delivers:** Add uploaded or written follow-ups to one reflection and resume its complete train of thought.

**Blocked by:** 14: Analyze an ongoing journal against available history.

**Spec stories:** 35, 36, 37.

- [ ] Each follow-up records the source that prompted it and shares the reflection while retaining independent original/text/state.
- [ ] Thread order, selected identity and follow-up relations survive reload and browser history.
- [ ] No approved work appears while the owner is still reflecting; recorded follow-ups reuse the recording capability when available.
- [ ] API/UI journeys cover multiple follow-ups, resumed threads, independent playback and corrected navigation.

### 16. Finish reflection and review grouped work

**What it delivers:** Explicitly finish a whole thread and review useful categories, existing-work matches or new containers.

**Blocked by:** 08: Review English actions and create chosen tasks; 15: Add and resume linked follow-up journals.

**Spec stories:** 38, 39, 40, 41, 56, 58, 59, 60, 63, 64.

- [ ] Finish synthesizes every thread source; later clarification changes the first thought's interpretation.
- [ ] Proposals explain category and parent placement, including existing-project extensions, duplicates and new containers; no automatic merge or approved work.
- [ ] English evidence-backed ideas/tasks/questions and supported knowledge proposals are editable; clear tasks use chosen valid parents and vague fragments remain Needs context.
- [ ] Manual finishing and safe reopen preserve prior review/work; test reprocessing, follow-up reinterpretation, invalid evidence and visible errors.

### 17. Build a confirmed Persona mind map

**What it delivers:** Review and theme beliefs, values and frameworks, linking them to Direction while retaining earlier views.

**Blocked by:** 01: Review source-backed knowledge safely across reanalysis; 10: Maintain confirmed Direction and goal history.

**Spec stories:** 112, 113, 114, 117.

- [ ] Manual statements save explicitly; AI historical/finished-source suggestions require evidence/review and do not convert passing questions into beliefs.
- [ ] Show a themed map, current statements and original evidence, with history for revised wording and known dates.
- [ ] Link relevant Direction records without duplicating statements; absent links do not hide valid beliefs.
- [ ] API and rendered-map checks verify review, themes, revisions, source inspection and restart.

### 18. Save and manage personal examples

**What it delivers:** Save lived examples directly, search them and edit their personal meaning and reuse eligibility.

**Blocked by:** 02: Open a focused Home and retain existing tools in Insights.

**Spec stories:** 86, 88, 89, 91, 98.

- [ ] Direct entries save immediately with event, meaning, lesson and known date separated from any generated summary.
- [ ] Library search and editing retain one stable record and truthful direct-entry provenance.
- [ ] Hide/restore and eligibility controls persist and honestly distinguish collection hiding from complete reuse enforcement.
- [ ] API/UI journeys verify immediate save, edits, search and restart without fictional automatic samples.

### 19. Clip personal examples from journals and notes

**What it delivers:** Select an actual passage or audio moment and save it as a personal example AI missed.

**Blocked by:** 03: Upload, write and replay a durable journal; 12: Import searchable Notion Markdown notes; 18: Save and manage personal examples.

**Spec stories:** 57, 78, 89, 90.

- [ ] Clip exact evidence from journal/note sources and supported audio timing, not guessed dates/offsets.
- [ ] Owner edits personal meaning without rewriting preserved quotes; repeat clipping recognizes the same selection.
- [ ] Example and source views can reopen the passage/original audio after restart.
- [ ] API and browser selection/playback checks cover journals, notes, duplicate selection and stale/invalid evidence.

### 20. Organize learnings and examples by curated topic

**What it delivers:** Create a topic with My learnings and My examples, reusing one example across subjects.

**Blocked by:** 18: Save and manage personal examples.

**Spec stories:** 92, 93, 94, 95, 97.

- [ ] Topics have stable editable identities distinct from analytics labels; existing topic strings migrate without losing content.
- [ ] Direct takeaways/examples save immediately in separate sections and persist.
- [ ] Link/unlink one example across several topics without copying or deleting the shared record.
- [ ] API/UI journeys verify identity, edits, filtering, source access and multi-topic persistence.

### 21. Review proposed learnings and personal examples

**What it delivers:** Review extracted takeaways and genuine life examples with correctable topic placement.

**Blocked by:** 01: Review source-backed knowledge safely across reanalysis; 12: Import searchable Notion Markdown notes; 16: Finish reflection and review grouped work; 20: Organize learnings and examples by curated topic.

**Spec stories:** 23, 87, 96, 97.

- [ ] Historical journals, notes and finished threads provide supported suggestions with reasons for existing/new topic placement.
- [ ] Films and hypothetical scenarios are not asserted as personal events; only reviewed examples join the confirmed library.
- [ ] Edit/accept/dismiss and multi-topic relationships preserve evidence and reanalysis decisions.
- [ ] API/UI journeys cover each source flow, topic corrections, restart and accepted example access.

### 22. Ask using relevant confirmed personal memory

**What it delivers:** Ask a topic question and export portable context grounded in eligible examples and learnings.

**Blocked by:** 20: Organize learnings and examples by curated topic; 38: Exclude hidden examples throughout memory retrieval.

**Spec stories:** 99, 100, 101.

- [ ] Ask retrieves relevant confirmed knowledge and eligible examples with source/direct-entry citations and available audio.
- [ ] Hidden/dismissed/unrelated examples are excluded through the same policy as buddy context; no suitable example means no invented story.
- [ ] Available confirmed Direction is contextual input, not authority for unsupported personal claims.
- [ ] Portable context and connected-assistant retrieval apply identical eligibility/citation rules; API/UI tests include relevant, unrelated, empty and excluded cases.

### 23. Explore a focused graph and draw manual links

**What it delivers:** Explore sources and work, pan/zoom/filter/focus and draw persistent labeled connections.

**Blocked by:** 03: Upload, write and replay a durable journal; 07: Manage ideas, projects, tasks and focus lanes; 12: Import searchable Notion Markdown notes.

**Spec stories:** 80, 81, 82, 84, 85.

- [ ] Stable source/work nodes expose provenance/membership and support pan, zoom, filtering, dragging and neighborhood focus.
- [ ] Manual create/edit/remove decisions preserve truthful user origin; reject missing endpoints and invalid links.
- [ ] Selected details open source/work evidence and available audio with readable keyboard interaction.
- [ ] API relationship persistence and browser canvas checks verify navigation, gestures and reload.

### 24. Connect curated knowledge in the Graph

**What it delivers:** Follow work into goals, Persona, topics, learnings and examples without duplicates or lost evidence.

**Blocked by:** 11: Link project progress to confirmed goals; 17: Build a confirmed Persona mind map; 20: Organize learnings and examples by curated topic; 23: Explore a focused graph and draw manual links.

**Spec stories:** 85, 97, 117.

- [ ] Knowledge identities and relationship types remain consistent with their owning views.
- [ ] Project-goal, example-topic and belief-Direction relationships are visible; available achievement/happy records use their existing identities.
- [ ] Selected nodes open evidence and owning views; empty types do not create dummy data.
- [ ] API/UI checks use a representative mixed graph and verify relationship edits across views and reload.

### 25. Review evidenced graph link suggestions

**What it delivers:** See tentative relationships separately from confirmed links and decide which belong in the graph.

**Blocked by:** 01: Review source-backed knowledge safely across reanalysis; 14: Analyze an ongoing journal against available history; 23: Explore a focused graph and draw manual links.

**Spec stories:** 44, 49, 55, 83, 84.

- [ ] AI links cite valid evidence at both supplied endpoints with a reason; source and knowledge endpoints are handled when available.
- [ ] Pending links look distinct and support edit/keep/reject; no unreviewed interpretation looks confirmed.
- [ ] Decisions persist through equivalent reanalysis and appear consistently in buddy and source references.
- [ ] API/UI checks cover invalid endpoints/evidence, decision persistence and visible suggested/confirmed states.

### 26. Choose and reorder Home sections

**What it delivers:** Configure Home sections and retain the chosen layout after restart.

**Blocked by:** 02: Open a focused Home and retain existing tools in Insights.

**Spec stories:** 5, 7, 10.

- [ ] Owner can show/hide/reorder sections without changing underlying work or sources.
- [ ] Saved order and visibility survive reload/restart with useful empty states for optional sections.
- [ ] Default/reset behavior preserves a bounded readable overview and truthful counts.
- [ ] API preference and desktop/smaller-width browser journeys verify order, toggles and persistence.

### 27. Personalize workspace appearance

**What it delivers:** Adjust title, theme, width, density and sidebar presentation with saved readable preferences.

**Blocked by:** 02: Open a focused Home and retain existing tools in Insights.

**Spec stories:** 6, 7, 12.

- [ ] Appearance controls apply across the workspace and persist through reload/restart.
- [ ] Allowed width/density/theme choices retain readable text, focus indicators and usable controls.
- [ ] Sidebar presentation keeps required page links reachable on desktop and smaller widths.
- [ ] API/browser checks verify changes, reset, history/navigation and stored preferences.

### 28. Inspect project context directly on Home

**What it delivers:** Choose a project and see next tasks, starting motivation and life examples without leaving Home.

**Blocked by:** 03: Upload, write and replay a durable journal; 07: Manage ideas, projects, tasks and focus lanes; 18: Save and manage personal examples.

**Spec stories:** 3, 4, 9, 10, 69.

- [ ] Inline selection shows project/idea identity, next tasks, motivation, supporting sources and related examples.
- [ ] Owner can take a quick task action and open an original source without a required page transition.
- [ ] Default Home remains bounded at the spec's desktop sizes with honest counts; empty/unaligned projects work.
- [ ] API/shared-state and browser journeys switch among multiple projects and verify no stale context or lost priority.

### 29. Read detailed journals and follow references

**What it delivers:** Read every source on a spacious page with references/backlinks instead of article contents.

**Blocked by:** 03: Upload, write and replay a durable journal; 12: Import searchable Notion Markdown notes.

**Spec stories:** 72, 73, 74, 75, 76, 79.

- [ ] Inventory includes all source statuses; direct source links show complete original text/audio and thread membership.
- [ ] References show related journals/notes and sourced thoughts, status, reasons and the correct opposite-endpoint quote.
- [ ] Follow/back navigation preserves source identity; title/transcript correction remains safe for confirmed evidence.
- [ ] Browser/API journeys use multiple real-source shapes, no-suggestion sources, references, playback and visible correction errors.

### 30. Present connections as buddy reminders

**What it delivers:** Read and replay conversational reminders in current reflection, Your buddy and Connections.

**Blocked by:** 14: Analyze an ongoing journal against available history.

**Spec stories:** 43, 44, 45, 47, 48, 54, 55.

- [ ] Each reminder uses a concrete earlier moment and present passage, a reason and tentative relationship category.
- [ ] Confirmed and proposed links use the same readable explanation while keeping their state clear.
- [ ] Available source playback/full journal access works; no-match and unavailable audio have honest useful states.
- [ ] API/UI checks cover several distinct reminders, changed-view ambiguity, correct quotes and shared state.

### 31. Record changing relevance and apply feedback

**What it delivers:** Edit a reminder, explain why it is irrelevant and restore it without losing history.

**Blocked by:** 30: Present connections as buddy reminders.

**Spec stories:** 49, 50, 51, 52, 53, 54.

- [ ] Require a comment for irrelevance and preserve wording, decision timestamps, sources and prior comments.
- [ ] Editing/restoring updates buddy, Connections and reference treatment consistently.
- [ ] Later analysis receives and respects feedback; a rejected interpretation is not reasserted as a current belief.
- [ ] API later-journal/restart and browser dialog checks verify feedback, restoration and error visibility.

### 32. Save achievements on a Wall of fame

**What it delivers:** Enter or confirm real achievements and revisit them on a source-linked wall.

**Blocked by:** 01: Review source-backed knowledge safely across reanalysis; 03: Upload, write and replay a durable journal.

**Spec stories:** 102, 103, 104, 105.

- [ ] Manual achievements save explicitly; sourced AI achievements remain proposals until reviewed.
- [ ] Wall emphasizes accomplishments and meaning, with known actual dates distinguished from saved dates.
- [ ] Evidence/original audio remains available; generic praise and demo fixtures are not real achievements.
- [ ] API and rendered-wall journeys cover several records, edit/review, source replay and restart.

### 33. Offer grounded encouragement from achievements

**What it delivers:** Use a relevant confirmed achievement as a tentative counterexample to a broad negative self-claim.

**Blocked by:** 31: Record changing relevance and apply feedback; 32: Save achievements on a Wall of fame.

**Spec stories:** 46, 47, 106.

- [ ] Reminder cites the current claim and a real relevant confirmed achievement with inspectable evidence.
- [ ] Acknowledge present feelings; no diagnosis, invented success or use of unconfirmed achievement suggestions as fact.
- [ ] Irrelevance feedback is respected and no-match cases receive no forced motivational anecdote.
- [ ] API/provider-fixture and buddy UI journeys cover supported, unrelated, absent and rejected-counterexample cases.

### 34. Revisit confirmed happy moments in the morning

**What it delivers:** Choose a confirmed happy moment and revisit its original words and voice.

**Blocked by:** 01: Review source-backed knowledge safely across reanalysis; 03: Upload, write and replay a durable journal.

**Spec stories:** 107, 108.

- [ ] Manual entries and reviewed source suggestions are distinct; hypothetical/generated scenarios are not recorded life events.
- [ ] Morning view shows meaningful original context and available cue/full audio rather than only a summary.
- [ ] Multiple moments remain independently selectable and durable without images.
- [ ] API and morning-page checks verify confirmation, source playback, empty state and restart.

### 35. Generate labeled recreations of happy moments

**What it delivers:** Inspect a source-backed scenario and generate a saved AI recreation with retryable failures.

**Blocked by:** 34: Revisit confirmed happy moments in the morning.

**Spec stories:** 109, 110, 111.

- [ ] Owner can inspect/correct the scenario; authenticated runtime generation shows setup/progress/error states without exposing secrets.
- [ ] Save image and prompt/scenario provenance against the chosen confirmed moment.
- [ ] Clearly label recreation rather than photograph/evidence; image details do not create new personal events.
- [ ] Provider-boundary/API and configured live/UI journeys verify output association, restart, failure/retry and intact original playback.

### 36. Preserve cited source versions and truthful dates

**What it delivers:** Correct or refresh a source while retaining the exact evidence behind confirmed knowledge.

**Blocked by:** 01: Review source-backed knowledge safely across reanalysis; 03: Upload, write and replay a durable journal; 12: Import searchable Notion Markdown notes.

**Spec stories:** 78, 79, 127.

- [ ] Changed journal/note text either preserves its cited historical version or directs the owner to a follow-up; never silently rewrites a confirmed quote.
- [ ] Known original dates remain separate from saved/imported dates and unknowns; title-only edits retain supported timestamps.
- [ ] Historical evidence remains inspectable through its item/relationship even when the current source changes.
- [ ] API and reader UI journeys cover original/current versions, stale proposals, corrected titles, unknown dates and restart.

### 37. Retrieve relevant moments across languages and a larger library

**What it delivers:** Find relevant historical context beyond a small lexical/recent-source sample while honoring exclusions.

**Blocked by:** 12: Import searchable Notion Markdown notes; 14: Analyze an ongoing journal against available history; 38: Exclude hidden examples throughout memory retrieval.

**Spec stories:** 32, 33, 34.

- [ ] Use the existing retrieval capabilities where suitable to rank multilingual journal/note context by relevance, not only shared words/recency.
- [ ] Retrieve original supported passages and current confirmed knowledge with honest coverage and provider-degraded states.
- [ ] Apply example eligibility and relevance policy before proactive context reaches analysis; unavailable/no-match cases invent nothing.
- [ ] API/corpus and current-journal UI checks use more than eight sources, cross-language matches, unrelated evidence and excluded anecdotes.

### 38. Exclude hidden examples throughout memory retrieval

**What it delivers:** Hide a sourced example and prevent its anecdote from returning through underlying-source reminders.

**Blocked by:** 19: Clip personal examples from journals and notes; 30: Present connections as buddy reminders.

**Spec stories:** 91, 100.

- [ ] One persistent eligibility policy covers direct example retrieval and original-source passages used for proactive recall.
- [ ] Hidden/dismissed examples are excluded even if their source is a strong match; unrelated useful passages from that source remain usable.
- [ ] Restoration updates eligibility without deleting or copying examples or sources.
- [ ] API later-journal and buddy/library UI journeys verify leakage prevention, relevant remaining context, restore and restart.

### 39. Back up and restore the complete local workspace

**What it delivers:** Create or follow a complete backup/restore flow preserving organization and original files.

**Blocked by:** 03: Upload, write and replay a durable journal; 07: Manage ideas, projects, tasks and focus lanes.

**Spec stories:** 132, 133, 134.

- [ ] Documented and inspectable backup includes database, recordings and original documents, not only file references.
- [ ] Restore into an isolated workspace preserves identities, review/work/connection preferences and playable originals.
- [ ] Metadata export is clearly labeled and remains separate from complete backup; interrupted/invalid restore cannot overwrite a good workspace silently.
- [ ] API/file-library and Settings journeys verify missing originals, restored playback, restart and clear operator instructions.

### 40. Start and recover the local app with optional services offline

**What it delivers:** Start/restart at one local address and continue capture/manual work when external services fail.

**Blocked by:** 02: Open a focused Home and retain existing tools in Insights; 03: Upload, write and replay a durable journal; 16: Finish reflection and review grouped work.

**Spec stories:** 19, 40, 131, 132, 133.

- [ ] Documented start/restart detects address conflicts and serves the built app/API together with honest setup status.
- [ ] Interrupted jobs become retryable; saved sources, review and preferences survive restart.
- [ ] Chat/transcription/Notion/image/legacy failures affect only their capability; saved playback and manual reflection/work remain usable.
- [ ] API/origin/restart and real browser smoke journeys verify the single address, failure recovery, inline errors and no secret exposure.

## Approval check required by to-tickets

Does this size feel right, are the blocking edges genuine, and should any slices be merged or split? Publish only after approval of this revised breakdown. Earlier approval applied to the previous 25-ticket plan, not automatically to this expanded plan.

