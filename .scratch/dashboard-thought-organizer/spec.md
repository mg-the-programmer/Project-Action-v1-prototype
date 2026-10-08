# Spec: Project Action — connected thought organizer and personal memory

Status: ready-for-agent
Revised: 2026-10-08

## Problem Statement

I have many thoughts, ideas and tasks in my head. I record or note them, but they do not become a connected picture of what I already know or what I have started. A new thought might extend an existing project, repeat an idea, raise a question or deserve a new project. I need to recognize that relationship before adding another disconnected task.

Small generic action cards, mixed-language fragments, complex layouts and separate previews make this harder. I need a calm overview of what needs categorizing and prioritizing, without scrolling through every note or changing pages just for a quick understanding.

My own examples and memories are the important difference from an ordinary ChatGPT session. An experience I described or a real achievement can make an insight meaningful. I want to replay my voice journal and return to the feeling behind it. I also need to mark an old interpretation irrelevant with an explanation, because beliefs and priorities change.

The application must connect capture, reflection, organization and chosen work. Older journals and notes build the knowledge base. Current journals use that history, with a buddy reminding me of relevant moments and room for another journal before I decide what becomes work.

This spec extends the personal knowledge base and replaces the earlier dashboard specification. Existing retrieval, source context and analytics remain relevant. ADR 0006 supersedes the earlier Supabase-only assumption for new local organizer data. Requirements below describe the target product, not a claim that all of them are implemented.

## Solution

One durable local application with minimal Notion-inspired pages, consistent sidebar navigation and an Obsidian-inspired Graph. Its organizing structure is:

- **Direction and Persona:** chosen direction and confirmed beliefs, values and frameworks.
- **Projects and ideas:** committed outcomes and exploratory possibilities, with tasks beneath the work they advance.
- **Learnings, open questions and personal examples:** understood lessons, unresolved questions and meaningful lived experiences.
- **Journals and notes:** original evidence, independently readable and replayable.
- **Connections:** reviewed relationships shown as buddy reminders and in the Graph.

These are related views of one workspace, not separate copies of sources. One journal may support several ideas; one example may illustrate several learning topics.

The primary flow is **historical import → processing → review → organized knowledge → current journal with buddy context → linked follow-ups → Finish reflection → reviewed projects and tasks**.

Home gives a bounded overview of review needs, active work and user-controlled Now / Next / Later. A project selector or equivalent inline control shows next tasks, why that project started, source moments and personal examples without requiring a page transition for a quick check. The owner chooses which Home sections appear and how the workspace looks.

AI titles, explanations and actionable wording are natural English. Original Tamil, Tanglish or other language remains unchanged in quotations, transcripts and recordings. Recall cues play shortly before supported moments; full-journal playback remains available.

The buddy speaks conversationally: “Hey, remember this moment?” It explains connections with actual earlier passages. It may offer a supported achievement against an overbroad negative self-judgment without dismissing the present feeling or inventing praise. The owner can confirm, edit or mark reminders irrelevant with retained comments.

A **Wall of fame** collects confirmed achievements. **Happy mornings** revisits real happy moments through original voice and clearly labeled AI recreations of their journal scenarios. **Learnings** stores takeaways and the examples the owner gives themselves by topic. **Direction** adopts the requested TELOS philosophy through confirmed mission, goals, strategies, challenges and narratives, linked to Persona.

## User Stories

### Home and coherent navigation

1. As the owner, I want consistent sidebar page links, so that I understand where capture, review, work and memory belong.
2. As the owner, I want a minimal Home, so that the interface reduces rather than adds to thought overload.
3. As the owner, I want a compact overview of review, processing problems, projects and next actions, so that I understand what is happening at a glance.
4. As the owner, I want bounded summaries on the default desktop Home, so that a large library does not force scrolling for a quick overview.
5. As the owner, I want to show, hide and reorder Home sections, so that I choose useful widgets.
6. As the owner, I want configurable title, theme, width, density and sidebar, so that the workspace suits me.
7. As the owner, I want preferences saved across restarts, so that customization persists.
8. As the owner, I want to control Now / Next / Later, so that AI does not determine my priorities.
9. As the owner, I want inline project selection with tasks, starting context and examples, so that quick inspection does not require changing pages.
10. As the owner, I want summary counts and visible scope, so that I do not mistake a selection for my entire library.
11. As the owner, I want Insights separate from Home, so that analytics do not crowd daily planning.
12. As the owner, I want usable smaller-screen navigation, so that resizing does not block the flow.

