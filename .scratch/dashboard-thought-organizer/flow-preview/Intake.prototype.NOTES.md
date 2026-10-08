# Sidebar and two journal intake paths

## Design question

Can the prototype make the distinction clear between building a historical knowledge base and reflecting on a new journal with earlier thoughts beside it?

Requested by Mani on 2026-10-08. Continue the existing minimal prototype, with page links in a left sidebar. The two existing variants remain: `guided` puts intake and context in sequence; `workspace` shows them beside each other at wider widths.

## Preview

Run from the repository root:

```powershell
bun run .scratch/dashboard-thought-organizer/flow-preview/serve.prototype.ts
```

- Old batch: http://127.0.0.1:3011/?variant=workspace&view=Batch
- New journal: http://127.0.0.1:3011/?variant=workspace&view=NewJournal

## Implemented prototype behavior

- Left sidebar links to New journal, Import old journals & notes, Home, Your buddy, Journals & notes, Achievements, and Happy mornings.
- Batch accepts multiple text, Markdown, JSON and audio files. Source type can be changed between journal and note. Audio gets local playback and an editable transcript field.
- Review provides editable titles, category selection, source passages, keep checkboxes, and manually drawn source connections. Categories: Projects, Ideas, Learnings, Open questions, Examples, Connections.
- Actual uploaded text begins in Needs context. Each kept item needs a title and category before confirmation. The six fictional sources demonstrate a completed suggestion set.
- Confirmed imports enter the reading library. Organized collections retain source references and can be reopened from the batch page.
- New journal accepts a file or written reflection. Available earlier passages update while the reflection changes. Pending batch sources are excluded until confirmed.
- Buddy reminders show the matched passage, source access, an optional connection checkbox, and Mark irrelevant with a required comment. Restoring a reminder retains its comment history.
- Finish reflection opens a separate structure review. Confirmation keeps the journal and chosen source connections, with a link to the journal reading page.

## Boundaries

- Throwaway UI prototype. No production APIs, database, Notion sync, automatic transcription, AI translation or AI analysis are connected.
- Files are read in the browser. Audio uses local object URLs. JSON is read as text, not automatically interpreted as a journal schema.
- Actual-file categorization is manual. Sample suggestions are scripted and clearly fictional.
- Buddy retrieval counts shared words and shows at most three candidates. It demonstrates the interaction, not semantic understanding, achievement detection, or a claim that two entries truly relate.
- Confirmed records and files live in memory. Reload resets them. Original source text remains available alongside edited organizational titles.
- The existing Home example maintains its own walkthrough state. Imported collections are accessible on the batch knowledge-base page and sources in the journal library; this does not implement a unified production home.

## Verification evidence and outstanding review

- Bun syntax parsing passed for Intake, ThoughtFlow and Journals scripts after the final edits.
- Preview server is listening on loopback port 3011. A local HTTP request received status 200 with `Cache-Control: no-store`; this establishes server response only.
- Fixed the host's generic change handler so unrelated intake form changes no longer cause it to rebuild the form. Intake handles its own changes.
- Browser verification is **deferred**: the original in-app tab was a connection-error page. Fresh in-app tabs timed out during navigation or browser control. No new screenshot or successful rendered-page verification was obtained for this revision.
- Manual upload, approval, source reading, relevance comments, and desktop/mobile rendering still need browser verification. Do not describe those flows as browser-verified.

## Design verdict

Pending Mani's review. Preserve this as a prototype until the interaction and layout are validated, then rewrite the approved design in production code.
