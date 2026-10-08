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
function setup(directory = mkdtempSync(join(tmpdir(), "organizer-direction-test-")), configuredProviders = providers) {
  if (!directories.includes(directory)) directories.push(directory);
  const application = createApplication(directory, configuredProviders);
  applications.push(application);
  return { application, directory };
}
async function api(application: ReturnType<typeof createApplication>, path: string, method = "GET", body?: unknown) {
  const response = await application.fetch(new Request("http://127.0.0.1:3011/api/" + path, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }));
  return { status: response.status, body: await response.json() };
}

test("confirmed Direction, project alignment and Persona links retain revisions after restart", async () => {
  const { application, directory } = setup();
  const mission = (await api(application, "items", "POST", { kind: "goal", directionType: "mission", title: "Make ideas understandable" })).body;
  expect(mission).toMatchObject({ kind: "goal", directionType: "mission", status: "confirmed" });
  const goal = (await api(application, "items", "POST", { kind: "goal", title: "Publish an orchard guide", currentState: "A draft", outcome: "A guide growers can use", finishCriteria: "Three growers can locate every orchard", eventDate: "2026-10-08" })).body;
  const project = (await api(application, "items", "POST", { kind: "project", title: "Orchard guide", goalIds: [goal.id] })).body;
  const persona = (await api(application, "items", "POST", { kind: "belief", personaType: "framework", theme: "Clarity", title: "Start from examples", directionIds: [mission.id, goal.id] })).body;
  expect(project.goalIds).toEqual([goal.id]);
  expect(persona).toMatchObject({ personaType: "framework", theme: "Clarity", directionIds: [mission.id, goal.id] });
  await api(application, `items/${goal.id}`, "PATCH", { currentState: "Reviewed draft", outcome: "A guide for both orchards", finishCriteria: "Five growers can locate both orchards" });
  application.store.close();
  applications.splice(applications.indexOf(application), 1);
  const restarted = setup(directory).application;
  const state = (await api(restarted, "workspace")).body;
  const revised = state.items.find((item: any) => item.id === goal.id);
  expect(revised).toMatchObject({ directionType: "goal", currentState: "Reviewed draft", outcome: "A guide for both orchards", finishCriteria: "Five growers can locate both orchards" });
  expect(revised.history.at(-1)).toMatchObject({ currentState: "A draft", outcome: "A guide growers can use", finishCriteria: "Three growers can locate every orchard", eventDate: "2026-10-08" });
  const context = (await api(restarted, "context?query=orchard")).body;
  expect(context.direction.map((item: any) => item.id)).toEqual(expect.arrayContaining([mission.id, goal.id]));
});

test("alignment requires confirmed goal identities and unaligned exploration remains usable", async () => {
  const { application } = setup();
  const mission = (await api(application, "items", "POST", { kind: "goal", directionType: "mission", title: "Explain ideas" })).body;
  const goal = (await api(application, "items", "POST", { kind: "goal", title: "Write the orchard guide" })).body;
  const idea = (await api(application, "items", "POST", { kind: "idea", title: "Try a visual essay" })).body;
  expect(idea.goalIds || []).toEqual([]);
  expect((await api(application, `items/${idea.id}`, "PATCH", { goalIds: [mission.id] })).status).toBe(400);
  expect((await api(application, `items/${idea.id}`, "PATCH", { goalIds: ["missing"] })).status).toBe(400);
  expect((await api(application, `items/${idea.id}`, "PATCH", { goalIds: [goal.id, goal.id] })).body.goalIds).toEqual([goal.id]);
  expect((await api(application, `items/${idea.id}`, "PATCH", { goalIds: [] })).body.goalIds).toEqual([]);
  await api(application, `items/${goal.id}`, "PATCH", { status: "dismissed" });
  expect((await api(application, `items/${idea.id}`, "PATCH", { goalIds: [goal.id] })).status).toBe(400);
  expect((await api(application, "items", "POST", { kind: "goal", title: "Invalid Direction", directionType: "priority" })).status).toBe(400);
  expect((await api(application, "items", "POST", { kind: "belief", title: "Invalid Persona", personaType: "identity" })).status).toBe(400);
  const state = (await api(application, "workspace")).body;
  expect(state.items).toHaveLength(3);
});

test("AI Direction and project alignment remain evidence-backed proposals until owner review", async () => {
  let goalId = "";
  const { application } = setup(undefined, { ...providers, configured: true, analyze: async sources => ({ items: [{ kind: "goal", directionType: "challenge", title: "Make the inventory easier to follow", description: "The journal describes confusion with orchard inventory.", sourceId: sources[0].id, quote: sources[0].text }, { kind: "project", title: "Draft the orchard guide", description: "This guide could advance the confirmed publishing goal.", outcome: "A guide growers can follow", currentState: "An initial draft", goalIds: [goalId], sourceId: sources[0].id, quote: sources[0].text }], links: [] }) });
  goalId = (await api(application, "items", "POST", { kind: "goal", title: "Publish the orchard guide" })).body.id;
  const form = new FormData();
  form.set("mode", "historical");
  form.set("text", "Orchard inventory is confusing. I have an initial draft of a guide growers can follow.");
  const response = await application.fetch(new Request("http://127.0.0.1:3011/api/upload", { method: "POST", body: form }));
  expect(response.status).toBe(201);
  await application.app.idle();
  let state = (await api(application, "workspace")).body;
  const challenge = state.items.find((item: any) => item.directionType === "challenge");
  expect(challenge).toMatchObject({ status: "suggested", kind: "goal", quote: "Orchard inventory is confusing. I have an initial draft of a guide growers can follow." });
  const project = state.items.find((item: any) => item.kind === "project");
  expect(project).toMatchObject({ status: "suggested", goalIds: [goalId], outcome: "A guide growers can follow" });
  expect((await api(application, "context?query=orchard")).body.direction).toHaveLength(1);
  await api(application, `items/${challenge.id}`, "PATCH", { status: "confirmed" });
  state = (await api(application, "context?query=orchard")).body;
  expect(state.direction).toHaveLength(2);
});