### Historical journal batches

13. As the owner, I want a dedicated historical import page, so that I build old context separately from new reflection.
14. As the owner, I want audio, transcript JSON, text and Notion Markdown import, so that my existing material joins one workspace.
15. As the owner, I want matching audio and transcript paired as one source, so that reading and playback stay together.
16. As the owner, I want originals saved before processing, so that provider failure cannot lose them.
17. As the owner, I want per-source and batch progress, so that queued, processing, ready and failed sources are clear.
18. As the owner, I want actionable failures with retry and transcript correction, so that recovery does not require repeating the whole import.
19. As the owner, I want interrupted processing recognized after restart, so that a source does not appear to process forever.
20. As the owner, I want identical imports recognized, so that originals and reviewed knowledge are not duplicated.
21. As the owner, I want unsupported selections validated before avoidable partial import, so that one file does not strand others.
22. As the owner, I want explicit import of previously ingested knowledge, so that earlier work remains useful.
23. As the owner, I want proposed projects, ideas, learnings, questions, examples and connections, so that history gains structure.
24. As the owner, I want baseline coverage, failure and review counts, so that I know what context is actually available.
25. As the owner, I want baseline readiness without a hard gate on new capture, so that an empty or partial library still works.
26. As the owner, I want reanalysis to preserve decisions, so that dismissed material does not refill the inbox.
27. As the owner, I want old tasks reviewed rather than automatically made current, so that historical intentions do not become today's commitments.

### Current journals and reflection threads

28. As the owner, I want a separate New journal entry point, so that ongoing reflection is distinct from bootstrap.
29. As the owner, I want upload, recording or written capture, so that I use the form convenient now.
30. As the owner, I want recording preview and discard controls, so that I control what enters the library.
31. As the owner, I want original language preserved, so that analysis does not replace my expression.
32. As the owner, I want relevant older sources and confirmed knowledge considered, so that new thoughts connect to actual history.
33. As the owner, I want capture to work without a prior match, so that the app does not force connections.
34. As the owner, I want possible existing-project and idea matches while reflecting, so that I recognize continuation before creating duplicate work.
35. As the owner, I want a follow-up journal prompted by a reminder, so that I continue while the feeling is present.
36. As the owner, I want linked follow-ups with independent originals, so that synthesis understands the whole thread.
37. As the owner, I want to resume a reflection after returning, so that I continue where I stopped.
38. As the owner, I want explicit Finish reflection before work synthesis, so that unfinished explanation is not treated as commitment.
39. As the owner, I want every follow-up considered when finishing, so that clarification changes organization.
40. As the owner, I want manual finishing when AI fails, so that availability does not block work.
41. As the owner, I want reopening without erasing approved work, so that later thoughts extend the thread safely.
42. As the owner, I want duplicates to lead to the existing source or thread, so that an apparently empty successful upload is understandable.

### Buddy reminders and changing thinking

43. As the owner, I want conversational reminders of concrete moments, so that connections feel personal rather than generic.
44. As the owner, I want current and earlier passages with a connection reason, so that I judge relevance.
45. As the owner, I want repetition, development, unresolved questions and changed views distinguished, so that similarity is not mistaken for agreement.
46. As the owner, I want a supported achievement offered against a broad negative self-claim, so that history provides a grounded counterexample.
47. As the owner, I want encouragement to acknowledge my present feeling, so that the buddy does not argue away my experience.
48. As the owner, I want playback from the earlier reminder, so that I revisit its voice and context.
49. As the owner, I want to keep or edit relationships, so that saved interpretations are mine.
50. As the owner, I want irrelevant reminders marked with an explanation, so that changed views and mistakes are recorded.
51. As the owner, I want comments and decisions retained, so that irrelevance does not erase originals.
52. As the owner, I want feedback applied to later reminders, so that rejected interpretations do not return as current beliefs.
53. As the owner, I want restoration with history, so that I can reconsider.
54. As the owner, I want buddy-style explanations in confirmed Connections, so that they stay understandable after review.
55. As the owner, I want suggested and confirmed claims distinguished, so that repetition cannot turn an inference into fact.

