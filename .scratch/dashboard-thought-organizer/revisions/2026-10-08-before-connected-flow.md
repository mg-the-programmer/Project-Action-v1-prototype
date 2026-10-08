# Spec: Thought organizer, learnings, and source-backed recall

Status: ready-for-agent

## Problem Statement

The existing personal knowledge base retrieves past words and shows analytics, but its action review queue fragments journals into short, mixed-language suggestions. The person needs a calmer way to turn many ideas and tasks into chosen work while retaining the original voice and feeling behind each thought. Old journals must first become a trustworthy knowledge base; each new journal should then be understood against that history, with room to record a follow-up thought before deciding what becomes work. The tool should also remember what the person learns on each topic, keep the examples they give themselves with those learnings, and bring the right example into a response when it would make an idea meaningful. Tasks should advance goals the person has actually chosen, rather than merely clear a queue.

This spec extends the [personal knowledge base spec](../personal-kb/spec.md). It supersedes that spec's dashboard layout, review-only action behavior, and assumption that Notion is only a display destination. Its retrieval and original-voice requirements still apply.

## Solution

A local thought organizer with two journal workflows: an initial batch analysis of older recordings that builds the source-backed knowledge base, and an ongoing flow that analyzes each new recording using that knowledge. The ongoing flow can suggest relevant past thoughts and prompt a linked follow-up journal; when the person finishes reflecting, it offers reviewable English ideas, projects, tasks, and organization suggestions. A TELOS-inspired Direction area holds the person's confirmed mission, goals, strategies, challenges, and desired outcomes, with values and beliefs linked from Persona. It connects journals with selected Notion notes in a source-backed graph and has a Learnings section organized by topic. Each learning topic collects the person's takeaways and all personal examples they add to it. Confirmed examples can enrich relevant future answers. The original words and audio remain one click away so the person can revisit the thought and feeling instead of relying on an AI paraphrase.

## User Stories

### Capture and recall

1. As the owner, I want to upload a voice journal in the dashboard, so that I can capture a thought without running a command.
2. As the owner, I want the original recording saved persistently, so that I can replay my own voice after restarting the app.
3. As the owner, I want to see transcription and analysis progress, so that I know whether a new journal is ready to review.
4. As the owner, I want a clear retry option when processing fails, so that a temporary error does not cost me the recording.
5. As the owner, I want to inspect the full transcript beside the recording, so that I can check the AI's interpretation against my words.
6. As the owner, I want a recall cue drawn from a journal phrase, feeling, or moment, so that I can return to the thought that mattered to me.
7. As the owner, I want a recall cue to start playback shortly before its cited moment, so that I hear the surrounding context.
8. As the owner, I want to play the complete journal as well, so that I can relive the full train of thought.
9. As the owner, I want older ingested journals to receive the improved analysis, so that the new dashboard includes my existing history.

### Review and organize work

10. As the owner, I want a readable English title and explanation for a clear action suggestion, so that a mixed Tamil/English transcript becomes useful in the dashboard.
11. As the owner, I want the original-language quote, journal, and timestamp beside an English suggestion, so that I can verify what I actually said.
12. As the owner, I want vague fragments placed in Needs context, so that “test it” does not become a misleading task when “it” is unknown.
13. As the owner, I want ideas kept separate from projects, so that exploring a possibility does not imply I have committed to an outcome.
14. As the owner, I want to review, edit, approve, or dismiss suggestions before they enter my organized work, so that AI output does not silently become a plan.
15. As the owner, I want approving an action suggestion from a finished reflection to create an editable dashboard task under an idea or project, so that approval leads to something I can act on.
16. As the owner, I want to complete a task, so that the dashboard reflects what I have finished.
17. As the owner, I want to add and edit ideas, projects, and tasks myself, so that the organizer also handles thoughts I did not record aloud.
18. As the owner, I want journal-derived work to retain its source moment, so that I can revisit why I chose it.
19. As the owner, I want to place work in Now, Next, or Later myself, so that my focus reflects my decision rather than an AI ranking.
20. As the owner, I want each active project to show a concrete next task, so that I can see how to make progress.
21. As the owner, I want reviewed or dismissed suggestions to stay reviewed after reprocessing, so that old material does not repeatedly fill my inbox.

### Connected knowledge

