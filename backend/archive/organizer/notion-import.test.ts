import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createApplication } from "./server";
import type { Providers } from "./providers";

const providers: Providers = { configured: true, transcribe: async () => ({ text: "", segments: [] }), analyze: async () => ({ items: [], links: [] }) };
const apps: ReturnType<typeof createApplication>[] = [];
const directories: string[] = [];
function setup(directory?: string) {
  if (!directory) { directory = mkdtempSync(join(tmpdir(), "organizer-notion-")); directories.push(directory); }
  const app = createApplication(directory, providers); apps.push(app); return app;
}
async function api(app: ReturnType<typeof setup>, path: string, method = "GET", body?: FormData | object) {
  return app.fetch(new Request("http://127.0.0.1:3011/api/" + path, { method, body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body), headers: body instanceof FormData ? undefined : { "Content-Type": "application/json" } }));
}
async function upload(app: ReturnType<typeof setup>, content: string, name: string) {
  const form = new FormData(); form.append("files", new File([content], name)); form.set("mode", "historical");
  const response = await api(app, "upload", "POST", form); expect(response.status).toBe(201); await app.app.idle(); return response.json();
}
afterEach(async () => {
  for (const app of apps) { await app.app.idle(); app.store.close(); } apps.length = 0;
  for (const directory of directories) { if (!resolve(directory).startsWith(join(tmpdir(), "organizer-notion-"))) throw new Error("Unsafe fixture path"); rmSync(directory, { recursive: true, force: true }); } directories.length = 0;
});

test("Notion page identity survives a renamed export and retains cited originals across changed imports", async () => {
  const app = setup();
  const first = await upload(app, "# Orchard\n\nThe orchard matters to me.", "Orchard 1234567890abcdef1234567890abcdef.md");
  const source = first.sources[0];
  expect(source.notionPageId).toBe("1234567890abcdef1234567890abcdef");
  await api(app, "items", "POST", { kind: "belief", title: "Value the orchard", sourceId: source.id, quote: "The orchard matters to me." });
  const unchanged = await upload(app, "# Orchard\n\nThe orchard matters to me.", "Renamed 12345678-90ab-cdef-1234-567890abcdef.md"); expect(unchanged.duplicates).toBe(1); expect(unchanged.sources[0].id).toBe(source.id);
  const changed = await upload(app, "# Revised Orchard\n\nThe orchard needs irrigation.", "Renamed 12345678-90ab-cdef-1234-567890abcdef.md"); expect(changed.duplicates).toBe(0); expect(changed.sources[0].id).toBe(source.id);
  const opened = await (await api(app, `sources/${source.id}`)).json(); expect(opened.text).toContain("needs irrigation"); expect(opened.sourceVersion).toBe(2); expect(opened.versions[0].text).toContain("matters to me");
  expect(await (await api(app, `sources/${source.id}/original?version=1`)).text()).toBe("# Orchard\n\nThe orchard matters to me.");
  expect(await (await api(app, `sources/${source.id}/original`)).text()).toBe("# Revised Orchard\n\nThe orchard needs irrigation.");
  const state = await (await api(app, "workspace")).json(); expect(state.sources).toHaveLength(1); expect(state.items[0].sourceId).toBe(source.id); expect(state.items[0].quote).toBe("The orchard matters to me.");
  expect((await api(app, `items/${state.items[0].id}`, "PATCH", { title: "Keep valuing the orchard" })).status).toBe(200);
  const restarted = setup(directories[0]); expect((await (await api(restarted, `sources/${source.id}`)).json()).versions).toHaveLength(1);
});

test("shared source search finds imported notes alongside journals and explains uncertain export identity", async () => {
  const app = setup();
  const note = (await upload(app, "# Irrigation notes\nThe orchard irrigation design.", "Irrigation.md")).sources[0];
  expect(note.identityWarning).toContain("no Notion page ID");
  expect((await upload(app, "# Irrigation notes\nThe orchard irrigation design.", "Renamed.md")).sources[0].id).toBe(note.id);
  const changed = (await upload(app, "# Irrigation notes\nThe orchard irrigation design changed.", "Irrigation.md")).sources[0]; expect(changed.id).not.toBe(note.id);
  const journal = (await upload(app, "I visited the orchard irrigation works.", "visit.txt")).sources[0];
  const response = await api(app, "sources/search?q=orchard%20irrigation"); expect(response.status).toBe(200);
  const found = await response.json(); expect(found.sources.map((s: { id: string }) => s.id)).toContain(journal.id); expect(found.sources.map((s: { id: string }) => s.id)).toContain(note.id);
  expect(found.sources).toHaveLength(3);
  const notes = await (await api(app, "sources/search?q=orchard&type=note")).json(); expect(notes.sources).toHaveLength(2);
  const unrelated = await (await api(app, "sources/search?q=unrelated")).json(); expect(unrelated.sources).toHaveLength(0);
});

test("explicit export dates and page identity are retained while the dashboard respects Notion text ownership", async () => {
  const app = setup();
  const content = "---\nnotion_page_id: 12345678-90ab-cdef-1234-567890abcdef\nrecorded_at: 2024-03-15\n---\n# Orchard history\nThe original orchard reflection.";
  const note = (await upload(app, content, "Orchard history.md")).sources[0];
  expect(note.notionPageId).toBe("1234567890abcdef1234567890abcdef"); expect(note.recordedAt).toBe("2024-03-15"); expect(note.importedAt).toBeDefined();
  const response = await api(app, `sources/${note.id}`, "PATCH", { text: "Competing local note text." }); expect(response.status).toBe(400); expect((await response.json()).detail).toContain("Notion");
  expect((await (await api(app, `sources/${note.id}`)).json()).text).toBe(content);
});

test("identical notes from different Notion pages stay distinct and conflicting identities are explained", async () => {
  const app = setup();
  const first = (await upload(app, "# Orchard\nA shared orchard note.", "Orchard aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.md")).sources[0];
  const second = (await upload(app, "# Orchard\nA shared orchard note.", "Orchard bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.md")).sources[0]; expect(second.id).not.toBe(first.id);
  const conflict = (await upload(app, "---\nnotion_page_id: bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb\n---\n# Orchard\nUncertain identity.", "Orchard aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.md")).sources[0];
  expect(conflict.notionPageId).toBeUndefined(); expect(conflict.identityWarning).toContain("conflict"); expect(conflict.id).not.toBe(first.id);
});
