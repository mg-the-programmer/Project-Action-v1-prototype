import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createApplication } from "./server";
import type { Analysis, Providers } from "./providers";

const applications: ReturnType<typeof createApplication>[] = [];
const directories: string[] = [];
afterEach(async () => {
  for (const application of applications.splice(0)) {
    await application.app.idle();
    application.store.close();
  }
  for (const directory of directories.splice(0)) {
    if (!resolve(directory).startsWith(resolve(tmpdir()))) throw new Error("Unsafe test cleanup.");
    rmSync(directory, { recursive: true, force: true });
  }
});

test("an asynchronous reminder cannot cite context corrected while analysis was running", async () => {
  let release!: (result: Analysis) => void;
  let requested!: () => void;
  const started = new Promise<void>(resolve => { requested = resolve; });
  let pending: Analysis;
  const { application } = setup(async (sources, context) => {
    if (!context.length) return { items: [], links: [] };
    pending = { items: [], links: [{ from: sources[0].id, to: context[0].id, label: "Orchard history", reason: "Remember the earlier orchard plan?", fromQuote: sources[0].text, toQuote: context[0].text }] };
    requested();
    return new Promise<Analysis>(resolve => { release = resolve; });
  });
  const old = await upload(application, "Earlier orchard inventory plan.");
  const thread = (await api(application, "threads", "POST", { title: "Today's reflection" })).body;
  const form = new FormData();
  form.set("mode", "current");
  form.set("threadId", thread.id);
  form.set("text", "Continue the orchard inventory plan.");
  await api(application, "upload", "POST", form);
  await started;
  const correction = await api(application, `sources/${old.id}`, "PATCH", { text: "The earlier orchard plan was transcribed incorrectly." });
  release(pending!);
  await application.app.idle();
  expect(correction.status).toBe(200);
  const state = (await api(application, "workspace")).body;
  expect(state.links).toHaveLength(0);
  expect(state.sources.find((source: any) => source.threadId === thread.id)).toMatchObject({ status: "failed", error: expect.stringContaining("changed") });
});
function setup(analyze: Providers["analyze"]) {
  const directory = mkdtempSync(join(tmpdir(), "organizer-review-test-"));
  directories.push(directory);
  const providers: Providers = {
    configured: true,
    analyze,
    transcribe: async () => { throw new Error("No audio transport configured for this fixture."); },
  };
  const application = createApplication(directory, providers);
  applications.push(application);
  return { application, providers, directory };
}
async function api(application: ReturnType<typeof createApplication>, path: string, method = "GET", body?: unknown) {
  const response = await application.fetch(new Request("http://127.0.0.1:3011/api/" + path, {
    method,
    headers: body instanceof FormData ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
  }));
  return { status: response.status, body: await response.json() };
}
async function upload(application: ReturnType<typeof createApplication>, text: string) {
  const form = new FormData();
  form.set("mode", "historical");
  form.append("files", new File([text], "journal.txt"));
  const result = await api(application, "upload", "POST", form);
  expect(result.status).toBe(201);
  await application.app.idle();
  return result.body.sources[0];
}

test("review decisions survive new English wording and changed quote boundaries on the same passage", async () => {
  let version = 0;
  const { application, directory, providers } = setup(async sources => ({
    items: [{ kind: "idea", title: version ? "Map the orchard" : "Explore orchard inventory", description: "Make the inventory easier to navigate.", sourceId: sources[0].id, quote: version ? "map the orchard inventory" : "I want to map the orchard inventory." }],
    links: [],
  }));
  const source = await upload(application, "I want to map the orchard inventory. I will interview growers next week.");
  const before = (await api(application, "workspace")).body;
  const proposal = before.items[0];
  expect((await api(application, `items/${proposal.id}`, "PATCH", { status: "dismissed", title: "My saved interpretation" })).status).toBe(200);
  version++;
  await api(application, `sources/${source.id}/retry`, "POST");
  await application.app.idle();
  application.store.close();
  applications.splice(applications.indexOf(application), 1);
  const restarted = createApplication(directory, providers);
  applications.push(restarted);
  const after = (await api(restarted, "workspace")).body;
  expect(after.items).toHaveLength(1);
  expect(after.items[0]).toMatchObject({ id: proposal.id, status: "dismissed", title: "My saved interpretation", quote: "I want to map the orchard inventory." });
  expect(after.sources[0].analysisVersion).toBe(2);
});