22. As the owner, I want a Graph view containing voice journals, Notion notes, ideas, projects, tasks, goals, and beliefs, so that I can see how my thoughts relate.
23. As the owner, I want AI to suggest labeled graph links with supporting evidence, so that I can discover connections without treating a guess as a fact.
24. As the owner, I want to confirm, edit, reject, or draw a graph link, so that the map reflects relationships I accept.
25. As the owner, I want selecting a graph node to reveal its source and playable journal moment when available, so that the map leads back to evidence.
26. As the owner, I want a focused graph rather than an unreadable web of every node at once, so that I can explore one idea or project at a time.

### Notion notes

27. As the owner, I want to import Notion Markdown exports, so that my existing notes can enter the same knowledge base.
28. As the owner, I want to select Notion pages or databases for live reading, so that the dashboard includes notes I continue to edit in Notion.
29. As the owner, I want Notion edits to flow one way into the dashboard, so that I have one authoritative text for each Notion note.
30. As the owner, I want the selected sources to sync when the app opens and through Sync now, so that I can refresh notes when needed.
31. As the owner, I want to see the last successful sync and any error, so that I can trust whether the graph is current.
32. As the owner, I want an export and live read of the same identifiable Notion page to appear as one note, so that my graph is not filled with duplicates.
33. As the owner, I want the app's published-ideas database excluded from live import, so that its output does not loop back as new input.
34. As the owner, I want a clear connection setup state, so that an unconfigured local Notion connection is visible rather than silently failing.

### Persona and existing tools

35. As the owner, I want suggested beliefs, values, and personal frameworks to enter a review flow, so that my Persona map states only what I confirm.
36. As the owner, I want each confirmed Persona statement linked to a journal or note, so that I can see why it belongs there.
37. As the owner, I want to revise a belief without erasing its earlier form and source, so that I can see how my thinking changed.
38. As the owner, I want a focused Home with a review inbox, active projects, and Now / Next / Later, so that the dashboard helps me choose what to do today.
39. As the owner, I want existing mood, topic, happy-moment, and retrieval-quality views in Insights, so that those patterns remain available without crowding Home.
40. As the owner, I want hybrid search, source context, audio-offset links, and my manual search trigger words to remain available, so that the organizer does not weaken exact recall.
41. As the owner, I want recall cues kept distinct from search trigger words, so that replaying a feeling and boosting an exact search term are clear, separate operations.

### Personal examples and personalized answers

42. As the owner, I want to save personal examples from my life, so that the tool can recall experiences that make advice or explanations resonate with me.
43. As the owner, I want the app to suggest a personal example from a voice journal or Notion note for my review, so that meaningful experiences are not lost inside long transcripts or notes.
44. As the owner, I want to add a personal example directly in my own words, so that memories I have not recorded elsewhere can still be used.
45. As the owner, I want an example to keep its original quote, source, date, and playable journal moment when available, so that I can distinguish what happened from an AI summary.
46. As the owner, I want to write or edit why an example matters to me and what it illustrates, so that the tool understands why it feels relevant.
47. As the owner, I want to approve, correct, hide, or dismiss an example suggestion, so that only accurate examples I am comfortable using appear in future answers.
48. As the owner, I want confirmed examples linked to related ideas, projects, beliefs, and Notion notes in the Graph, so that I can find them through the thoughts they illustrate.
49. As the owner, I want a searchable Examples view, so that I can revisit, edit, or play a personal example directly.
50. As the owner, I want to ask this knowledge base a question and receive a relevant confirmed example in its answer or portable context with a source link, so that the answer connects to my actual life rather than a generic scenario.
51. As the owner, I want the tool to say when no suitable personal example is known, so that it never invents a story about me or forces an irrelevant memory into an answer.

### Learnings by topic

