import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createApplication } from "./server";
import type { Providers } from "./providers";
import type { MemoryProvider } from "./memory";

const applications: ReturnType<typeof createApplication>[] = [];
const directories: string[] = [];
afterEach(async () => {
  for (const application of applications.splice(0)) { await application.app.idle(); application.store.close(); }
  for (const directory of directories.splice(0)) {
    if (!resolve(directory).startsWith(resolve(tmpdir()))) throw new Error("Unsafe test cleanup.");
    rmSync(directory, { recursive: true, force: true });
  }
});
function setup(analyze: Providers["analyze"], memory: MemoryProvider) {
  const directory = mkdtempSync(join(tmpdir(), "organizer-achievement-test-"));
  directories.push(directory);
  const providers: Providers = { configured: true, analyze, transcribe: async () => { throw new Error("Unavailable in this fixture."); } };
  const application = createApplication(directory, providers, { memory });
  applications.push(application);
  return { application, directory, providers };
}
async function api(application: ReturnType<typeof createApplication>, path: string, method = "GET", body?: unknown) {
  const response = await application.fetch(new Request("http://127.0.0.1:3011/api/" + path, { method, headers: body instanceof FormData ? undefined : { "Content-Type": "application/json" }, body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body) }));
  return { status: response.status, body: await response.json() };
}
async function journal(application: ReturnType<typeof createApplication>, text: string, current = true) {
  const thread = current ? (await api(application, "threads", "POST", { title: "A current feeling" })).body : undefined;
  const form = new FormData(); form.set("mode", current ? "current" : "historical"); form.set("text", text);
  if (thread) form.set("threadId", thread.id);
  const result = await api(application, "upload", "POST", form);
  expect(result.status).toBe(201);
  await application.app.idle();
  return result.body.sources[0];
}

test("a relevant owner-entered achievement provides inspectable original evidence that survives an edit and restart", async () => {
  let achievementId = "";
  const memory: MemoryProvider = { configured: true, rank: async (_query, candidates) => candidates.filter(candidate => candidate.id === achievementId).map(candidate => ({ id: candidate.id, score: 0.9 })) };
  const { application, directory, providers } = setup(async (sources, _context, items, mode) => ({ items: [], links: mode === "recall" && items.some(item => item.id === achievementId) ? [{ from: sources[0].id, to: achievementId, label: "A real earlier completion", reason: "Today feels difficult. Remember completing the orchard map? It is one concrete earlier moment, if revisiting it helps.", fromQuote: sources[0].text, toQuote: "I completed the orchard map and shared it with three growers." }] : [] }), memory);
  const achievement = (await api(application, "items", "POST", { kind: "achievement", title: "Completed the orchard map", event: "I completed the orchard map and shared it with three growers.", description: "A useful finished project", eventDate: "2026-08-15" })).body;
  achievementId = achievement.id;
  await journal(application, "I feel stuck and never finish anything.");
  let state = (await api(application, "workspace")).body;
  expect(state.links).toHaveLength(1);
  const link = state.links[0];
  expect(link).toMatchObject({ to: achievement.id, status: "suggested", toQuote: "I completed the orchard map and shared it with three growers." });
  expect((await api(application, `links/${link.id}`, "PATCH", { status: "confirmed" })).status).toBe(200);
  await api(application, `items/${achievement.id}`, "PATCH", { event: "I completed the orchard map and shared it with four growers.", eventDate: "2026-08-16" });
  expect((await api(application, `links/${link.id}`, "PATCH", { status: "confirmed" })).status).toBe(200);
  application.store.close(); applications.splice(applications.indexOf(application), 1);
  const restarted = createApplication(directory, providers, { memory }); applications.push(restarted);
  state = (await api(restarted, "workspace")).body;
  expect(state.links[0]).toMatchObject({ status: "confirmed", toQuote: "I completed the orchard map and shared it with three growers.", toVersion: 1 });
  expect(state.items[0].history[0]).toMatchObject({ event: "I completed the orchard map and shared it with three growers.", eventDate: "2026-08-15" });
  expect(state.items[0].eventDate).toBe("2026-08-16");
});