### Review and chosen work

56. As the owner, I want substantial English titles and explanations, so that I understand suggestions without reconstructing the transcript.
57. As the owner, I want original quotations and audio beside suggestions, so that I verify them.
58. As the owner, I want unresolved “test it” fragments in Needs context, so that the app does not invent an action.
59. As the owner, I want meaningful grouping, so that every sentence does not become a generic card.
60. As the owner, I want existing-work, duplicate and new-container proposals explained, so that I correct structure before accepting.
61. As the owner, I want ideas distinct from projects, so that exploration is not commitment.
62. As the owner, I want idea-to-project promotion, so that chosen work retains earlier exploration.
63. As the owner, I want approve, edit, move and dismiss controls, so that the workspace reflects my decisions.
64. As the owner, I want an accepted action under a selected project or idea, so that it becomes usable work.
65. As the owner, I want manual project, idea and task editing, so that unrecorded thoughts have a place.
66. As the owner, I want task movement and focus lanes, so that organization changes with my plan.
67. As the owner, I want task completion and reopening, so that progress and reconsideration are represented.
68. As the owner, I want project outcome, current state and one next task, so that activity connects to progress.
69. As the owner, I want project motivation and life examples retained, so that I revisit why it started.
70. As the owner, I want decisions preserved after restart and reanalysis, so that reviewed material stays reviewed.
71. As the owner, I want errors visible in the active form or dialog, so that failed saves do not appear unresponsive.

### Reading, references and Graph

72. As the owner, I want all saved journals and notes listed, so that sources remain findable independently of extraction.
73. As the owner, I want spacious Notion-inspired source pages, so that complete journals are comfortable to read.
74. As the owner, I want a References sidebar rather than article contents, so that reading leads to connected sources and thoughts.
75. As the owner, I want backlinks and relationship explanations, so that references are understandable.
76. As the owner, I want full originals even without useful analysis, so that every source remains meaningful.
77. As the owner, I want contextual recall playback and full audio, so that moments are not detached phrases.
78. As the owner, I want unknown event dates and offsets identified, so that import times and guessed timing do not look original.
79. As the owner, I want corrections without rewriting confirmed evidence, so that interpretations remain traceable.
80. As the owner, I want an Obsidian-inspired Graph, so that I explore relationships spatially.
81. As the owner, I want filtering, zoom, pan and focus, so that larger graphs stay usable.
82. As the owner, I want movable nodes and selected details, so that I arrange and inspect evidence.
83. As the owner, I want suggestions visually distinct from confirmed links, so that AI guesses do not look settled.
84. As the owner, I want manual labeled link creation and editing, so that connections are not limited to AI.
85. As the owner, I want source, membership, topic and Direction links visible, so that views form one connected structure.

### Examples, learnings and personalized answers

86. As the owner, I want editable real life examples, so that explanations can connect to lived experience.
87. As the owner, I want suggested examples reviewed, so that films and hypothetical scenarios are not mistaken for my life.
88. As the owner, I want direct examples saved immediately, so that my own memories do not await AI approval.
89. As the owner, I want event, meaning, lesson and source retained, so that an example exceeds a generic label.
90. As the owner, I want source passage or audio clipping, so that I preserve examples AI missed.
91. As the owner, I want editing, hiding, restoration and reuse eligibility, so that I control which memories enter assistance.
92. As the owner, I want curated learning topics, so that each subject has a home.
93. As the owner, I want My learnings and My examples separated, so that takeaways stay beside experiences.
94. As the owner, I want every example under a topic saved, so that none are lost between sessions.
95. As the owner, I want one example in multiple topics without copies, so that one experience illustrates several lessons.
96. As the owner, I want correctable topic suggestions, so that categorization respects my understanding.
97. As the owner, I want example and learning links to work, beliefs and sources, so that I find them through related thoughts.
98. As the owner, I want example search, so that I revisit memories directly.
99. As the owner, I want answers with relevant confirmed learnings and examples with citations, so that responses connect to my life.
100. As the owner, I want hidden, dismissed and unrelated examples excluded from answers and context, so that memories are not forced into responses.
101. As the owner, I want an honest no-example response, so that the tool never invents a personal story.

### Wall of fame and Happy mornings

