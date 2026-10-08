---
principal_stated_goal: "[$prototype](C:\\Users\\alpha\\.agents\\skills\\prototype\\SKILL.md) the current spec"
phase: handoff
progress: false
---

# Dashboard design preview

## Goal

Make the current spec tangible through a minimal, customizable UI on the existing dashboard route.

## Vision

Plain page rows show the next action without crowding the workspace. The owner chooses which sections to show. Expandable details preserve context, and a dot-and-line graph reveals source relationships on selection.

## Claims and falsifiers

- [x] The minimal workspace and customization controls work. Evidence: native browser checks for custom title, section visibility/order, dark theme, compact rows, sidebar hiding, and reset. Original three variants were rejected by Mani and removed.
- [x] The journal-to-review-to-task preview respects Finish reflection. Evidence: unfinished follow-up had no thread work proposals; finishing opened review; accepting created a task and completion set its checkbox to true.
- [x] Graph, Direction, Persona, Learnings, Examples, Ask, and Insights are navigable and interactive. Evidence: graph confirm/reject/manual link, goal/belief revision histories, learning/example entry, hidden-example eligibility, unrelated-question fallback, separate Insights.
- [x] Real uploaded audio remains playable in the preview. Evidence: eight-second local audio loaded, full playback was unpaused, moment-at-six sought to approximately one second.
- [x] The dashboard compiles and the prototype is development-only. Evidence: production build passes; prototype strings/styles absent from built assets; development-only lazy import.

## Anti-claims

- Prototype actions must not mutate the database, Notion, or confirmed personal knowledge. Probe: inspect mutation paths and confirm the preview uses only temporary state.
- Sample memories or mock analysis must not be presented as verified facts about Mani. Probe: inspect preview labels and source/analysis panels.

## Decisions

UI branch of prototype skill; temporary React state; browser audio only; no new production APIs or tests. Existing source fetching stays in the host dashboard.

## Open questions

Does the simplified workspace give Mani enough control without adding complexity?

## Verification limits

All browser evidence above comes from Codex's native browser. LifeOS Interceptor was unavailable. Microphone recording and the unavailable local API's existing source playback were not verified. The preview illustrates AI/Notion workflows using labeled sample outputs; it does not implement the production spec or resolve its 25 tickets.
