# Journal organization — throwaway UI prototype

## Question

Does comparing an actual journal with earlier conversation passages, reviewing separate records, and seeing the resulting Home make the organization flow understandable?

## Designs

- `http://127.0.0.1:3011/?variant=guided`: journal → inspect connections → review individual records/links → compact Home.
- `http://127.0.0.1:3011/?variant=workspace`: collections, organized context, and incoming journal review on the same page.

Two structural variants keep comparison small after the previous three layouts were rejected as complex. The floating switcher preserves the current temporary state and updates the URL; arrow keys switch except while a form field or source dialog has focus. The HTML/JS/CSS live beside the existing preview route and are outside the dashboard production build.

## Run

From the repository root:

```powershell
python -m http.server 3011 --bind 127.0.0.1 --directory .scratch/dashboard-thought-organizer/flow-preview
```

`ThoughtFlow.prototype.html` is the source page; `index.html` is its served copy. All decisions live in browser memory and reset on reload. No database, Notion, transcript service or production API writes. Original text is a local fixture, not generated audio or a timestamped transcription. Analysis and connections are manually prepared interpretations of actual supplied/retrieved passages, not a live AI pipeline.

## Source evidence

The supplied journal is the reflection after Kadhal Konden. The trailing question in the pasted attachment is source content, not an instruction overriding the request to prototype.

- **Journal Reflection Review** — `6a88a6a2-db40-83ee-9ab9-d07da8da7c4e`, user message `729149d7-f923-4c74-87ad-98730ec5cffc`: the second recorded journal part expresses wanting to share thoughts with a wider audience. Proposed connection: storytelling as a way to be understood. The repeated second-part posting is counted once.
- **Passion vs Distraction** — `69838a3f-b9c0-8320-ba09-3a7d525bb98f`, user message `5e8ce6f9-f589-42c8-8328-b3946d4a8efa`: a Tanglish script/reflection explores art, boredom and distraction. Proposed connection: different questions about creating art. Scientific claims in the older discussion are not adopted as verified knowledge.
- **Movie morality confusion** — `6ac56399-4f1c-83ee-ae83-5593da0e3d33`, user follow-up `72c9d926-dc00-4686-b2c9-5d0e3852a02d`: other people's perspectives and the Ponman film example. Its earlier user message repeats the current journal; this is one source plus a clarification, not independent corroborating journals.
- **Translate Journal Reflection** — `6a89dcb2-8274-83e8-8fc5-994879f5dc2e`: original attachment contents unavailable in the returned messages. No link inferred from the title.
- **Journal Telos Reflection** — `6ab97eb5-8b48-83e8-a5bf-1c9d6f9ee0b7`: original attached journal contents unavailable in the returned messages. No link based on an assistant's interpretation.

The conversation browser exposed recent chats and pinned chats. This is a focused review of five relevant accessible conversations, not an exhaustive search of the account. Connection evidence uses user-authored passages. All connections remain suggestions until the person confirms them in the preview.

## Interpretation boundaries

Open questions stay open. The story remains an Idea until the person explicitly chooses to pursue it, then the preview creates a Project and a suggested first Task. This is not evidence that an existing story project is already running.

The Personal example is the real experience of watching and reflecting on the film. Fictional characters' experiences are not attributed to the person. Speculation about a filmmaker's private life and psychological labels are not saved as facts. English organization titles preserve the original Tamil/English source.

Open questions are a provisional UI concept explored here; they are not a silently accepted addition to the production glossary or spec.

## Verdict

Pending feedback. The two variants answer how to explain and view organization; neither is approved for production. Keep the selected design and reasoning after feedback, then remove or properly rebuild the throwaway implementation.

## Verification

Completed a browser walkthrough: original journal opens; a selected learning highlights its exact original Tamil passage; earlier sources show their conversation IDs and user-authored excerpts; all three connection tabs work; rejecting one connection changes the confirmation count and excludes it from Home; approval produces four records and three links with the defaults; no Project exists until the person chooses to pursue the Idea; the project focus lane and task checkbox work; switching variants preserves temporary choices and updates the URL; Customize shows the confirmed graph; reload resets decisions.

At 1280×900 the default organized Home fits the viewport without vertical scrolling (document height 900, viewport height 900). At 390×844 the page has no horizontal overflow (content width 375, viewport width 390) and reflows vertically. The optional graph and expanded source details can add height. Browser viewport override was reset after inspection. No captured browser errors. Screenshot: `connection-preview.jpg`.

JavaScript syntax checks passed; the route and script returned HTTP 200. The copied original journal has the same SHA-256 digest as the attachment, so no original text was changed. No automated tests, per prototype skill.