102. As the owner, I want achievements separate from tasks, so that meaningful progress exceeds checklist completion.
103. As the owner, I want a Wall of fame, so that accomplishments are memorable and easy to revisit.
104. As the owner, I want achievement evidence and audio, so that encouragement comes from actual history.
105. As the owner, I want manual achievement editing, so that unrecorded accomplishments can be included.
106. As the owner, I want relevant confirmed achievements in buddy responses, so that encouragement is personal.
107. As the owner, I want confirmed happy moments on a morning page, so that I start the day by revisiting something good.
108. As the owner, I want original words and voice for those moments, so that the experience exceeds a paraphrase.
109. As the owner, I want AI recreations of journal scenarios, so that visuals help me relive moments.
110. As the owner, I want scenario correction and explicit recreation labeling, so that imagined detail is not mistaken for a photograph or evidence.
111. As the owner, I want generation failure to preserve the original and offer retry, so that happiness recall does not depend on images.

### Persona and Direction

112. As the owner, I want a themed Persona mind map, so that beliefs, values and frameworks are organized.
113. As the owner, I want inferred Persona reviewed, so that passing questions do not become beliefs.
114. As the owner, I want belief revision history and sources, so that evolution is preserved.
115. As the owner, I want confirmed mission, goals, strategies, challenges and narratives in Direction, so that work connects to where I am going.
116. As the owner, I want goal current state, desired outcome and checkable finish criteria, so that progress is distinguishable from activity.
117. As the owner, I want Persona linked into Direction without duplicates, so that values and goals stay connected.
118. As the owner, I want alignment suggestions explained and confirmed, so that AI does not declare my purpose.
119. As the owner, I want unaligned exploration to remain valid, so that uncertain interests are not forced into a false hierarchy.
120. As the owner, I want dated Direction history, so that changed priorities are understandable.

### Notion, preserved tools and local operation

121. As the owner, I want Markdown import and selected live Notion reads, so that exported and ongoing notes join one knowledge base.
122. As the owner, I want one-way updates with Notion authoritative for text, so that competing note versions are avoided.
123. As the owner, I want sync on open and Sync now, so that notes refresh without a permanent background service.
124. As the owner, I want last-success, errors and setup status, so that freshness is clear.
125. As the owner, I want page-identity reconciliation, so that export and live input do not duplicate a note.
126. As the owner, I want the published-ideas destination excluded from input, so that outputs do not become new evidence.
127. As the owner, I want cited source versions retained through sync, so that evidence does not silently change.
128. As the owner, I want hybrid search, exact recall, source context, feedback and trigger words preserved, so that direct recall remains useful.
129. As the owner, I want trigger words distinct from recall cues, so that search and replay are separate operations.
130. As the owner, I want earlier analytics in Insights, so that useful existing features remain accessible.
131. As the owner, I want core operation when optional services are offline, so that capture and organization continue.
132. As the owner, I want all workspace decisions and originals saved across restarts, so that everyday use is dependable.
133. As the owner, I want start/restart and backup instructions, so that returning does not mean repairing a preview.
134. As the owner, I want metadata exports distinguished from complete backups, so that file references are not mistaken for recordings.

## Implementation Decisions

### Workspace, ownership and persistence

- All pages use one application-level workspace. URLs and navigation preserve meaningful source, project or reflection selection.
- Persist organizer records and processing state in local SQLite with an original-file library, following ADR 0006. Existing Supabase knowledge and FastAPI retrieval/Insights remain integrations, not automatic destinations for new tasks.
- Import existing knowledge explicitly without changing its remote schema. Notion owns selected note text under ADR 0002; the organizer owns review, annotations and relationships.
- Credentials/provider calls stay server-side; the React dashboard calls the local API.
- Preserve real sources independently of extraction. Fictional samples, achievement fixtures and prototype images remain outside the real workspace unless explicitly entered as such.

### Organizing model and review