test("semantic achievement recall includes its cited source even when source retrieval finds no match", async () => {
  let achievementId = "";
  const memory: MemoryProvider = { configured: true, rank: async (_query, candidates) => candidates.filter(candidate => candidate.id === achievementId).map(candidate => ({ id: candidate.id, score: 0.94 })) };
  const { application } = setup(async (sources, context, items, mode) => ({ items: [], links: mode === "recall" && items.some(item => item.id === achievementId) && context.some(source => source.text.includes("I completed my first marathon")) ? [{ from: sources[0].id, to: achievementId, label: "An earlier finish", reason: "Feeling unable to finish is hard. Your journal describes one earlier completion that may be helpful to revisit.", fromQuote: sources[0].text, toQuote: "I completed my first marathon with friends." }] : [] }), memory);
  const old = await journal(application, "I completed my first marathon with friends.", false);
  achievementId = (await api(application, "items", "POST", { kind: "achievement", title: "First marathon", sourceId: old.id, quote: old.text, eventDate: "2025-04-06" })).body.id;
  const current = await journal(application, "நான் எதையும் முடிக்க மாட்டேன். Today I feel I never finish anything.");
  const state = (await api(application, "workspace")).body;
  expect(state.links).toHaveLength(1);
  expect(state.links[0]).toMatchObject({ from: current.id, to: achievementId, toQuote: "I completed my first marathon with friends.", toVersion: 1 });
});

test("counterexamples reject unsupported, unconfirmed and unrelated achievements and respect irrelevance until restoration", async () => {
  let achievementId = "";
  let relevant = true;
  let quote = "I completed the orchard map.";
  const memory: MemoryProvider = { configured: true, rank: async (_query, candidates) => relevant ? candidates.filter(candidate => candidate.id === achievementId).map(candidate => ({ id: candidate.id, score: 0.9 })) : [] };
  const { application } = setup(async (sources, _context, _items, mode) => ({ items: [], links: mode === "recall" ? [{ from: sources[0].id, to: achievementId, label: "An earlier achievement", reason: "Today is difficult; this real earlier event may be useful if it still fits.", fromQuote: sources[0].text, toQuote: quote }] : [] }), memory);
  achievementId = (await api(application, "items", "POST", { kind: "achievement", title: "Completed an orchard map", event: quote })).body.id;
  quote = "I won an invented international prize.";
  await journal(application, "I never finish useful work.");
  expect((await api(application, "workspace")).body.links).toHaveLength(0);
  quote = "I completed the orchard map.";
  await api(application, `items/${achievementId}`, "PATCH", { status: "suggested" });
  await journal(application, "I feel unable to finish any work.");
  expect((await api(application, "workspace")).body.links).toHaveLength(0);
  await api(application, `items/${achievementId}`, "PATCH", { status: "confirmed" });
  relevant = false;
  await journal(application, "I am thinking about which vegetables to plant.");
  expect((await api(application, "workspace")).body.links).toHaveLength(0);
  relevant = true;
  await journal(application, "I feel I never complete anything.");
  let state = (await api(application, "workspace")).body;
  expect(state.links).toHaveLength(1);
  const link = state.links[0];
  await api(application, `links/${link.id}`, "PATCH", { status: "irrelevant", comment: "Please stop using this event as encouragement." });
  await journal(application, "Nothing I start ever gets finished.");
  state = (await api(application, "workspace")).body;
  expect(state.links).toHaveLength(1);
  expect(state.links[0]).toMatchObject({ status: "irrelevant", comments: [{ text: "Please stop using this event as encouragement.", at: expect.any(String) }] });
  await api(application, `links/${link.id}`, "PATCH", { status: "suggested", comment: "I would like to reconsider it." });
  await journal(application, "Today I feel stuck about finishing another map.");
  state = (await api(application, "workspace")).body;
  expect(state.links).toHaveLength(2);
  expect(state.links[0].comments).toHaveLength(2);
});

