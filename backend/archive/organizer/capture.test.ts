import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createApplication } from "./server";
import type { Providers } from "./providers";

const providers: Providers = {
  configured: true,
  transcribe: async () => ({ text: "Remember the orchard visit.", segments: [{ text: "Remember the orchard visit.", start: 7, end: 12 }] }),
  analyze: async () => ({ items: [], links: [] }),
};
const fixtures: ReturnType<typeof createApplication>[] = [];
const directories: string[] = [];
function setup(transport = providers, directory?: string) {
  if (!directory) { directory = mkdtempSync(join(tmpdir(), "organizer-capture-")); directories.push(directory); }
  const app = createApplication(directory, transport); fixtures.push(app); return app;
}
async function api(app: ReturnType<typeof setup>, path: string, method = "GET", body?: FormData | object) {
  return app.fetch(new Request("http://127.0.0.1:3011/api/" + path, { method, body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body), headers: body instanceof FormData ? undefined : { "Content-Type": "application/json" } }));
}
function selection(files: File[], text = "", mode = "historical", threadId = "") {
  const data = new FormData(); data.set("mode", mode); data.set("text", text);
  if (threadId) data.set("threadId", threadId);
  for (const file of files) data.append("files", file);
  return data;
}
afterEach(async () => {
  for (const fixture of fixtures) { await fixture.app.idle(); fixture.store.close(); }
  fixtures.length = 0;
  for (const directory of directories) {
    if (!resolve(directory).startsWith(join(tmpdir(), "organizer-capture-"))) throw new Error("Unsafe fixture path");
    rmSync(directory, { recursive: true, force: true });
  }
  directories.length = 0;
});

test("ambiguous written transcripts reject the complete selection before saving", async () => {
  const app = setup();
  const response = await api(app, "upload", "POST", selection([new File(["one"], "one.wav"), new File(["two"], "two.wav")], "My supplied transcript"));
  expect(response.status).toBe(400);
  const state = await (await api(app, "workspace")).json();
  expect(state.sources).toHaveLength(0); expect(state.batches).toHaveLength(0);
});

test("an oversized combined batch leaves no partial sources or batch", async () => {
  const app = setup();
  const bytes = new Uint8Array(26 * 1024 * 1024);
  const response = await api(app, "upload", "POST", selection([new File([bytes], "one.wav"), new File([bytes], "two.wav")]));
  expect(response.status).toBe(400);
  expect((await (await api(app, "workspace")).json()).sources).toHaveLength(0);
});

test("audio companions pair unambiguously and retain full transcript originals", async () => {
  const app = setup({ ...providers, transcribe: async () => { throw new Error("Unexpected transcription"); } });
  const transcript = JSON.stringify({ text: "The orchard was quiet.", segments: [{ text: "The orchard was quiet.", start: 4, end: 9 }, { text: "Bad timestamp", start: 8, end: 2 }] });
  const response = await api(app, "upload", "POST", selection([new File(["audio"], "visit.wav", { type: "audio/wav" }), new File([transcript], "visit.txt")]));
  expect(response.status).toBe(201);
  await app.app.idle();
  const state = await (await api(app, "workspace")).json();
  expect(state.sources).toHaveLength(1);
  expect(state.sources[0].text).toBe(transcript);
  expect(await (await api(app, `sources/${state.sources[0].id}/transcript`)).text()).toBe(transcript);
  const ambiguous = await api(app, "upload", "POST", selection([new File(["a"], "same.wav"), new File(["b"], "same.mp3"), new File([transcript], "same.json")]));
  expect(ambiguous.status).toBe(400);
  expect((await (await api(app, "workspace")).json()).sources).toHaveLength(1);
});