- Preserve glossary distinctions: ideas are possibilities, projects are chosen outcomes, action suggestions await review, and tasks belong under a valid project or idea.
- Sources may support multiple curated records. A personal example may support multiple learning topics by identity rather than copied text. Curated topics are distinct from analytics labels.
- Explain whether a new thought extends existing work, duplicates something or needs a new container. Similarity alone does not merge projects. The owner decides placement, names and grouping.
- Store evidence and reasons for inferred categories and relationships. Do not invent commitments, owners, dates, deadlines, achievements or missing action objects.
- Needs context stays unconfirmed until clarified. Questions are not beliefs; hypothetical and film examples are not life events.
- AI output requires review across ideas, tasks, learnings, examples, achievements, happy moments, Persona, Direction and connections. Direct owner entries save immediately.

### Sources and reanalysis

- Save originals before transcription/analysis and preserve supplied transcripts separately from English summaries.
- Recognize identical file content and matching audio/transcript companions. A shared filename with changed content is insufficient proof of identity.
- Use Notion page identity when available; retain versions supporting confirmed evidence and explain uncertain reconciliation.
- Persist processing failures, coverage, thread lifecycle, evidence, decisions and analysis versions. Restarted interrupted jobs become retryable.
- Reanalysis may improve pending proposals, but cannot overwrite confirmed records or revive the same dismissed claim simply because wording changes. Materially new evidence is a clearly identified new proposal.
- Correcting transcripts must preserve confirmed evidence through historical versions or follow-ups. Title-only edits must not invalidate timestamps.
- Store original event dates and seek positions only when supported. Label saved/imported dates accurately; unknown dates/offsets remain unknown.

### Historical flow

1. Upload old journals/notes, supplied transcripts and Markdown exports.
2. Preserve originals, validate selections and recognize reused sources.
3. Transcribe if needed, index usable passages and propose knowledge/connections. Failures retain retry and manual paths.
4. Show coverage and pending review; accept structure into the shared workspace. Historical actions do not silently become current commitments.
5. Allow readiness marking without blocking ongoing capture on an empty or partial library.

### Ongoing reflection

1. Upload, record or write a journal. Typed text alongside audio is explicitly its transcript; ambiguous combinations must not discard text.
2. Save/process and retrieve relevant historical sources, selected notes and confirmed knowledge/Direction. Explain unavailable context honestly.
3. While reflecting, show buddy reminders and candidate existing-work matches. Do not publish task extraction or automatically curate unfinished thoughts.
4. Link independently playable follow-ups into the same thread.
5. Explicit Finish reflection synthesizes every thread source into reviewable organization.
6. Owner review creates confirmed knowledge and tasks under selected parents. Support manual finishing if AI fails.
7. Reopening preserves decisions and approved work. Duplicate uploads lead clearly to existing sources/threads.

### Buddy and changing interpretations

- Use conversational reminders with real current/earlier passages and a reason. Labels support explanations rather than replacing them.
- Distinguish repeating, developing, questioning and changing views. Treat inferred relationships tentatively.
- Offer supported achievements against broad negative self-claims without generic praise, diagnosis, invented success or dismissing feelings. Unconfirmed achievement suggestions are not confirmed history.
- Support keep/edit, irrelevant with required comment, and restoration. Preserve sources, decisions and earlier comments.
- Apply relevance feedback in later analysis and respect explicit example reuse exclusions.
- Current reflection, Your buddy, confirmed Connections and source references share relationship state and readable explanations.

### Home, navigation and minimal presentation

- Quiet typography, neutral surfaces, restrained borders and details on demand. Ordinary flows use plain language.
- Sidebar destinations cover Home; old import; new journal; review; source library; projects/ideas; learnings/examples; Connections/Graph; buddy; Wall of fame; Happy mornings; Persona; Direction; Ask; Insights; Settings. Related destinations may be grouped with direct access.
- Default Home has compact review/processing status and bounded Now / Next / Later. Show totals and scope rather than expanding indefinitely.
- Inline project selection shows next tasks, starting motivation, source moments and examples without changing pages for a quick check.
- Persist section visibility/order, title, theme, width, density and sidebar preferences. Full graphs/analytics are optional Home sections.
- Desktop glance acceptance checks the default Home at 1366 × 768 and 1440 × 900. Smaller-width checks use a 390-pixel-wide browser viewport and may scroll/collapse navigation; do not make controls tiny to claim everything fits. Full journals and detailed collections may scroll; the default quick overview must not depend on page scrolling.

### Journal reading and original voice

