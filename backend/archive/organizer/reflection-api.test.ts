import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createApplication } from "./server";
import type { Providers } from "./providers";

const applications: ReturnType<typeof createApplication>[] = [];
const directories: string[] = [];
const providers: Providers = { configured: false, analyze: async () => ({ items: [], links: [] }), transcribe: async () => { throw new Error("Unavailable in this fixture."); } };
afterEach(async () => {
  for (const application of applications.splice(0)) { await application.app.idle(); application.store.close(); }
  for (const directory of directories.splice(0)) {
    if (!resolve(directory).startsWith(resolve(tmpdir()))) throw new Error("Unsafe test cleanup.");
    rmSync(directory, { recursive: true, force: true });
  }
});
function setup(directory = mkdtempSync(join(tmpdir(), "organizer-reflection-test-")), configuredProviders = providers) {
  if (!directories.includes(directory)) directories.push(directory);
  const application = createApplication(directory, configuredProviders);
  applications.push(application);
  return { application, directory };
}
async function api(application: ReturnType<typeof createApplication>, path: string, method = "GET", body?: unknown) {
  const response = await application.fetch(new Request("http://127.0.0.1:3011/api/" + path, { method, headers: body instanceof FormData ? undefined : { "Content-Type": "application/json" }, body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body) }));
  return { status: response.status, body: await response.json() };
}
async function journal(application: ReturnType<typeof createApplication>, text: string, threadId?: string, promptedBy?: string) {
  const form = new FormData();
  form.set("mode", threadId ? "current" : "historical");
  form.set("text", text);
  if (threadId) form.set("threadId", threadId);
  if (promptedBy) form.set("promptedBy", promptedBy);
  const result = await api(application, "upload", "POST", form);
  await application.app.idle();
  return result;
}

test("follow-ups remember the source that prompted them and retain independent originals after restart", async () => {
  const { application, directory } = setup();
  const historical = (await journal(application, "I mapped the orchard last year.")).body.sources[0];
  const thread = (await api(application, "threads", "POST", { title: "Reflect on inventory" })).body;
  const first = (await journal(application, "I want to revisit the orchard inventory.", thread.id, historical.id)).body.sources[0];
  const followup = await journal(application, "The map is useful; I need growers' feedback first.", thread.id, first.id);
  expect(followup.status).toBe(201);
  expect(followup.body.sources[0]).toMatchObject({ threadId: thread.id, promptedBy: first.id });
  application.store.close();
  applications.splice(applications.indexOf(application), 1);
  const restarted = setup(directory).application;
  const state = (await api(restarted, "workspace")).body;
  const entries = state.sources.filter((source: any) => source.threadId === thread.id);
  expect(entries.map((source: any) => source.id)).toEqual([first.id, followup.body.sources[0].id]);
  expect(entries[0].promptedBy).toBe(historical.id);
  expect(entries[1].originalFile).not.toBe(entries[0].originalFile);
  expect(state.items).toHaveLength(0);
  expect(state.threads.find((entry: any) => entry.id === thread.id).status).toBe("reflecting");
});

test("invalid follow-up prompts save no source and unrelated reflection stays usable without automatic work", async () => {
  const { application } = setup(undefined, { ...providers, configured: true, analyze: async sources => ({ items: [{ kind: "project", title: "Automatically chosen project", description: "The provider tried to choose work before finishing.", sourceId: sources[0].id, quote: sources[0].text }], links: [] }) });
  const other = (await api(application, "threads", "POST", { title: "Other unfinished reflection" })).body;
  const otherSource = (await journal(application, "A separate orchard thought.", other.id)).body.sources[0];
  const thread = (await api(application, "threads", "POST", { title: "No matching history" })).body;
  const missing = await journal(application, "Do not save this without a valid prompt.", thread.id, "missing");
  expect(missing.status).toBe(404);
  const unrelated = await journal(application, "Do not cross unfinished reflections.", thread.id, otherSource.id);
  expect(unrelated.status).toBe(400);
  expect((await api(application, "workspace")).body.sources).toHaveLength(1);
  const current = await journal(application, "I am considering the colors of a painting.", thread.id);
  expect(current.status).toBe(201);
  const state = (await api(application, "workspace")).body;
  expect(state.sources).toHaveLength(2);
  expect(state.items).toHaveLength(0);
  expect(state.links).toHaveLength(0);
});

test("a deliberately recalled source stays available when the follow-up uses different words", async () => {
  const { application } = setup(undefined, { ...providers, configured: true, analyze: async (sources, context) => ({ items: [], links: context.length ? [{ from: sources[0].id, to: context[0].id, fromQuote: sources[0].text, toQuote: context[0].text, label: "A moment I recalled", reason: "This earlier passage prompted the new reflection." }] : [] }) });
  const old = (await journal(application, "I completed my first marathon with friends.")).body.sources[0];
  const thread = (await api(application, "threads", "POST", { title: "Remember this moment" })).body;
  const followup = (await journal(application, "That feeling gives me hope today.", thread.id, old.id)).body.sources[0];
  const state = (await api(application, "workspace")).body;
  expect(state.links).toHaveLength(1);
  expect(state.links[0]).toMatchObject({ from: followup.id, to: old.id, status: "suggested", toQuote: "I completed my first marathon with friends." });
});