test("saved audio supports bounded seeking and preserves valid supplied timestamps", async () => {
  const app = setup();
  const transcript = { text: "The orchard was quiet.", segments: [{ text: "The orchard", start: 4, end: 6 }, { text: "was quiet.", start: 6, end: 9 }, { text: "invalid", start: 8, end: 2 }] };
  const response = await api(app, "upload", "POST", selection([new File([new Uint8Array([1, 2, 3, 4, 5])], "visit.wav", { type: "audio/wav" }), new File([JSON.stringify(transcript)], "visit.wav.json")]));
  const source = (await response.json()).sources[0]; await app.app.idle();
  expect((await (await api(app, `sources/${source.id}`)).json()).segments).toEqual(transcript.segments.slice(0, 2));
  const partial = await app.fetch(new Request(`http://127.0.0.1:3011/api/sources/${source.id}/audio`, { headers: { Range: "bytes=1-3" } }));
  expect(partial.status).toBe(206); expect(partial.headers.get("Content-Range")).toBe("bytes 1-3/5"); expect([...new Uint8Array(await partial.arrayBuffer())]).toEqual([2, 3, 4]);
  const invalid = await app.fetch(new Request(`http://127.0.0.1:3011/api/sources/${source.id}/audio`, { headers: { Range: "bytes=99-" } })); expect(invalid.status).toBe(416);
});

test("failed processing retains original audio and supplied transcript through restart, retry and concurrent duplicates", async () => {
  const app = setup({ ...providers, analyze: async () => { throw new Error("private provider details"); } });
  const audio = new File([new Uint8Array([9, 8, 7])], "history.wav", { type: "audio/wav" });
  const result = await (await api(app, "upload", "POST", selection([audio], "The old orchard journal."))).json();
  await app.app.idle();
  const sourceId = result.sources[0].id;
  const failed = await (await api(app, `sources/${sourceId}`)).json();
  expect(failed.status).toBe("failed"); expect(failed.error).not.toContain("private provider details");
  expect(await (await api(app, `sources/${sourceId}/transcript`)).text()).toBe("The old orchard journal.");
  const restarted = setup(providers, directories[0]);
  expect((await (await api(restarted, `sources/${sourceId}`)).json()).status).toBe("failed");
  await api(restarted, `sources/${sourceId}/retry`, "POST", {}); await restarted.app.idle();
  expect((await (await api(restarted, `sources/${sourceId}`)).json()).status).toBe("ready");
  expect([...new Uint8Array(await (await api(restarted, `sources/${sourceId}/audio`)).arrayBuffer())]).toEqual([9, 8, 7]);
  const duplicate = await (await api(restarted, "upload", "POST", selection([audio]))).json();
  expect(duplicate.duplicates).toBe(1); expect(duplicate.sources[0].id).toBe(sourceId);
  const concurrent = await Promise.all(["one", "two"].map(() => api(restarted, "upload", "POST", selection([new File(["A second unique journal."], "second.txt")]))));
  expect(concurrent.every((r) => r.status === 201)).toBe(true); await restarted.app.idle();
  expect((await (await api(restarted, "workspace")).json()).sources).toHaveLength(2);
});

test("restart exposes interrupted processing as retryable with its original recording intact", async () => {
  let resume!: () => void;
  const waiting = new Promise<void>((resolve) => { resume = resolve; });
  const app = setup({ ...providers, transcribe: async () => { await waiting; return { text: "The interrupted orchard journal.", segments: [] }; } });
  const result = await (await api(app, "upload", "POST", selection([new File(["original recording"], "interrupted.wav")]))).json();
  const sourceId = result.sources[0].id;
  expect((await (await api(app, `sources/${sourceId}`)).json()).status).toBe("transcribing");
  app.store.close(); fixtures.splice(fixtures.indexOf(app), 1);
  const restarted = setup(providers, directories[0]);
  try {
    const source = await (await api(restarted, `sources/${sourceId}`)).json(); expect(source.status).toBe("failed"); expect(source.error).toContain("interrupted");
    expect(await (await api(restarted, `sources/${sourceId}/audio`)).text()).toBe("original recording");
    await api(restarted, `sources/${sourceId}/retry`, "POST", {}); await restarted.app.idle();
    expect((await (await api(restarted, `sources/${sourceId}`)).json()).status).toBe("ready");
  } finally { resume(); await app.app.idle(); }
});