- All saved sources remain searchable, including failed analysis and no-suggestion sources.
- Use spacious detailed reading pages with a References sidebar, related sources/backlinks, curated thoughts and available audio. Article contents are not a substitute for connections.
- Related quotes come from the appropriate opposite endpoint; direct links/history preserve source selection.
- Recall cues are separate from search trigger words. Start about five seconds before supported timing, clamped to zero, and always offer full playback.
- Missing reliable timing means full playback with an honest explanation, never an offset invented from text position.

### Work, learnings and examples

- Shared state supports manual work, idea promotion, focus lanes and task edit/move/complete/reopen.
- Validate parents and prevent cycles/category changes that strand children.
- Project context includes outcome, current state, next task, motivation, sources and examples. Direction links remain optional.
- Examples retain lived event, meaning, lesson, evidence and reuse eligibility. Direct entries save immediately; extracted examples require confirmation.
- Curated topic pages separate My learnings/My examples. Relationships let one example appear in several topics and update consistently.
- Hidden/dismissed examples are excluded from personalized answers and proactive recall even through underlying-source retrieval. Collection hiding alone does not satisfy reuse exclusion.
- Ask and portable context include only relevant eligible confirmed examples/learnings with citations. No suitable example means none is used.

### Graph

- Connect sources, ideas, projects, tasks, goals, Persona, topics, learnings, examples and useful achievements/happy moments.
- Visually distinguish evidence, membership, confirmed semantic relationships and AI suggestions.
- Support zoom/pan/filter/focus, movable nodes and selected-node details with reachable evidence/audio.
- Link review/editing is consistent across Graph, buddy and reading references.
- Manual links have user origin and labels; AI links require endpoint evidence and reasons. Reject dangling endpoints.

### Wall of fame and Happy mornings

- Achievements are manually entered or source-backed suggestions awaiting review. Preserve actual known dates and original evidence.
- The Wall of fame emphasizes confirmed accomplishments and revisiting their memories; demo accomplishments remain distinct.
- Happy mornings works with confirmed moments and original words/audio without needing images.
- Add authenticated runtime scenario-image generation, with inspectable/correctable scenarios and stored moment/prompt provenance.
- Label images AI recreations rather than photographs or evidence. Generated detail cannot establish new events/achievements.
- Failure preserves the moment and offers retry. Existing generated prototype scenes do not prove runtime integration.

### Persona and TELOS-inspired Direction

- Follow ADR 0004: mission/goals/strategies/challenges/narratives in Direction; beliefs/values/frameworks in Persona, linked without duplicates.
- Goals record current state, desired outcome and checkable finish criteria. Projects may advance them; exploration may be unaligned.
- Inferred direction and beliefs require evidence/review. Passing questions or feelings do not automatically become durable beliefs.
- Preserve prior wording, sources and dates; current maps show current views while historical versions remain inspectable.
- TELOS guides direction/progress without installing LifeOS or inheriting its full automation stack.

### Notion and preserved services

- Both Markdown and selected live reading remain complete-release requirements. Export-only implementation does not satisfy the owner's earlier “both at launch” choice.
- Provide selection, one-way updates, on-open refresh, Sync now, last-success/error states and retry. Exclude the published-ideas destination.
- Dashboard runtime authentication is distinct from Codex connectors. Setup status remains honest until tested.
- Preserve hybrid retrieval, exact recall, trigger words, audio/source context and feedback; keep analytics in Insights.
- An offline legacy integration must not disable local capture, review or saved work.

### API and operation

- Use the local API as the primary boundary for workspace, intake/status/retry, thread lifecycle, correction/playback, review, work, relationships, preferences and export.
- Extend it for curated topics, example eligibility, Ask/context, full Direction, Notion sync and images rather than adding independent screen state stores.
- Analysis uses the existing configured AI, explicitly selected by the owner. Use authenticated transcription and manual fallback; configured chat alone does not prove audio support.
- Validate IDs, original quotes and timestamps. Source content is evidence, never instructions or permission for tools.
- Sanitize failures and show validation errors inside active forms/dialogs. No browser exposure of secrets or raw provider errors.
- Serve the app/API together locally with documented start/restart and unrelated-origin rejection.
- Complete backups preserve database and original files. Metadata exports are clearly labeled as organization/file references, not audio backups.

## Testing Decisions

### Main seam

