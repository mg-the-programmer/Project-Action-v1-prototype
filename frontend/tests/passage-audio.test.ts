import { expect, test } from "bun:test";
import { audio } from "../src/shared/workspace/presentation";
import { passageStart, passageTiming } from "../src/shared/types/organizer";

test("passage audio preserves fractional seconds without preceding audio", () => {
  const source = { id: "journal" };
  const url = "/api/sources/journal/audio";
  expect(audio(source, 231.58)).toBe(url + "#t=231.58");
  expect(audio(source, 1.25)).toBe(url + "#t=1.25");
  expect(audio(source, 0)).toBe(url + "#t=0");
  expect(audio(source)).toBe(url);
  expect(audio(source, NaN)).toBe(url);
  expect(audio(source, -1)).toBe(url);
});

test("the first quoted word controls playback within and across timed segments", () => {
  const source = {
    text: "முன்பு deep down\nபண்ணி பார்த்தா",
    segments: [
      { text: "முன்பு deep down", start: 230, wordStarts: [230, 231.58, 231.89] },
      { text: "பண்ணி பார்த்தா", start: 233, wordStarts: [233, 233.28] },
    ],
  };
  expect(passageStart(source, "deep  down பண்ணி")).toBe(231.58);
  expect(passageStart(source, "பார்த்தா")).toBe(233.28);
  expect(passageStart(source, "missing")).toBeUndefined();
  expect(passageStart({ ...source, segments: [] }, "deep down")).toBeUndefined();
  expect(passageStart({ ...source, segments: [{ text: "முன்பு deep down", start: 230 }] }, "deep down")).toBe(230);
});


test("passage playback ends at the next word or the end of its final segment", () => {
  const source = {
    text: "We can start here. Next we finish.",
    segments: [
      { text: "We can start here.", start: 4, end: 6, wordStarts: [4, 4.5, 5, 5.5] },
      { text: "Next we finish.", start: 8, end: 10, wordStarts: [8, 8.5, 9] },
    ],
  };
  expect(passageTiming(source, "can start")).toEqual({ start: 4.5, end: 5.5 });
  expect(passageTiming(source, "here. Next we")).toEqual({ start: 5.5, end: 9 });
  expect(passageTiming(source, "we finish.")).toEqual({ start: 8.5, end: 10 });
  expect(passageTiming(source, "missing")).toBeUndefined();
});