52. As the owner, I want to create a learning topic, so that I have one place for what I have learned about a subject.
53. As the owner, I want to write and edit a learning in my own words under a topic, so that the section reflects my understanding rather than a generic summary.
54. As the owner, I want every personal example I add under a topic saved immediately, so that examples I give the tool are not lost while waiting for AI review.
55. As the owner, I want a personal example to belong to more than one learning topic without making copies of it, so that one experience can illustrate several lessons.
56. As the owner, I want the app to suggest learnings and personal examples found in older journals or Notion notes for my review, so that recorded examples can be gathered into the right topics.
57. As the owner, I want a topic page with separate My learnings and My examples sections, so that I can see my takeaways beside the experiences that make them memorable.
58. As the owner, I want each sourced learning and example to open its original note or playable journal moment, so that I can check its context.
59. As the owner, I want to find a topic and filter its examples, so that I can recall a relevant experience while learning, planning, or answering a question.
60. As the owner, I want answers about a topic to draw on my confirmed learnings and relevant personal examples with source links, so that the answer sounds grounded in what I have actually learned and lived.
61. As the owner, I want to select a passage or audio moment in an existing journal or Notion note and save it as a personal example under a topic, so that I can capture an example the AI did not identify.

### Direction and goal-aware work

62. As the owner, I want a Direction view for my mission, goals, strategies, and current challenges, so that the dashboard knows what I am trying to move toward.
63. As the owner, I want to write or edit each goal's current state, desired outcome, and checkable definition of done, so that activity can be judged against progress I actually want.
64. As the owner, I want confirmed values and beliefs in Persona linked to relevant goals, so that the dashboard can explain why a direction matters to me without duplicating those statements.
65. As the owner, I want AI-suggested goals, strategies, challenges, and personal narratives from journals or notes to require my confirmation or editing, so that an inference never becomes my stated direction by itself.
66. As the owner, I want a project to show the goal it advances, its desired outcome, its current state, and one next task, so that I can see the path from intention to action.
67. As the owner, I want an idea or project to remain valid without a known goal link, so that exploration is not forced into a goal it does not serve.
68. As the owner, I want changes to my direction to retain their earlier wording, source, and date, so that I can understand how my priorities changed.

### Historical and ongoing journal workflows

69. As the owner, I want to import older voice journals as a batch and see per-recording and overall progress, so that I can build the initial knowledge base from my history.
70. As the owner, I want batch analysis to preserve every original recording and transcript even when an item fails or yields no useful suggestion, so that the historical corpus remains available for recall and retry.
71. As the owner, I want rerunning historical analysis to avoid duplicate journals and duplicate reviewed knowledge, so that improvements do not clutter the new knowledge base.
72. As the owner, I want a baseline summary of what was processed, what failed, and which ideas, beliefs, learnings, examples, and links await review, so that I know when the historical knowledge base is ready to use.
73. As the owner, I want each new journal analyzed against relevant older journals, selected Notion notes, and my confirmed Direction and knowledge, so that suggestions connect to what I have already thought and chosen.
74. As the owner, I want a new-journal result to show related past moments, possible duplicates or changed views, and why each connection was suggested, so that I can recognize patterns without treating an AI guess as a fact.
75. As the owner, I want to record a follow-up journal from the new-journal review screen, so that a retrieved memory or suggestion can prompt another thought while I am still reflecting.
76. As the owner, I want follow-up journals linked to the journal that prompted them and allowed to continue as a reflection thread, so that later analysis understands the full train of thought.
77. As the owner, I want to explicitly finish a reflection thread before its proposed work is organized, so that a first-pass fragment does not become a task while I am still explaining it.
78. As the owner, I want the finished thread to offer distinct suggestions for ideas, projects, tasks, Direction, learnings, examples, and Persona, so that different thoughts land in the right place.
79. As the owner, I want category and grouping suggestions to explain which existing item they belong under or whether a new item is needed, so that I can correct the structure before accepting it.
80. As the owner, I want to edit, accept, dismiss, or move each organization suggestion, so that AI proposes a structure while I decide what the knowledge base actually says.

### Minimal, customizable workspace

81. As the owner, I want to show, hide, and reorder Home sections and adjust the page title, theme, width, density, and sidebar, so that the dashboard fits how I think without showing every feature at once.

## Implementation Decisions

### Product shape