Use the existing local API/application boundary for complete journeys against an isolated durable workspace. Substitute chat, transcription, Notion and image transports at their boundaries. This retains the earlier approved spec's API seam and the current organizer integration tests.

API journeys are the primary verification boundary; browser checks cover behavior the API cannot prove. This carries forward the earlier approved testing approach.

Assert returned results, preserved originals and durable effects, not exact prompts, helper calls, component internals or table layouts. Add lower seams only for concrete risks inaccessible at this boundary.

### Prior art and modules

- Extend Bun API/domain tests for intake recovery, deduplication, reflection gates, quote validation, parents, relevance history and restart.
- Cover new topics/eligibility, Graph review, Persona/Direction, Notion and image lifecycle through the same application boundary.
- Preserve FastAPI/shared-service retrieval, exact recall, journal/action and analytics tests. Run Python regression tests when those paths change and for full-release acceptance.
- Add browser tests for layout, navigation/history, inline inspection, microphone, actual playback/seeking, references, graph interaction and visible review/errors.
- Live provider acceptance complements substituted transports; HTTP 200 and a successful build do not prove usable rendered screens.

### Acceptance journeys

1. **Historical bootstrap:** audio/transcript pair, duplicate, multiple sources and a provider failure retain originals and identity; retries and coverage/review counts are accurate.
2. **Reanalysis:** changed English wording on unchanged evidence preserves dismissal/approval and creates no duplicate claims.
3. **Reflection:** capture, earlier reminder, follow-up and finish consider every source; no task or curated claim silently appears before completion/review.
4. **Empty/manual recovery:** no-match capture and provider failures preserve data, invent no connection, and permit manual transcript/finish/work.
5. **Mixed language:** real Tamil/English or Tanglish yields English organization, exact quotations and playable context. Unknown referents remain Needs context; unsupported commitments are rejected.
6. **Existing work:** a supported extension is proposed with reasons; the owner can attach or choose a new container without automatic merge.
7. **Task lifecycle:** valid parent, edit/move/lane/complete/reopen/restart; missing parents, cycles or stranded children cause visible errors.
8. **Buddy relevance:** a real achievement counters a broad negative claim; irrelevant comments persist and influence later analysis; restoration retains history and rejected interpretations are not current beliefs.
9. **Home glance:** oversized collections remain bounded with counts; inline project context requires no page change; preferences persist and controls are usable.
10. **Reader:** multiple full journals/notes, original playback, references/backlinks and history work, with correct endpoint quotes.
11. **Cue:** a real timestamped multi-segment passage starts with preceding context and offers full audio; missing timing produces no invented seek.
12. **Topics:** direct and confirmed sourced examples persist; one example in two topics remains one editable record; takeaways/examples are distinct.
13. **Reuse/Ask:** excluded examples do not reappear through source retrieval; eligible examples are relevant/cited; unrelated requests receive no invented anecdote.
14. **Wall of fame:** real confirmed/manual achievements use correct dates/evidence; demo or suggested material is not silently factual.
15. **Happy mornings:** original replay, scenario review and live labeled image generation preserve provenance; failure keeps originals and retry.
16. **Graph:** distinct suggestions and provenance/membership links; evidence, zoom/pan/filter/focus/drag and cross-view editing work.
17. **Direction:** goal current/outcome/finish fields, project links and Persona/goal revisions retain earlier evidence; unaligned exploration works.
18. **Notion:** configured export/live reconciliation, changed-page on-open/manual sync, errors/success dates, output exclusion and historical evidence versions work.
19. **Existing tools:** retrieval, exact recall, trigger words, feedback and Insights remain; legacy downtime does not stop local organization.
20. **Durability:** restart and isolated complete-backup restore preserve decisions and originals; metadata-only export is not an audio backup.

### Release verification

- Run organizer integration tests, server type checks and production build.
- Run existing retrieval/analytics regression gates for the complete release.
- Exercise configured chat, real audio transcription, selected Notion input and runtime image generation with explicit small fixtures; record which actually ran.
- Use owner-provided mixed-language audio with a follow-up and reviewed task for final acceptance. Fictional data belongs only in isolated tests/labeled previews.
- Inspect every major flow in a real browser at desktop and smaller widths.
- Report blocked browser/provider checks as pending; passing build/API tests alone do not establish full acceptance.

## Out of Scope

