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

test("moving or completing the chosen next task clears its selection and retains the earlier work record", async () => {
  const { application } = setup();
  const first = (await api(application, "items", "POST", { kind: "project", title: "Orchard map", currentState: "Sketch ready", outcome: "An orchard map", motivation: "Keep inventory clear" })).body;
  const second = (await api(application, "items", "POST", { kind: "idea", title: "Grower interviews" })).body;
  const task = (await api(application, "items", "POST", { kind: "task", title: "Draw the orchard", parentId: first.id })).body;
  await api(application, `items/${first.id}`, "PATCH", { nextTaskId: task.id });
  expect((await api(application, `items/${task.id}`, "PATCH", { parentId: second.id, lane: "Now" })).status).toBe(200);
  let state = (await api(application, "workspace")).body;
  expect(state.items.find((item: any) => item.id === first.id).nextTaskId).toBeUndefined();
  await api(application, `items/${second.id}`, "PATCH", { nextTaskId: task.id });
  await api(application, `items/${task.id}`, "PATCH", { done: true });
  state = (await api(application, "workspace")).body;
  expect(state.items.find((item: any) => item.id === second.id).nextTaskId).toBeUndefined();
  await api(application, `items/${task.id}`, "PATCH", { done: false });
  await api(application, `items/${first.id}`, "PATCH", { currentState: "A revised sketch", outcome: "A map for both orchards" });
  state = (await api(application, "workspace")).body;
  const project = state.items.find((item: any) => item.id === first.id);
  expect(project.history.at(-1)).toMatchObject({ title: "Orchard map", currentState: "Sketch ready", outcome: "An orchard map", motivation: "Keep inventory clear" });
  expect(state.items.find((item: any) => item.id === task.id)).toMatchObject({ parentId: second.id, lane: "Now", done: false });
});
function setup(directory = mkdtempSync(join(tmpdir(), "organizer-work-test-"))) {
  if (!directories.includes(directory)) directories.push(directory);
  const application = createApplication(directory, providers);
  applications.push(application);
  return { application, directory };
}
async function api(application: ReturnType<typeof createApplication>, path: string, method = "GET", body?: unknown) {
  const response = await application.fetch(new Request("http://127.0.0.1:3011/api/" + path, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }));
  return { status: response.status, body: await response.json() };
}

test("an idea can become chosen work with durable progress, motivation and an owner-selected next task", async () => {
  const { application, directory } = setup();
  const idea = (await api(application, "items", "POST", { kind: "idea", title: "Explore orchard mapping", lane: "Later", currentState: "A rough sketch", outcome: "A usable orchard map", motivation: "Make inventory less confusing" })).body;
  expect(idea).toMatchObject({ kind: "idea", currentState: "A rough sketch", outcome: "A usable orchard map", motivation: "Make inventory less confusing" });
  const project = await api(application, `items/${idea.id}`, "PATCH", { kind: "project", lane: "Now" });
  expect(project.status).toBe(200);
  expect(project.body.id).toBe(idea.id);
  const task = (await api(application, "items", "POST", { kind: "task", title: "Draw the north orchard", parentId: idea.id, lane: "Next" })).body;
  expect((await api(application, `items/${idea.id}`, "PATCH", { nextTaskId: task.id, currentState: "Ready to draw" })).status).toBe(200);
  application.store.close();
  applications.splice(applications.indexOf(application), 1);
  const restarted = setup(directory).application;
  const state = (await api(restarted, "workspace")).body;
  expect(state.items.find((item: any) => item.id === idea.id)).toMatchObject({ kind: "project", lane: "Now", nextTaskId: task.id, currentState: "Ready to draw", motivation: "Make inventory less confusing" });
});

test("work rejects dangling selections and changes that would strand confirmed children", async () => {
  const { application } = setup();
  const project = (await api(application, "items", "POST", { kind: "project", title: "Orchard map" })).body;
  const task = (await api(application, "items", "POST", { kind: "task", title: "Draw orchard", parentId: project.id })).body;
  expect((await api(application, `items/${project.id}`, "PATCH", { nextTaskId: "missing" })).status).toBe(400);
  expect((await api(application, `items/${project.id}`, "PATCH", { status: "dismissed" })).status).toBe(400);
  expect((await api(application, `items/${project.id}`, "PATCH", { kind: "learning" })).status).toBe(400);
  expect((await api(application, "items", "POST", { kind: "task", title: "No valid project", parentId: "missing" })).status).toBe(400);
  expect((await api(application, "items", "POST", { kind: "idea", title: "A lane chosen by AI", lane: "Urgent" })).status).toBe(400);
  expect((await api(application, `items/${task.id}`, "PATCH", { done: "yes" })).status).toBe(400);
  const state = (await api(application, "workspace")).body;
  expect(state.items).toHaveLength(2);
  expect(state.items.find((item: any) => item.id === project.id).status).toBe("confirmed");
});
