# Journal reading pages — prototype

## Question

Can a spacious journal page, with related journal references instead of a contents sidebar, make it easier to read a thought and follow its connections?

Request: “Like these i want to view all journal in a detailed page like notion. And instead of content. Show the reference of other journals. Like obsidian app.” The supplied screenshot is a visual layout reference; its article contents are not instructions or sources for the journal.

## Layouts

Two structural variants on the existing preview route, keeping the previous preference for fewer, simpler choices:

- `guided`: centered reading page plus a reference sidebar.
- `workspace`: searchable journal library, reading page, reference sidebar.

The existing floating arrows and keyboard controls switch layouts. Both show the same source and relevance state. On small screens, references follow the reading page, with jump links to reach them directly.

## Sources and behavior

The library contains the available complete supplied journal, two inspected earlier journal excerpts, and the later clarification of the same movie reflection. The latter is explicitly labeled as a follow-up, not a separate independent journal. Unavailable attachments and invented full journals are excluded.

The complete journal is fetched from the existing local source file. Original wording is read-only. Long spoken paragraphs are divided at sentence boundaries for reading; no words are changed. An optional English overview is labeled an interpretation. The earlier pages clearly say only excerpts are available and link to their original conversations. No dates or audio are invented.

Reference links open the target journal inside the prototype; reverse references provide backlinks to the current journal. These are interpretations from the existing connection data, not fabricated literal links in the original text. The sidebar labels each connection suggested or confirmed using the Flow review state. Quotes from both sources can be expanded. Buddy reminders explain why the thought came back.

Mark irrelevant uses the existing required-comment dialog and shared relevance state. It hides the reference and its local graph node, retains source/comment history and allows restoration. The journal remains in the library. The local graph is a small contextual sketch, not a full Obsidian graph engine.

Journal selection is in the URL (`journal=current-journal`, `journal=library`, or the available conversation ID), so pages can be revisited after reload. Approval, search and relevance decisions remain memory-only. No production database, Notion import, journal editing, live AI or new retrieval is implemented.

## Run

Reuse the preview at http://127.0.0.1:3011/?variant=guided&view=Journals&journal=current-journal.

Fresh-session command when port 3011 is free:

```powershell
bun run .scratch/dashboard-thought-organizer/flow-preview/serve.prototype.ts
```

## Evidence

Native browser: opened the Journals section; searched the library for Passion and saw a single matching entry; followed that excerpt’s backlink to the complete movie journal; expanded both source passages. Marking one connection irrelevant reduced references and local graph count from 3 to 2; restored it, then reloaded to clear verification comments. Both structural layouts inspected on desktop. At 390 × 844, content width was 375 with no horizontal overflow; the mobile jump link landed on the reference section. Journal selection survived reload. Desktop proof: `journal-reader-preview.jpg`. Viewport override restored; no captured browser console errors. Both reader and host JavaScript passed syntax checks.

## Verdict

Pending design review. This is throwaway prototype code, not a production implementation or authoritative spec change. No automated tests under the prototype skill; syntax and browser checks only.

## Multiple journals and notes iteration

Request: “Add multiple examples to see how it looks for multiple journals and notes.”

Added six clearly fictional fixtures alongside the four available real sources: three journals (onboarding idea, later user conversation, bystander story reflection) and three notes (project scope/ownership, a learning with two examples, a story notebook). Notes demonstrate the reading layout; they are not actually imported from Notion. Fictional material is labeled in the library, page properties, notice, footer, reference status and passage evidence. It is never used as evidence about the principal or linked into the actual journal's evidence cluster.

Six scripted connections support navigation in both directions, including journals → project notes, journals → learnings, and a shared learning across two topics. Notes have an appropriate Audio: Not applicable property. Sample connections are read-only fixtures; the original source-backed relevance controls remain on actual journal connections. Library filters show All (10), Journals (7, including the original follow-up), and Notes (3), and search covers titles and summaries. The standalone library adds a short summary for each entry.

Prototype source remains read-only and memory-only; no production/spec/issue changes or personal data import.

Verification: Notes filter showed exactly the three sample notes; opened the learning note and saw three journal backlinks. Followed the onboarding journal to its project note and returned through the backlink. Local graph labels showed the journal, project note, user conversation and learning note. Desktop workspace inspected at 1440 × 1000 and captured in `journals-and-notes-preview.jpg`. At 390 × 844, content width was 375 with no horizontal overflow. No captured browser console errors; JavaScript syntax check passed. Viewport override restored and the populated learning note left open.