- **Home** uses a minimal page layout inspired by Notion: plain typography, neutral surfaces, compact rows, and details revealed on demand. It starts with Now and a compact review inbox. The person can add, hide, and reorder sections for projects/ideas, journals, learning topics, Direction, and Graph, and adjust the page title, theme, width, density, and sidebar. Each active project shows one next task; its desired outcome, why it matters, current state, and source moment are available in expandable details. Now / Next / Later remains user-controlled. Ideas are possibilities; projects are outcomes the person has chosen to pursue. Tasks belong under the idea or project they advance.
- The person can create and edit ideas, projects, and tasks manually. Items derived from a voice journal retain their source links.
- **Direction** adapts the TELOS philosophy: the person confirms their mission, goals, strategies, challenges, and narratives; each goal may record current state, desired outcome, and checkable completion criteria. Persona remains the home of beliefs and values, linked to Direction without duplicate records. Suggestions can explain alignment with a confirmed goal; a missing goal link is acceptable.
- **Graph** connects voice journals, selected Notion notes, ideas, projects, tasks, goals, beliefs, learning topics, learnings, and personal examples. An AI-proposed link has a label and source evidence; the person can confirm, edit, reject, or draw a link.
- **Persona** is a themed map of confirmed beliefs, values, and personal frameworks. AI suggestions require review. Revised beliefs retain their earlier form and source.
- **Examples** is a searchable library of confirmed personal examples with their meaning, source, and available playback. Relevant examples can enrich answers and portable memory context.
- **Learnings** has a page for each learning topic, with My learnings and My examples sections. An example can appear under several topics while remaining one editable record.
- **Insights** keeps the current mood, topic, happy-moment, and retrieval-quality views away from daily planning.

### Application boundaries and data

- Extend the existing local API, ingestion pipeline, shared journal/action service, and React dashboard. The dashboard continues to call the API rather than connecting directly to the database or Notion.
- Persist uploaded-journal processing state, historical batch coverage and failures, reflection-thread membership and completion, source-backed suggestions and their review decisions, Direction and its revision history, ideas, projects, tasks, focus lanes, recall cues, learning topics, learnings, personal examples, graph links, and Persona history. Use stable source identities and versioned analysis so reprocessing can improve wording without wiping past decisions.
- Treat the voice journal's original audio and transcript as evidence. Store a natural English display summary separately from the verbatim source text and timestamp; translation does not have to reuse the source's English vocabulary, but it must be supported by the cited passage.
- Keep one application-level review flow across suggested ideas, action suggestions, recall cues, goals, strategies, challenges, narratives, learnings, personal examples, graph links, and Persona statements. Accepted items become durable organizer data; dismissed items stay dismissed for the same source evidence. A learning or example entered directly by the person is saved immediately and does not wait for AI approval.
- Treat historical and ongoing journals as the same source type with different workflows. The historical batch builds a reviewable baseline; an ongoing journal and its follow-ups form a reflection thread. New analysis retrieves relevant existing evidence and confirmed knowledge, labels any unconfirmed historical material as such, and never treats a suggested belief or goal as an established fact.
- Keep the source moment for every extracted claim and a reason for every proposed placement or goal link. Group related suggestions under existing ideas, projects, learning topics, or goals when evidence supports it; propose a new container otherwise. The person controls final naming, categorization, and goal alignment.
- A personal example is a first-class, editable record rather than only an `example` tag on an entry. Keep the lived event, the person's note about why it matters, any English summary, and the original source separate. Only confirmed examples eligible for use are passed to personalized answers or portable memory context; retrieved examples carry a citation back to their source. If retrieval finds no suitable example, use none.
- A learning topic is a curated subject with its own takeaways and example relationships, distinct from the broad topic labels already used for analytics. The person controls its title and contents; automatic labels may suggest organization but cannot silently replace it. Link one personal example to multiple topics by identity rather than duplicating the example text.
- Expose API operations for historical batch ingestion/status/retry, ongoing journal upload/status/playback, follow-up recording and reflection completion, contextual analysis and review, Direction editing/history, idea/project/task editing, example retrieval and personalized answers, graph exploration and link review, Persona review/history, and Notion source selection/sync. Expose confirmed example retrieval to connected assistant tools as well, and let portable memory context include relevant confirmed examples and Direction when relevant. Keep credentials on the server side.
- Retain the existing hybrid retrieval and analytics behavior while moving its presentation into the new views.

### Historical journal bootstrap