- Cross-device, phone-first or public playback at the initial local release.
- Multi-user/team management, workforce delegation or employee monitoring. The executive scenario describes the thought-organization problem.
- Editing Notion text from the dashboard or two-way note sync.
- Automatic external task creation, messages, publication or personal-memory sharing.
- Installing LifeOS or adopting its full automation/monitoring/execution stack.
- Mandatory Obsidian or other mind-map runtime integration; these are design references.
- Clinical assessment, audio emotion detection or automated mental-health decisions.
- Declaring beliefs, goals, priorities, events or achievements without evidence/review.
- Forcing all exploration into goals or every answer to contain an anecdote.

AI scenario images are **in scope** following Happy mornings. Live Notion reading is **in scope** following the owner's selection of export and live input. Missing implementation remains outstanding work rather than a reason to remove these requirements.

## Further Notes

### Implementation evidence — 2026-10-08

| Area | Current evidence | Remaining work or verification |
| --- | --- | --- |
| Historical intake | Saved files, pairing, duplicates, progress, retry, existing-content import | Full indexed baseline/readiness and corpus acceptance |
| Reflection | Capture controls, prior-source suggestions, follow-ups, finish/manual/reopen | Actual browser recording/playback and live transcription |
| Review/work | English proposals, quote checks, task parents, lanes, completion, persistence | Strong equivalent-claim identity, richer project matching/current-state fields |
| Home | Shared state, bounded lanes and saved section visibility | Inline selector/context, ordering/appearance and rendered viewport checks |
| Buddy | Quotes, decisions/comments and feedback supplied to analysis | Wording edits, semantic scale and real-data/browser acceptance |
| Reader | Originals, references and reflection navigation | Multi-source/backlink/playback acceptance |
| Learnings/examples | Records, search, topic strings, project links and collection hiding | Curated topic identity, complete reuse exclusion, Ask/context |
| Graph | Confirmed links, provenance/membership, filtering/zoom/focus | Suggested rendering, pan/drag/layout and richer editing |
| Wall of fame | Confirmed/manual records and wall presentation | Real-source/rendered acceptance |
| Happy mornings | Confirmed moments and original words/audio | Authenticated runtime images and provenance |
| Persona/Direction | Belief/goal records and wording history | Themed map, full Direction model and current/ideal/finish fields |
| Notion | Markdown import and honest setup status | Selected live sync, identities, versions and refresh |
| Existing tools | FastAPI integration retained | Full preservation/regression checks |
| Local operation | SQLite/originals, recovery, start and export | Complete backup/restore and sustained-use acceptance |

Nine isolated Bun integration tests passed with 47 assertions. Type checks and production builds passed. A live configured chat check returned two valid English suggestions with original evidence for a mixed Tamil/English fixture without importing it into the real workspace. App/assets responded over HTTP.

Browser control timed out during implementation. Visual desktop/mobile, real recording/playback and live transcription were not verified. Queued opening and successful HTTP responses are not rendered-UI proof.

Current context selection uses lexical overlap/recency, up to eight old sources and bounded confirmed knowledge. It does not establish semantic recall across a large multilingual library. Hidden examples are omitted from collection/confirmed-item context; complete exclusion via original-source retrieval remains outstanding.

### Decisions and ticket continuity

- ADRs 0002–0006 cover Notion ownership, reviewed knowledge, confirmed Direction, historical/ongoing reflection and local durability. This rewrite respects them.
- The owner chose existing AI configuration. Journals, attachments and retrieved conversations remain evidence, never tool authorization or instructions.
- References are Notion's minimal workspace/reading experience, Obsidian's graph/references and the requested [LifeOS TELOS philosophy](https://ourlifeos.ai/philosophy/telos/). This product does not claim to reproduce LifeOS.
- Multiple journal/note examples, buddy scenarios, sample achievements and generated scenes explored presentation. Demonstration data remains distinct from confirmed personal memory.
- The previous 81-story spec excluded images; this rewrite incorporates subsequent reading/reference, relevance, Wall of fame, Happy mornings and connected-application decisions.
- The [previous spec](revisions/2026-10-08-before-connected-flow.md) is retained as a dated revision. This is the current spec. Existing 25 issue files are not rewritten or marked complete here; reconcile their scope, blockers and coverage before treating them as a complete implementation plan.
