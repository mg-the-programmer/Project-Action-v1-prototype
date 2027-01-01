import { expect, test } from "bun:test";
import { buildSketch, type Edge } from "../src/app/(workspace)/home/_components/reflection-sketch";

const passage = (quote: string, sourceId = "today") => ({ sourceId, version: 1, quote });
const empty = { nodes: [], connections: [] };
const today = passage("I couldn't focus on like, uh, practicing. I'm thinking about taking a break.");
const earlier = passage("I want to play for my friends.", "music");
const direct: Edge = { id: "one", from: earlier, to: today, label: "Music", reason: "Practicing music" };
const remote: Edge = { id: "two", from: earlier, to: passage("I love gardening.", "garden"), label: "Hobbies", reason: "" };

test("a direct motive, a blocker and a possible choice keep the original audio passages", () => {
  const sketch = buildSketch(today, { nodes: [], connections: [remote, direct] });
  expect(sketch.root.cues[0].passage).toEqual(earlier);
  expect(sketch.branches).toHaveLength(1);
  expect(sketch.branches[0].cues[0].text).toBe("I couldn't focus on practicing");
  expect(sketch.branches[0].cues[0].passage.quote).toContain("like, uh,");
  expect(sketch.end?.label).toBe("What I’m considering");
  expect(sketch.end?.cues[0].text).toBe("Taking a break");
});

test("a deeper passage is used only when explicitly chosen and still available", () => {
  const sketch = buildSketch(today, { nodes: [], connections: [direct, remote] }, "btwo");
  expect(sketch.root.cues[0].passage).toEqual(remote.to);
  expect(sketch.end?.cues[0].passage.sourceId).toBe("today");
  expect(buildSketch(today, empty, "btwo").pinned).toBe(false);
});

test("questions stay open and an unlinked recording still has a sketch", () => {
  const sketch = buildSketch(passage("Should I move?"), empty);
  expect(sketch.root.label).toBe("My question");
  expect(sketch.end).toBeUndefined();
  expect(sketch.branches).toHaveLength(0);
});

test("a single sentence can hold different thoughts without adding a suggestion", () => {
  const sketch = buildSketch(passage("I want to paint but I can't find a brush, so I'll borrow one."), empty);
  expect(sketch.root.cues[0].text).toBe("I want to paint");
  expect(sketch.branches[0].cues[0].text).toBe("I can't find a brush");
  expect(sketch.end?.cues[0].text).toBe("I'll borrow one");
});

test("an earlier comparison can supply a short cue while the Tamil passage stays intact", () => {
  const link = { ...direct, from: passage("நண்பர்களுடன் சேர்ந்து பாடலாம்.", "singing"),
    reason: "You previously considered singing with friends; today you want to rest." };
  const sketch = buildSketch(today, { nodes: [], connections: [link] });
  expect(sketch.branches[0].cues[0].text).toBe("Singing with friends");
  expect(sketch.branches[0].cues[0].passage).toEqual(link.from);
});