1. Import older recordings in a batch, including those already ingested. Preserve the original audio and timestamped transcript, deduplicate by stable source identity, and show counts for pending, processing, complete, and failed items with retry.
2. Analyze historical journals to build a source-backed baseline of searchable passages and proposed ideas, goals, challenges, beliefs, learnings, examples, recall cues, and graph links. Include selected Notion notes in the searchable baseline when available. Historical suggestions enter review; batch analysis does not silently create today's tasks or declare a new life goal.
3. Show a baseline summary with coverage, failures, and pending review. The person can inspect sources and mark the baseline ready; ongoing analysis can only claim to use the successfully indexed and confirmed material available at that time. Improved analysis can run again without losing past decisions or creating duplicates.

### Ongoing voice journal and reflection flow

1. Upload or record a new audio journal in the dashboard. Save the original recording first, show transcription and analysis progress, and keep failure retryable.
2. Retrieve relevant historical passages, selected Notion notes, confirmed learnings, examples, beliefs, and Direction. Analyze the new journal in that context, showing why an older moment or goal may be related and whether the thought repeats, develops, or conflicts with a prior view. These are suggestions with source links, never declared facts about the person.
3. Let the person play a suggested prior moment and record a follow-up journal from the review screen. Link each follow-up to the initiating journal; additional follow-ups can extend the same reflection thread. Keep all audio and transcripts independently replayable.
4. When the person marks the reflection thread finished, synthesize the whole thread into reviewable suggestions for ideas, projects, tasks, Direction, learnings, examples, Persona, recall cues, and graph links. Explain each suggested category and whether it belongs under an existing item or a proposed new one. Do not create approved tasks while the person is still adding follow-up journals.
5. Display clear action suggestions in natural English with enough context to understand the intended step. Keep the original-language quote, source journal, and timestamp alongside the English wording. Do not invent missing objects, commitments, or deadlines. Put fragments such as “test it” in **Needs context** when the thread does not identify what “it” is.
6. A recall cue points to a phrase, feeling, or moment in a voice journal. Playing it begins shortly before the cited point; the person can also play the full journal or its linked follow-ups.
7. The person edits, accepts, dismisses, or moves each suggestion. Approving an action creates an editable dashboard task under an idea or project, with a completion state and source moment. A proposed goal or relationship becomes confirmed only on acceptance; no external task is created.

### Notion notes

- Support both Markdown exports and live reads of selected Notion pages or databases at launch.
- For note text, Notion is authoritative; changes flow one way into the dashboard's indexed copy. Dashboard graph links and annotations remain local.
- Sync selected sources when the app opens and through **Sync now**; show the last successful sync time and any error.
- Identify a source note by its Notion page ID when available, reconcile changed content, and avoid duplicate graph nodes when the same note appears in an export and a live read.
- Exclude the app's published-ideas database from live input to avoid reimporting its own output.
- The local app needs its own Notion read connection. The Codex app's connected Notion account is separate from the dashboard's runtime connection; if the latter has not been configured, show a clear setup state instead of implying that live sync is working.

### Dashboard navigation and review

- **Home** starts with Now and a collapsed review list, with optional sections controlled through Customize. Keep one next action visible per active project and show longer project context on demand. Manual ideas, projects, and tasks remain editable; historical-baseline readiness and processing problems appear as compact actionable status. Store layout preferences per owner in the production app so they survive restart; the throwaway preview keeps preferences only for its session.
- **Journals** distinguishes Historical batch and New journals. It shows batch coverage and retry, recording or upload, processing state, transcript context, full-audio playback, timestamped recall cues, related past moments, follow-up recording, and the explicit Finish reflection control.
- **Direction** shows confirmed mission, goals, strategies, challenges, and narratives. Goal details show current state, desired outcome, checkable finish criteria, linked projects, and source or revision history; Persona values and beliefs can be opened from here.
- **Graph** uses an Obsidian-inspired dot-and-line canvas for connected journals, Notion notes, ideas, projects, tasks, goals, beliefs, learning topics, learnings, and personal examples. Support pan, zoom, draggable nodes, and type filters. Reveal a detail panel only after selecting a node, with its relationships, source, and available audio; suggested links are visually distinct from confirmed links. This is a visual reference, not an Obsidian integration.
- **Examples** lets the person search, add, edit, hide, and replay confirmed personal examples; each example can be opened from a related graph node or answer citation.
- **Learnings** lets the person open or create a topic, write takeaways, and see all examples linked to that topic in My examples. Examples entered there or explicitly clipped from a source are saved directly; AI-derived suggestions are reviewed before appearing as confirmed examples.
- **Ask** lets the person ask the knowledge base a question and see any selected personal example with its citation; ordinary retrieval search remains available for direct inspection.
- **Persona** groups confirmed beliefs, values, and frameworks by theme. Suggestions are reviewed here; revisions retain their prior wording and evidence.
- **Insights** houses the current analytical panels. Search and manually managed search trigger words remain available.
- Review actions include approve, edit, and dismiss where appropriate. A reviewed item does not silently reappear as a fresh suggestion after reprocessing its source.

