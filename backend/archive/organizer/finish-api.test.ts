import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createApplication } from "./server";
import type { Providers } from "./providers";
const applications: ReturnType<typeof createApplication>[] = [];
const directories: string[] = [];
afterEach(async () => {
  for (const application of applications.splice(0)) { await application.app.idle(); application.store.close(); }
  for (const directory of directories.splice(0)) {
    if (!resolve(directory).startsWith(resolve(tmpdir()))) throw new Error("Unsafe test cleanup.");
    rmSync(directory, { recursive: true, force: true });
  }
});
function setup(analyze: Providers["analyze"]) {
  const directory = mkdtempSync(join(tmpdir(), "organizer-finish-test-"));
  directories.push(directory);
  const providers: Providers = { configured: true, analyze, transcribe: async () => { throw new Error("Unavailable in this fixture."); } };
  const application = createApplication(directory, providers);
  applications.push(application);
  return { application, directory, providers };
}
async function api(application: ReturnType<typeof createApplication>, path: string, method = "GET", body?: unknown) {
  const response = await application.fetch(new Request("http://127.0.0.1:3011/api/" + path, { method, headers: body instanceof FormData ? undefined : { "Content-Type": "application/json" }, body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body) }));
  return { status: response.status, body: await response.json() };
}
async function journal(application: ReturnType<typeof createApplication>, threadId: string, text: string) {
  const form = new FormData(); form.set("mode", "current"); form.set("threadId", threadId); form.set("text", text);
  const result = await api(application, "upload", "POST", form);
  expect(result.status).toBe(201);
  await application.app.idle();
  return result.body.sources[0];
}

test("a finish failure offers safe retry and manual paths without exposing provider exception text", async () => {
  const { application } = setup(async (_sources, _context, _items, mode) => {
    if (mode === "organize") throw new Error("Provider secret=fixture-only-secret URL https://private.example");
    return { items: [], links: [] };
  });
  const thread = (await api(application, "threads", "POST", { title: "Manual recovery" })).body;
  const source = await journal(application, thread.id, "I want to make orchard inventory understandable.");
  expect((await api(application, `threads/${thread.id}/finish`, "POST", {})).status).toBe(200);
  await application.app.idle();
  let state = (await api(application, "workspace")).body;
  expect(state.threads[0].error).not.toContain("fixture-only-secret");
  expect(state.threads[0].error).toContain("manually");
  expect(state.sources[0].text).toBe("I want to make orchard inventory understandable.");
  await api(application, `threads/${thread.id}/finish`, "POST", { manual: true });
  expect((await api(application, "items", "POST", { kind: "idea", title: "Explore clearer inventory", sourceId: source.id, quote: source.text })).status).toBe(201);
  state = (await api(application, "workspace")).body;
  expect(state.threads[0]).toMatchObject({ status: "finished", busy: false });
  expect(state.items[0].status).toBe("confirmed");
});

test("Finish considers every follow-up, preserves vague fragments for context, and safely extends approved work", async () => {
  let projectId = "";
  const { application, directory, providers } = setup(async (sources, _context, _items, mode) => ({
    items: mode === "organize" && sources.some(source => source.text.includes("north orchard")) ? [
      { kind: "task", title: "Draw the north orchard map", description: "The follow-up clarifies which map to draw under the chosen orchard project.", sourceId: sources[1].id, quote: sources[1].text, parentId: projectId },
      { kind: "task", title: "Clarify what to test", description: "The short fragment needs a test object before it becomes a task.", sourceId: sources[0].id, quote: "test it" },
    ] : [], links: [],
  }));
  projectId = (await api(application, "items", "POST", { kind: "project", title: "Orchard map" })).body.id;
  const thread = (await api(application, "threads", "POST", { title: "Map reflection" })).body;
  await journal(application, thread.id, "ஒரு map வேணும். test it");
  const followup = await journal(application, thread.id, "I mean the north orchard map. Draw it before collecting inventory.");
  expect((await api(application, "workspace")).body.items).toHaveLength(1);
  await api(application, `threads/${thread.id}/finish`, "POST", {});
  await application.app.idle();
  let state = (await api(application, "workspace")).body;
  const task = state.items.find((item: any) => item.kind === "task");
  expect(task).toMatchObject({ status: "suggested", parentId: projectId, sourceId: followup.id, quote: "I mean the north orchard map. Draw it before collecting inventory." });
  expect(state.items.find((item: any) => item.kind === "context")).toMatchObject({ status: "suggested", quote: "test it" });
  expect((await api(application, `items/${task.id}`, "PATCH", { status: "confirmed" })).status).toBe(200);
  await api(application, `threads/${thread.id}/reopen`, "POST", {});
  expect((await api(application, `items/${task.id}`, "PATCH", { done: true, lane: "Now" })).status).toBe(200);
  await journal(application, thread.id, "I finished drawing the north orchard map.");
  await api(application, `threads/${thread.id}/finish`, "POST", { manual: true });
  application.store.close(); applications.splice(applications.indexOf(application), 1);
  const restarted = createApplication(directory, providers); applications.push(restarted);
  state = (await api(restarted, "workspace")).body;
  expect(state.items.filter((item: any) => item.kind === "task")).toHaveLength(1);
  expect(state.items.find((item: any) => item.id === task.id)).toMatchObject({ status: "confirmed", done: true, lane: "Now", parentId: projectId });
  expect(state.sources.filter((source: any) => source.threadId === thread.id)).toHaveLength(3);
});

test("reopened synthesis respects a memory hidden from assistance within the current reflection", async () => {
  const { application } = setup(async (sources, _context, _items, mode) => ({ items: mode === "organize" ? [{ kind: "learning", title: "A reflected lesson", description: "Reflect on the supplied passage.", sourceId: sources[0].id, quote: sources[0].text }] : [], links: [] }));
  const thread = (await api(application, "threads", "POST", { title: "Private reflection" })).body;
  const source = await journal(application, thread.id, "I won a private orchard prize.");
  await api(application, `threads/${thread.id}/finish`, "POST", { manual: true });
  const memory = (await api(application, "items", "POST", { kind: "example", title: "A private event", sourceId: source.id, quote: source.text })).body;
  await api(application, `items/${memory.id}`, "PATCH", { hidden: true });
  await api(application, `threads/${thread.id}/reopen`, "POST", {});
  await api(application, `threads/${thread.id}/finish`, "POST", {});
  await application.app.idle();
  const state = (await api(application, "workspace")).body;
  expect(state.items.filter((item: any) => item.status === "suggested")).toHaveLength(0);
  expect(state.sources[0].text).toBe("I won a private orchard prize.");
});
