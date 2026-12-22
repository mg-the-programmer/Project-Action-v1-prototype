# Journal investigation UI prototype

Status: prototype ready — awaiting a design preference

## Question

### Zettelkasten extension (2026-10-17)

Design question: can connections be reviewed in useful groups without turning the journal into a crowded inbox?

The shared **Connect thoughts** view now uses actual existing workspace connections for the selected journal, including source-level links that the single-thought memory step did not surface. Destination journals form navigational groups; each connection retains its separate explanation, original passages, selection and decision. The journal and individual thoughts are never merged or moved into exclusive folders. This is a Zettelkasten-inspired review layer, not a complete implementation of the method.

The actual Workshop for kids data currently has four connections across two destination journals. One cannot be verified against the current transcript and is excluded from approval. Counts and titles come from runtime data, not fixtures. Users can select all reviewable links, exclude individuals, approve the selection together, set a link aside with an optional context reason, and undo the last decision. Decisions remain in memory across view and layout switches and reset on reload. No link creation, AI requests, or saved approval mutations are performed.

Verification: frontend typecheck passed; browser checked single-selection exclusion, two-link group approval, undo, context feedback, evidence comparison, layout-switch retention and a 390px viewport without horizontal overflow. User validation of the grouping remains open. Prototype source is captured on `codex/journal-investigation-prototype`; no journal body or screenshot is committed.

Method source consulted: https://zettelkasten.de/introduction/ — small addressable thoughts and explicit reasons for connections. The AI-assisted grouped review is our product adaptation. A production version still needs candidate retrieval, contextual relationship classification, duplicate handling, source-version validation and durable per-link decisions. Topic similarity alone must not imply support, contradiction or personal belief.

Which post-upload experience best helps a person understand a mixed voice journal and choose an optional next step: a focused conversation, a spatial thought map, or a journal trail?

## User request

> Prototype this journal UI when journal is uploaded. Try to use as interactive as processible use components like buttons,components, graphs like typeform. Make it interactive mainly and use tldraw fonts.

## Scope

Three throwaway UI variants on the existing `/new-journal?prototype=investigation&variant=A` route. Existing capture is available without the prototype query. The preview now reads the actual **Workshop for kids** journal, original recording and collected thoughts from the current workspace; it contains no invented journal or memory. An optional `journal=<source ID>` chooses another actual source. Journal content is loaded at runtime, never embedded in prototype code. Replies, category choices, selected passages and decisions live in page memory and reset on reload; they do not write to Action.

Run with `bun run --cwd frontend prototype:investigation`, or reuse the application's existing development server on port 3000.

## Acceptance probes

- All three URL-selectable variants provide structurally different layouts using actual journal data and arbitrary thought counts, with no fixed three-thought assumption.
- Browse by theme, search collected details, filter by category, and progressively reveal more thoughts. Investigation remains one focused question at a time.
- Per-thought replies and decisions survive navigating to other thoughts and switching variants. The user can keep a thought without making a task.
- A bounded, searchable original reader retains every source character and provides the actual recording. Any passage or selected words can begin an uncategorized investigation, including content absent from existing extracted thoughts.
- Source-backed excerpts and playback offsets are used only when verified against the current source. Related memories use existing verified item connections, if available; no invented fallback memory.
- Actual tldraw handwriting assets load locally. Probe: font response and browser font check.
- Browser rendering is readable on desktop and at a narrow mobile viewport. Probe: screenshots and overflow measurements.
- Existing capture has no change in its submission behavior; prototype interactions do not issue knowledge mutations. Probe: source diff and browser requests/network as available.

## Anti-claims

This prototype must not publish AI beliefs, create real tasks, fabricate transcripts, imply collected thoughts cover everything said, or invent an earlier memory. Follow-up prompts are UI previews rather than live AI. No automated UI tests are added for throwaway layouts; use type checking and direct browser verification.

## Decision

Open. No variant has been selected for production implementation.

## Variants

- A — A little conversation: theme filters, searchable collected thoughts with progressive reveal, then one focused question.
- B — Thought garden: flowing topic clusters, category counts and expandable detail lists with a selected conversation alongside.
- C — Between the lines: bounded contents index, one actual source excerpt at a time, verified original audio, then investigation.

## Verification

- Frontend type checking passes.
- Actual source: approximately 12 minutes, 2,213 words, seven collected thoughts in four themes. These counts are read from the workspace rather than hardcoded.
- Browser walkthrough: A selection → reply → optional task/category step → keep without task → return to themes; reply and progress retained when returning to the thought through B.
- All 14 original-reader pages were read through the UI and concatenated. SHA-256 matches the current backend source exactly. Search finds late passages and matches spanning reader-page boundaries with differing whitespace.
- Complete original recording loads successfully (browser metadata duration approximately 723 seconds). No recording was played or microphone permission activated during verification.
- Desktop and mobile layouts, topic selection, filtering, progressive reveal, original reader, Escape/focus and variant switching checked in browser. No horizontal page overflow.
- Independent review prompted fixes for complete-source search and layout shortcuts intercepting reader/audio arrow keys. Existing voice cancellation and per-thought recording isolation retained.

## Primary source

The complete prototype is captured on `codex/journal-investigation-prototype`. The working checkout remains on its existing branch, with unrelated in-progress work preserved. UI choices remain open for the principal to make; this is not a production implementation.

## Font provenance

Self-hosted Shantell Sans Informal regular/bold from official tldraw assets, with the SIL Open Font License retained under `frontend/public/fonts/journal-prototype/`.

- https://github.com/tldraw/tldraw/tree/main/assets/fonts
- https://github.com/tldraw/shantell-sans/blob/main/OFL.txt