### Existing behavior to preserve

- Hybrid retrieval and exact-phrase recall, manually managed search trigger words, source context, and timestamped audio links remain available.
- Search trigger words are distinct from voice-linked recall cues.
- The existing local-only scope applies to dashboard playback at launch.

## Testing Decisions

- The main test seam is the local API: exercise the historical batch through baseline readiness, then a new journal through contextual recall, follow-up recording, Finish reflection, review, persistence, retrieval, and a personalized answer or context export. Stub the external transcription, language-model, and Notion transports at their boundaries; assert returned state and durable effects rather than prompts, helper calls, or component internals.
- Extend the repository's existing API request tests and journal-action service tests. Add focused browser-level checks only for behavior the API cannot prove: batch and new-journal progress, microphone follow-up recording, readable English cards with source quote and player, task movement/completion, Direction editing and goal links, graph interaction, learning-topic organization, example browsing and citation opening, Ask, and Persona revision.
- Use a configured live integration check for selected Notion read/sync and source identity, and a real mixed-language journal with audio for final acceptance. A green unit suite alone is not proof that those external and visual flows work.
- Run the existing Python suite and dashboard build after the new feature tests. Keep the existing recall and analytics checks passing.

### Acceptance criteria

- A historical batch imports existing recordings once, reports per-item and overall results, preserves playable originals, and can retry a failed item. Reanalysis does not duplicate journals or restore dismissed suggestions; the baseline summary accurately shows what is ready and what still needs review.
- A new journal retrieves relevant historical or Notion evidence and confirmed Direction, explains suggested connections, and leaves unrelated or unconfirmed material out of factual claims. A new journal with no relevant prior material still works and says that no related memory was found.
- From a new-journal result, the person can record at least one linked follow-up journal, replay both recordings, and Finish reflection. Before finishing, no suggested action becomes an approved task. Finishing synthesizes the full thread into editable, evidence-backed suggestions with proposed categories and parent ideas or projects.
- A goal created or changed by the person stores current state, desired outcome, and checkable finish criteria. A goal inferred from a journal stays a proposal until reviewed; linked projects show the goal and one next task, while exploratory ideas can have no goal link.
- A mixed Tamil/English journal yields a readable English action summary, the original quote, and playable source audio at the cited moment.
- “Test it” without a clear referent appears in Needs context, not as a generic action.
- Approving a clear action creates a task under the selected idea or project; the task can be edited, moved between Now / Next / Later, and completed. Dismissing a suggestion creates no task.
- A new recording can be uploaded from the dashboard, survives an app restart, and moves through visible processing, review, and playback states. A failed transcription shows a retryable error without losing the original recording.
- A recall cue starts playback just before its cited moment and offers full-journal playback. Search-result audio links continue to work.
- A journal and its corresponding imported Notion note can be connected by a reviewed, labeled graph link.
- A belief suggestion does not appear as a confirmed persona belief until the person approves or edits it; revising it preserves its history.
- Reimporting a Notion export and then syncing the same page live produces one source note when its page identity is available.
- A selected Notion source syncs on dashboard open and through Sync now, reports the last successful sync, and updates its indexed copy when the Notion page changes. The app's published-ideas database is never imported as an input source.
- Existing search, mood/topic/happy-moment views, retrieval feedback, and manually managed search trigger words remain accessible in their new views.
- A confirmed personal example from a journal can be found in Examples, opened from the Graph, and surfaced for a relevant question with its original source and playable moment; a hidden or dismissed example is excluded.
- An unrelated question or a knowledge base with no suitable confirmed example produces no invented personal anecdote.
- A learning topic shows its My learnings and My examples sections; every example the person enters there survives reload and appears once, even if linked to multiple topics.
- Selecting a passage or audio moment in an older source and saving it as an example places it under the chosen topic with that source link, even when AI extraction missed it.
- AI-suggested historical examples and learnings require review before entering a topic, while the person's direct entries are saved immediately.
- A topic question can surface a confirmed learning and a relevant personal example with their sources; unrelated examples are not forced into the answer.

