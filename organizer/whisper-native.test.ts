import { expect, spyOn, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApplication } from "./server";
import { ConfiguredProviders } from "./providers";

// Run explicitly with ORGANIZER_RUN_SLOW_NATIVE_TEST=1: the installed Bun idle
// timer is five minutes and cannot be shortened on Bun 1.3.12.
const nativeTest = process.env.ORGANIZER_RUN_SLOW_NATIVE_TEST === "1" ? test : test.skip;

async function withLocalProvider(delay: number, work: (app: ReturnType<typeof createApplication>) => Promise<void>) {
  const directory = mkdtempSync(join(tmpdir(), "action-whisper-native-"));
  const previousKey = process.env.OPENAI_API_KEY;
  const previousBase = process.env.OPENAI_BASE_URL;
  const provider = Bun.serve({
    hostname: "127.0.0.1", port: 0, idleTimeout: 0,
    async fetch(request) {
      if (new URL(request.url).pathname === "/v1/chat/completions")
        return Response.json({ choices: [{ message: { content: '{"items":[],"links":[]}' } }] });
      const form = await request.formData();
      const recording = form.get("file");
      if (request.headers.get("Authorization") !== "Bearer native-fixture-key"
        || form.get("model") !== "whisper-1" || !(recording instanceof File)
        || await recording.text() !== "fictional original audio")
        return Response.json({ error: { code: "invalid_request" } }, { status: 400 });
      await Bun.sleep(delay);
      return Response.json({ text: "A fictional orchard morning", segments: [{ text: "A fictional orchard morning", start: 2, end: 6 }] });
    },
  });
  process.env.OPENAI_API_KEY = "native-fixture-key";
  process.env.OPENAI_BASE_URL = new URL("/v1", provider.url).href;
  const app = createApplication(directory, new ConfiguredProviders(), { memory: { configured: false, rank: async () => [] } });
  try { await work(app); }
  finally {
    await app.app.idle(); app.store.close(); provider.stop(true);
    rmSync(directory, { recursive: true, force: true });
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previousKey;
    if (previousBase === undefined) delete process.env.OPENAI_BASE_URL; else process.env.OPENAI_BASE_URL = previousBase;
  }
}

async function upload(app: ReturnType<typeof createApplication>) {
  const form = new FormData();
  form.append("files", new File(["fictional original audio"], "fictional-recording.wav", { type: "audio/wav" }));
  const uploaded = await app.fetch(new Request("http://127.0.0.1:3011/api/upload", { method: "POST", body: form }));
  expect(uploaded.status).toBe(201);
  return (await uploaded.json() as any).sources[0];
}

nativeTest("a Whisper response beyond Bun's five-minute native idle limit saves its transcript and playable original", async () => {
  await withLocalProvider(310000, async app => {
    const source = await upload(app);
    await app.app.idle();
    const saved = await (await app.fetch(new Request("http://127.0.0.1:3011/api/workspace"))).json() as any;
    expect(saved.sources[0].status).toBe("ready");
    expect(saved.sources[0].text).toBe("A fictional orchard morning");
    expect(saved.sources[0].segments).toEqual([{ text: "A fictional orchard morning", start: 2, end: 6 }]);
    const original = await app.fetch(new Request(`http://127.0.0.1:3011/api/sources/${source.id}/audio`));
    expect(await original.text()).toBe("fictional original audio");
  });
}, 330000);

nativeTest("the whole-request deadline still cancels native Whisper transport and preserves its original", async () => {
  // Substitute only the clock boundary, so the real native AbortSignal/fetch
  // cancellation can be checked without another ten-minute wait.
  const nativeTimeout = AbortSignal.timeout.bind(AbortSignal);
  const clock = spyOn(AbortSignal, "timeout").mockImplementation(() => nativeTimeout(100));
  try {
    await withLocalProvider(1000, async app => {
      const source = await upload(app);
      await app.app.idle();
      const saved = await (await app.fetch(new Request("http://127.0.0.1:3011/api/workspace"))).json() as any;
      expect(saved.sources[0].status).toBe("failed");
      expect(saved.sources[0].error).toContain("Transcription timed out");
      expect(saved.sources[0].error).toContain("Your recording is saved");
      const original = await app.fetch(new Request(`http://127.0.0.1:3011/api/sources/${source.id}/audio`));
      expect(await original.text()).toBe("fictional original audio");
    });
  } finally { clock.mockRestore(); }
});
