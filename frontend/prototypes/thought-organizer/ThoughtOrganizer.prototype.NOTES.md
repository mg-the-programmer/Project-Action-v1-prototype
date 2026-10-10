# Thought organizer UI prototype

Question: Which dashboard structure makes it easiest to turn a crowded train of thought into chosen work while keeping the original voice close?

Current design: one minimal, customizable workspace on the existing dashboard route. Home starts with Now and a compact review list. Customize controls section visibility/order, page title, theme, width, density, and sidebar. Extra context is expandable. The graph uses dots and lines with node details shown on selection.

This earlier design preview is retained as dormant source. The connected application now runs through Next.js on port 3000; no prototype route or separate preview server is active.

This is throwaway UI. Sample scenarios, mock analysis, batch processing, Notion sync, and answers are labeled. Edits live in memory and reset on reload. Uploaded or microphone audio is genuinely playable in the current preview but is not saved to the application's library. Existing application data, when available, is read-only. No database or external-service mutations occur.

Decision: Mani rejected all three original layouts as too complex and requested a minimal Notion-inspired workspace with customization and an Obsidian-inspired graph. The previous layout components and floating switcher were removed. Await feedback on this simplified prototype, then rewrite the validated behavior for production.

## Preview acceptance

- A minimal Home shows only Now and a collapsed inbox by default; optional sections are configurable.
- Every view named in the spec has an interactive preview.
- An unfinished reflection creates no task; finishing opens review, and accepting a clear action creates a temporary task.
- Source wording, source moment, and audio controls remain close to English display text.
- Manual examples and topic entries save immediately within the preview; hidden examples do not enter sample answers.
- Production builds exclude the prototype.

## Initial prototype verification — 2026-10-01

The dashboard production build passes. The built assets contain no prototype name, design-preview text, or switcher styles. The normal dashboard route retains its existing data fetching; the preview is selected only in development. No tests were added, following the prototype skill.

Codex's native browser was used to inspect all three desktop layouts and all three Home layouts at 390 × 844. A mobile overflow in variant B was corrected and rechecked. Saved desktop screenshots are in `.scratch/dashboard-thought-organizer/prototype-previews/`.

Browser interactions verified:

- An unfinished journal with a sample follow-up shows no thread work proposals. Finish reflection opens review; accepting an action creates a task under its project, and completion changes the checkbox state.
- An eight-second disposable local audio fixture was uploaded. Full-journal playback advanced with `paused: false`; the six-second moment control sought to approximately one second, providing five seconds of preceding context. The fixture was removed after verification.
- Goal and belief edits keep earlier versions. Topic learnings and personal examples save temporarily; hiding examples excludes them from subsequent sample answers. An unrelated gardening question returns the no-matching-example state.
- Graph suggestions can be confirmed or rejected, and a manual relationship label appears in the graph. Historical retry/readiness, selected Notion sources and simulated Sync now, and the separate Insights view were exercised.
- The bottom arrows and keyboard arrows change the variant URL. Browser errors were empty at the final visual check. `git diff --check` passes.

Limitations: microphone recording was not exercised; actual transcription, contextual AI retrieval, persistent storage, graph inference, historical indexing, and live Notion sync are not implemented by this preview. The local API was unavailable, so its existing-journal playback path was not exercised. LifeOS Interceptor was unavailable on this Windows installation; these are native Codex browser checks, not Interceptor verification.

## Revision verification — minimal workspace

Native browser checks confirmed: custom title, section visibility, visible section reordering, dark theme, compact rows, sidebar hiding, and layout reset. Graph zoom, source filtering, node selection, detail closing, and confirming a suggested relationship work. The journal → follow-up → Finish reflection → approved task flow still works. Pan and node dragging are implemented but were not exercised by automation. Settings remain temporary in the preview; persistent owner preferences are captured in the production spec.

Home, adding a section through Customize, and Graph were also checked at 390 × 844 without page overflow. The revised build and whitespace checks pass; prototype strings remain absent from production assets. Browser error logs were empty at handoff. Saved screenshots: `minimal-home.jpg`, `minimal-customize.jpg`, and `minimal-graph.jpg` in the preview folder.

Suggested walkthrough: Home → Customize; hide the inbox or add Learning topics and reorder sections. Open Graph, select a dot, and inspect the source. Journals retains upload, follow-up, and Finish reflection.