### Verification

- Process a multi-file historical batch with one failed recording and one already ingested recording; inspect baseline coverage, retry, deduplication, and surviving audio.
- Record a new journal and a linked follow-up in the dashboard. Check that historical recall and Direction alignment cite real sources, then Finish reflection and inspect the proposed categories before approving a task.
- Revise a confirmed goal and verify its earlier wording and source remain available; confirm that an unlinked exploratory idea stays visible without forced alignment.
- Exercise the dashboard flows with a real mixed-language journal and its original audio, including a vague utterance, a clear action, and a recall cue.
- Verify export-plus-live deduplication and a changed Notion page against a configured runtime connection.
- Verify that accepted tasks, dismissed suggestions, graph links, and revised beliefs persist after reload and reprocessing.
- Verify that a manually added example and a journal-derived confirmed example survive reload, remain editable, and are selected only for related personalized answers or context exports.
- Verify that a personal example linked to two learning topics remains one record, and that older journal and Notion example suggestions can be assigned to a topic after review.
- Run the Python test suite and dashboard build, then visually inspect Home, Journals, Direction, Graph, Learnings, Examples, Ask, Persona, and Insights at the local dashboard URL.

## Out of Scope

- Phone or general web playback at launch; the recording library and dashboard remain local to this computer.
- Editing Notion note text from the dashboard or syncing edits back to Notion.
- Automatically publishing AI suggestions as confirmed tasks, graph links, beliefs, values, or frameworks.
- Fabricating life events, treating an unreviewed suggestion as a fact about the person, or automatically sharing personal examples outside this local system.
- Creating tasks in Notion or another external task system when a suggestion is approved.
- Installing LifeOS or importing its full assistant, automation, or monitoring stack; this feature adapts its stated direction philosophy to the local organizer.
- Automatically treating every journal fragment as a goal-aligned task or changing confirmed Direction without the person's review.
- Replacing the dashboard with a separate mind-map product or integrating Obsidian or Heptabase.
- Emotion detection from audio, AI image generation, public hosting, and multi-user support.

## Further Notes

- The code audit found an existing local journal inventory, review-only action queue, search-result audio links, and analytics. It found no dashboard audio upload, journal/action playback controls, live Notion read, graph, or Persona map. The current extraction rule requires short evidence-only wording, which explains the mixed-language fragments shown in the screenshot; a source fingerprint also skips unchanged journals after an extractor change.
- The base knowledge-base taxonomy already includes `example` and `personal-scenario` tags, and the retrieval tools can return the underlying chunks. Those tags do not provide a reviewed example library or guarantee that a relevant lived example is available to a future answer.
- The original spec treats Notion as a display destination and approval as review-only. This spec changes those decisions as recorded in [ADR 0002](../../docs/adr/0002-notion-notes-flow-into-the-knowledge-base.md) and [ADR 0003](../../docs/adr/0003-review-source-backed-knowledge.md).
- The current local app has no configured runtime Notion read connection. The Codex app's connected Notion account does not automatically provide one to the dashboard. Live sync acceptance requires configuring and testing that runtime connection.
- The mapping recommendation is an inference from this user's goal: a focused Home for decisions, a connected graph for relationships, and a themed Persona mind map. [Obsidian Canvas](https://obsidian.md/help/plugins/canvas) demonstrates linked note and media cards, [Notion relations](https://www.notion.com/en-gb/help/relations-and-rollups) support explicit note relationships, and [React Flow](https://reactflow.dev/) supports a custom interactive canvas in the existing React dashboard.
- The [LifeOS TELOS philosophy](https://ourlifeos.ai/philosophy/telos/) describes mission, goals, values, strategies, narratives, and challenges as durable direction, with current state and desired state framing each task. Project Action adapts that idea through user-confirmed Direction and source-backed journal analysis; it does not inherit LifeOS's automation or make the assistant the authority on the person's goals.