test("pending suggestions improve while a new source passage remains a separate review decision", async () => {
  let version = 0;
  const { application } = setup(async sources => ({
    items: [{ kind: "idea", title: version ? "A clearer inventory plan" : "Inventory", description: version ? "Map the inventory before asking growers." : "Explore inventory.", sourceId: sources[0].id, quote: "Map the orchard inventory." }, ...(version > 1 ? [{ kind: "idea" as const, title: "Interview growers", description: "Learn how growers record their inventory.", sourceId: sources[0].id, quote: "Interview growers next week." }] : [])], links: [],
  }));
  const source = await upload(application, "Map the orchard inventory. Interview growers next week.");
  const proposal = (await api(application, "workspace")).body.items[0];
  version = 1;
  await api(application, `sources/${source.id}/retry`, "POST");
  await application.app.idle();
  let state = (await api(application, "workspace")).body;
  expect(state.items).toHaveLength(1);
  expect(state.items[0]).toMatchObject({ id: proposal.id, title: "A clearer inventory plan", status: "suggested" });
  await api(application, `items/${proposal.id}`, "PATCH", { status: "confirmed", title: "My chosen plan" });
  version = 2;
  await api(application, `sources/${source.id}/retry`, "POST");
  await application.app.idle();
  state = (await api(application, "workspace")).body;
  expect(state.items).toHaveLength(2);
  expect(state.items[0]).toMatchObject({ id: proposal.id, title: "My chosen plan", status: "confirmed", quote: "Map the orchard inventory." });
  expect(state.items[1]).toMatchObject({ title: "Interview growers", status: "suggested", quote: "Interview growers next week." });
});

test("source-backed knowledge endpoints keep reminder evidence and decisions through reanalysis", async () => {
  let learningId = "";
  const { application } = setup(async (sources, context) => ({
    items: [],
    links: learningId && context.length ? [{ from: sources[0].id, to: learningId, label: "Inventory lesson", reason: "Remember the inventory lesson you confirmed?", fromQuote: sources[0].text, toQuote: context[0].text }] : [],
  }));
  const old = await upload(application, "Map the orchard before collecting inventory.");
  const learning = await api(application, "items", "POST", { kind: "learning", title: "Map first", sourceId: old.id, quote: old.text });
  learningId = learning.body.id;
  const current = await upload(application, "I am planning another orchard inventory.");
  let state = (await api(application, "workspace")).body;
  expect(state.links).toHaveLength(1);
  const link = state.links[0];
  expect((await api(application, `links/${link.id}`, "PATCH", { status: "confirmed" })).status).toBe(200);
  await api(application, `sources/${current.id}/retry`, "POST");
  await application.app.idle();
  state = (await api(application, "workspace")).body;
  expect(state.links).toHaveLength(1);
  expect(state.links[0]).toMatchObject({ id: link.id, status: "confirmed", to: learningId, toQuote: "Map the orchard before collecting inventory." });
  await api(application, `items/${learningId}`, "PATCH", { status: "dismissed" });
  const correction = await api(application, `sources/${old.id}`, "PATCH", { text: "Replace the earlier orchard lesson." });
  expect(correction.status).toBe(400);
  expect(correction.body.detail).toContain("follow-up");
});

test("promoting a reviewed idea does not make its old suggestion return on reanalysis", async () => {
  const { application } = setup(async sources => ({ items: [{ kind: "idea", title: "Explore inventory", description: "Explore the orchard inventory project.", sourceId: sources[0].id, quote: sources[0].text }], links: [] }));
  const source = await upload(application, "Build an orchard inventory map.");
  const item = (await api(application, "workspace")).body.items[0];
  expect((await api(application, `items/${item.id}`, "PATCH", { kind: "project", status: "confirmed", title: "Ship the orchard map" })).status).toBe(200);
  await api(application, `sources/${source.id}/retry`, "POST");
  await application.app.idle();
  const state = (await api(application, "workspace")).body;
  expect(state.items).toHaveLength(1);
  expect(state.items[0]).toMatchObject({ id: item.id, kind: "project", status: "confirmed", title: "Ship the orchard map" });
});

test("a knowledge connection cannot borrow an unrelated passage from the same source", async () => {
  let learningId = "";
  const { application } = setup(async (sources, context) => ({ items: [], links: context.length ? [{ from: sources[0].id, to: learningId, label: "Supposed lesson", reason: "This passage may relate to your lesson.", fromQuote: sources[0].text, toQuote: "I enjoyed the seaside holiday." }] : [] }));
  const old = await upload(application, "Map the orchard inventory first. I enjoyed the seaside holiday.");
  learningId = (await api(application, "items", "POST", { kind: "learning", title: "Map first", sourceId: old.id, quote: "Map the orchard inventory first." })).body.id;
  await upload(application, "I am mapping orchard inventory.");
  expect((await api(application, "workspace")).body.links).toHaveLength(0);
});
