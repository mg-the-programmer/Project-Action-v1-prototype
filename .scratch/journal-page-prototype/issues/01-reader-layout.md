# Journal reader layout prototype

Type: prototype
Status: resolved

## Question

How can the journal reader group references, ideas, learnings and persona into compact containers, while allowing additional notes?

## Intended outcome

Three structurally different layouts on `/journals?prototype=journal&variant=A`, using the current workspace sources and a shared floating switcher. All prototype actions remain in memory. Additional notes belong to the selected journal and survive variant switches, but reset on reload.

## Claims

- [x] Grouped references and thoughts retain their real titles, status and original evidence. Falsifier: an item is missing or a quote is fabricated.
- [x] A/B/C layouts can be compared by URL, buttons and keyboard. Falsifier: a variant cannot be reached or changes the selected source.
- [x] Notes can be added and edited independently for each journal. Falsifier: a note appears under another source or changes saved workspace data.
- [x] Desktop and mobile layouts are usable. Falsifier: browser screenshots show overlapping controls or horizontal overflow.

## Capture

Layout A selected on 2026-10-13. The current preview keeps A and refines its container contents; no variant is promoted to production yet.

Primary source branch: `codex/journal-page-prototype`. The branch captures only this prototype's files; existing unrelated working changes are excluded. The current checkout retains the preview so it can be tried immediately.

## Answer

- A: source and notes on the left; compact, collapsible category containers on the right. Closest to the requested container hierarchy.
- B: horizontal content tabs, with a separate notes column.
- C: section navigation and a single reading pane, including a dedicated notes section.

All use real sources, group references by target type, distinguish kept thoughts from suggestions, and preserve evidence behind expandable rows. Source-backed thoughts include every non-dismissed, visible kind; suggestions remain suggestions. Transcript and expanded containers have bounded scroll areas. No prototype action calls a mutation endpoint.

## Verification — 2026-10-13

- Typecheck and production build pass. Production renders the regular JournalsView and hides the prototype switcher.
- Codex browser checks passed on the existing development app at port 3000. Interceptor is not installed on this Windows host; the project already records approval for Codex browser verification in ISA.md.
- Workshop for kids shows 4 references (3 ideas / 1 journal) and 7 collected thoughts (2 ideas / 2 learnings / 2 persona statements / 1 question), matching the original reader. An expanded persona statement displays its existing description and Tamil/English evidence.
- Added and edited a preview note; retained it across A/B/C changes. Kerala Trip has zero notes; returning to Workshop for kids restores its note. Reload clears the note.
- ArrowRight while typing leaves the variant unchanged; ArrowRight outside the editor switches layouts. Button cycling wraps C to A and retains the source URL.
- All three layouts visually checked at 1440 × 1000 and 390 × 844. Mobile document width was 375 CSS pixels within the 390-pixel viewport for each layout. Tabs/navigation scroll within their own container.
- Screenshot: `../previews/grouped-containers.png`. Preview left open at variant A with temporary notes cleared.

## Run

From the root: `bun run --cwd frontend prototype:journal` (reuse the existing dev server if already running).

Open `http://127.0.0.1:3000/journals?prototype=journal&variant=A`. Select a journal from the page; switch using the bottom arrows or keyboard arrows. A/B/C are shareable query values. State is inspectable under Preview state at the bottom.

## Selected design refinement — 2026-10-13

Request: “Keep the prototype A but within the containers The segeration is very hard to read. Design the containers properly.”

The current preview locks to A. Each reference or thought now sits in its own bordered card, with 12px gaps on a tinted container background. Expanded cards have a distinct header, a readable description, a separate expandable passage area, and labeled topic/focus metadata. Reference target types retain their own headings and count badges. Quotes remain verbatim. General workspace summary/blockquote styles had been overriding the original typography; container rules now explicitly override those smaller, muted styles.

The reference container stays bounded to 360px, while thought containers allow up to 640px. Additional notes retain the existing memory-only behavior. B/C and the switcher are no longer mounted in the selected preview; the original comparison is preserved on `codex/journal-page-prototype`.

Verification: expanded ideas, reference context, learnings and persona inspected in the browser. The original passage opens independently. Desktop 1440 × 1000 and mobile 390 × 844 inspected; mobile document width remained 375px. Computed card heading is 14px with dark ink, and distinct cards have 12px gaps. Typecheck and production build pass. Screenshot: `../previews/refined-idea-container.png`.

Updated primary source branch: `codex/journal-container-refinement`, based on the original prototype capture. The development preview remains available on the same URL.