test("achievement dates distinguish explicit original dates from unknown dates and saved times", async () => {
  const { application } = setup(async sources => ({ items: [{ kind: "achievement", title: "Completed the orchard map", description: "An accomplishment described in the original journal.", event: "Completed a useful map", sourceId: sources[0].id, quote: sources[0].text, eventDate: sources[0].text.includes("2024-05-12") ? "2024-05-12" : "2026-10-09" }], links: [] }), { configured: false, rank: async () => [] });
  const dated = await journal(application, "On 2024-05-12 I completed the orchard map.", false);
  const unknown = await journal(application, "I completed the orchard map after several attempts.", false);
  const manual = (await api(application, "items", "POST", { kind: "achievement", title: "First harvest", event: "I finished my first harvest." })).body;
  const state = (await api(application, "workspace")).body;
  expect(state.items.find((item: any) => item.sourceId === dated.id)).toMatchObject({ status: "suggested", eventDate: "2024-05-12", event: "Completed a useful map" });
  expect(state.items.find((item: any) => item.sourceId === unknown.id).eventDate).toBeUndefined();
  expect(manual.eventDate).toBeUndefined();
  expect(manual.createdAt).toEqual(expect.any(String));
  expect((await api(application, `items/${manual.id}`, "PATCH", { eventDate: "2025-02-30" })).status).toBe(400);
});

test("a current journal can identify an existing owner-entered project using its saved description", async () => {
  let projectId = "";
  const { application } = setup(async sources => ({ items: [], links: projectId ? [{ from: sources[0].id, to: projectId, label: "Continue the existing guide", reason: "This journal may continue the project whose description you saved; review the match before choosing work.", fromQuote: sources[0].text, toQuote: "Create an orchard guide growers can follow." }] : [] }), { configured: false, rank: async () => [] });
  projectId = (await api(application, "items", "POST", { kind: "project", title: "Orchard guide", description: "Create an orchard guide growers can follow." })).body.id;
  const source = await journal(application, "I want to continue drafting the orchard guide.");
  const state = (await api(application, "workspace")).body;
  expect(state.items).toHaveLength(1);
  expect(state.links).toHaveLength(1);
  expect(state.links[0]).toMatchObject({ from: source.id, to: projectId, status: "suggested", toQuote: "Create an orchard guide growers can follow." });
  expect((await api(application, `links/${state.links[0].id}`, "PATCH", { status: "confirmed" })).status).toBe(200);
});

test("an achievement keeps its cited historical note version and reviewed reminder through note refresh and retry", async () => {
  let achievementId = "";
  const memory: MemoryProvider = { configured: true, rank: async (_query, candidates) => candidates.filter(candidate => candidate.id === achievementId).map(candidate => ({ id: candidate.id, score: 0.9 })) };
  const { application } = setup(async (sources, _context, items, mode) => ({ items: [], links: mode === "recall" && items.some(item => item.id === achievementId) ? [{ from: sources[0].id, to: achievementId, label: "An earlier completion", reason: "This confirmed achievement is a concrete earlier event you can revisit if it helps today.", fromQuote: sources[0].text, toQuote: "I completed my first marathon with friends." }] : [] }), memory);
  async function note(text: string) {
    const form = new FormData(); form.set("mode", "historical");
    form.append("files", new File([text], "Marathon 11111111111111111111111111111111.md"));
    const result = await api(application, "upload", "POST", form);
    expect(result.status).toBe(201); await application.app.idle(); return result.body.sources[0];
  }
  const original = await note("# Marathon\n\nI completed my first marathon with friends.");
  achievementId = (await api(application, "items", "POST", { kind: "achievement", title: "First marathon", sourceId: original.id, quote: "I completed my first marathon with friends." })).body.id;
  const current = await journal(application, "I feel I never finish anything.");
  let state = (await api(application, "workspace")).body;
  const link = state.links[0];
  expect((await api(application, `links/${link.id}`, "PATCH", { status: "confirmed" })).status).toBe(200);
  await note("# Marathon\n\nI later helped organize a shorter race.");
  await api(application, `sources/${current.id}/retry`, "POST"); await application.app.idle();
  state = (await api(application, "workspace")).body;
  expect(state.links).toHaveLength(1);
  expect(state.links[0]).toMatchObject({ id: link.id, status: "confirmed", toVersion: 1, toQuote: "I completed my first marathon with friends." });
  expect(state.items[0]).toMatchObject({ status: "confirmed", sourceVersion: 1, quote: "I completed my first marathon with friends." });
  expect(state.sources.find((source: any) => source.id === original.id).sourceVersion).toBe(2);
});
