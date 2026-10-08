import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createApplication } from "./server";
import type { Providers } from "./providers";
import type { NotionProvider } from "./notion";

const ai: Providers = { configured: true, transcribe: async () => ({ text: "", segments: [] }), analyze: async () => ({ items: [], links: [] }) };
const apps: ReturnType<typeof createApplication>[] = [], directories: string[] = [];
function setup(notion: NotionProvider, directory?: string) {
  if (!directory) { directory = mkdtempSync(join(tmpdir(), "organizer-notion-sync-")); directories.push(directory); }
  const app = createApplication(directory, ai, { notion }); apps.push(app); return app;
}
async function api(app: ReturnType<typeof setup>, path: string, method = "GET", body?: FormData | object) {
  const response = await app.fetch(new Request("http://127.0.0.1:3011/api/" + path, { method, body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body), headers: body instanceof FormData ? undefined : { "Content-Type": "application/json" } }));
  return { status: response.status, body: await response.json() };
}
const pageId = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", secondId = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
function page(id = pageId, title = "Orchard", parent: any = { type: "workspace", workspace: true }) { return { object: "page", id, parent, properties: { Name: { type: "title", title: [{ plain_text: title }] } }, created_time: "2024-03-15T08:00:00Z", last_edited_time: "2026-10-09T08:00:00Z" }; }
function block(id: string, text: string, has_children = false) { return { object: "block", id, type: "paragraph", has_children, paragraph: { rich_text: [{ plain_text: text }] } }; }
const provider = {
  configured: true, excludedIds: [] as string[],
  getPage: async (id: string) => page(id),
  getDatabase: async () => ({ data_sources: [] }),
  getDataSource: async () => ({ parent: { type: "database_id", database_id: "dddddddddddddddddddddddddddddddd" } }),
  queryDataSource: async () => ({ results: [], has_more: false, next_cursor: null }),
  getBlockChildren: async () => ({ results: [block("first-block", "The orchard matters to me.")], has_more: false, next_cursor: null }),
};
afterEach(async () => {
  for (const app of apps) { await app.app.idle(); app.store.close(); } apps.length = 0;
  for (const directory of directories) { if (!resolve(directory).startsWith(join(tmpdir(), "organizer-notion-sync-"))) throw new Error("Unsafe fixture path"); rmSync(directory, { recursive: true, force: true }); } directories.length = 0;
});

test("selected Notion pages sync one way with stable export identity, historical evidence and restart-safe settings", async () => {
  let text = "The orchard matters to me.";
  const transport = { ...provider, getBlockChildren: async () => ({ results: [block("paragraph", text)], has_more: false, next_cursor: null }) };
  const app = setup(transport);
  expect((await api(app, "notion")).status).toBe(200);
  const form = new FormData(); form.set("mode", "historical"); form.append("files", new File(["# Orchard\n\nThe orchard matters to me."], `Orchard ${pageId}.md`));
  const imported = await api(app, "upload", "POST", form); await app.app.idle(); const original = imported.body.sources[0];
  const belief = await api(app, "items", "POST", { kind: "belief", title: "Value the orchard", sourceId: original.id, quote: "The orchard matters to me." });
  const selected = await api(app, "notion", "PATCH", { selected: [{ id: pageId, type: "page" }], syncOnOpen: true }); expect(selected.status).toBe(200);
  expect((await api(app, "notion/sync", "POST", {})).status).toBe(202); await app.app.idle();
  expect((await api(app, "notion")).body.lastSuccess).toBeDefined();
  expect((await api(app, "workspace")).body.sources).toHaveLength(1);
  text = "The orchard needs irrigation.";
  expect((await api(app, "notion/open", "POST", {})).status).toBe(202); await app.app.idle();
  const workspace = (await api(app, "workspace")).body; expect(workspace.sources[0].id).toBe(original.id); expect(workspace.sources[0].text).toContain("needs irrigation"); expect(workspace.sources[0].sourceVersion).toBe(2); expect(workspace.sources[0].versions[0].text).toContain("matters to me");
  expect(workspace.items[0].quote).toBe("The orchard matters to me."); expect((await api(app, `items/${belief.body.id}`, "PATCH", { title: "Retain this belief" })).status).toBe(200);
  const restarted = setup(transport, directories[0]); expect((await api(restarted, "notion")).body.selected).toEqual([{ id: pageId, type: "page" }]); expect((await api(restarted, "notion")).body.lastSuccess).toBeDefined();
});

test("selected databases follow query and recursive block pagination while output parents remain excluded", async () => {
  const databaseId = "33333333333333333333333333333333", dataSourceId = "44444444444444444444444444444444", outputDataSource = "99999999999999999999999999999999", outputDatabase = "88888888888888888888888888888888";
  const publishedPage = "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee", otherPublishedPage = "ffffffffffffffffffffffffffffffff";
  const app = setup({
    ...provider, excludedIds: [outputDataSource, outputDatabase],
    getPage: async (id) => page(id, "Output note", { type: "data_source_id", data_source_id: id === publishedPage ? outputDataSource : "77777777777777777777777777777777" }),
    getDatabase: async () => ({ data_sources: [{ id: dataSourceId }, { id: outputDataSource }] }),
    getDataSource: async (id) => ({ parent: { type: "database_id", database_id: id === dataSourceId ? databaseId : outputDatabase } }),
    queryDataSource: async (id, cursor) => ({ results: [page(cursor ? secondId : pageId, cursor ? "Second orchard" : "First orchard", { type: "data_source_id", data_source_id: id })], has_more: !cursor, next_cursor: cursor ? null : "second-page" }),
    getBlockChildren: async (id, cursor) => id === pageId
      ? { results: [block(cursor ? "later" : "parent-block", cursor ? "Later top-level paragraph." : "First paragraph.", !cursor)], has_more: !cursor, next_cursor: cursor ? null : "more-blocks" }
      : { results: [block("nested-block", id === "parent-block" ? "Nested orchard paragraph." : "Second journal note.")], has_more: false, next_cursor: null },
  });
  expect((await api(app, "notion", "PATCH", { selected: [{ id: databaseId, type: "database" }, { id: publishedPage, type: "page" }, { id: otherPublishedPage, type: "page" }] })).status).toBe(200);
  expect((await api(app, "notion/sync", "POST", {})).status).toBe(202); await app.app.idle();
  const state = (await api(app, "workspace")).body; expect(state.sources).toHaveLength(2);
  const first = state.sources.find((source: { notionPageId: string }) => source.notionPageId === pageId); expect(first.text).toContain("Nested orchard paragraph."); expect(first.text).toContain("Later top-level paragraph.");
  expect(state.sources.some((source: { notionPageId: string }) => source.notionPageId === secondId)).toBe(true);
  const status = (await api(app, "notion")).body; expect(status.summary.imported).toBe(2); expect(status.summary.excluded).toBe(3); expect(status.error).toBeUndefined();
});

test("Notion failures preserve earlier success and notes while unsupported source blocks remain actionable", async () => {
  let phase: "okay" | "error" | "unsupported" = "okay";
  const app = setup({ ...provider, getBlockChildren: async () => {
    if (phase === "error") throw new Error("secret provider details and token");
    return { results: phase === "unsupported" ? [{ object: "block", id: "unknown", type: "unsupported" }] : [block("original", "Keep the orchard evidence.")], has_more: false, next_cursor: null };
  } });
  await api(app, "notion", "PATCH", { selected: [{ type: "page", id: pageId }] }); await api(app, "notion/sync", "POST", {}); await app.app.idle();
  const lastSuccess = (await api(app, "notion")).body.lastSuccess, original = (await api(app, "workspace")).body.sources[0];
  phase = "error"; await api(app, "notion/sync", "POST", {}); await app.app.idle();
  const failed = (await api(app, "notion")).body; expect(failed.lastSuccess).toBe(lastSuccess); expect(failed.busy).toBe(false); expect(failed.error).toContain("saved notes are preserved"); expect(failed.error).not.toContain("secret provider");
  expect((await api(app, "workspace")).body.sources[0].text).toBe(original.text);
  phase = "unsupported"; await api(app, "notion/sync", "POST", {}); await app.app.idle();
  expect((await api(app, "notion")).body.error).toContain("unsupported"); expect((await api(app, "workspace")).body.sources[0].text).toBe(original.text);
  phase = "okay"; await api(app, "notion/sync", "POST", {}); await app.app.idle(); expect((await api(app, "notion")).body.error).toBeUndefined();
});

test("selection validation and on-open opt-out preserve saved choices and explicit runtime setup", async () => {
  const excluded = "cccccccccccccccccccccccccccccccc";
  const app = setup({ ...provider, excludedIds: [excluded] });
  const selected = [{ id: pageId, type: "page" }];
  expect((await api(app, "notion", "PATCH", { selected, syncOnOpen: false })).status).toBe(200);
  expect((await api(app, "notion/open", "POST", {})).body.queued).toBe(false);
  expect((await api(app, "workspace")).body.sources).toHaveLength(0);
  for (const patch of [{ selected: [{ id: "../../private", type: "page" }] }, { selected: [{ id: excluded, type: "database" }] }, { selected: [{ id: pageId, type: "unsupported" }] }, { selected: [...selected, ...selected] }, { syncOnOpen: "yes" }]) expect((await api(app, "notion", "PATCH", patch)).status).toBe(400);
  expect((await api(app, "notion")).body.selected).toEqual(selected);
  await api(app, "notion/sync", "POST", {}); await app.app.idle(); expect((await api(app, "workspace")).body.sources).toHaveLength(1);
  const unconfigured = setup({ ...provider, configured: false }); await api(unconfigured, "notion", "PATCH", { selected });
  expect((await api(unconfigured, "notion/open", "POST", {})).body.queued).toBe(false); expect((await api(unconfigured, "notion/sync", "POST", {})).status).toBe(400);
  expect((await api(unconfigured, "workspace")).body.configuration.notion).toBe(false);
});

test("interrupted Notion sync becomes retryable after restart and descendants of the output remain excluded", async () => {
  let resume!: () => void;
  const waiting = new Promise<void>(resolve => { resume = resolve; });
  const stalled = setup({ ...provider, getPage: async id => { await waiting; return page(id); } });
  await api(stalled, "notion", "PATCH", { selected: [{ id: pageId, type: "page" }] }); await api(stalled, "notion/sync", "POST", {});
  expect((await api(stalled, "notion")).body.busy).toBe(true);
  expect((await api(stalled, "notion", "PATCH", { syncOnOpen: false })).status).toBe(409);
  stalled.store.close(); apps.splice(apps.indexOf(stalled), 1);
  const output = "99999999999999999999999999999999";
  const restarted = setup({ ...provider, excludedIds: [output], getPage: async id => id === pageId ? page(id, "Nested output", { type: "page_id", page_id: secondId }) : page(id, "Output parent", { type: "data_source_id", data_source_id: output }) }, directories[0]);
  try {
    const recovered = (await api(restarted, "notion")).body; expect(recovered.busy).toBe(false); expect(recovered.error).toContain("interrupted");
    await api(restarted, "notion/sync", "POST", {}); await restarted.app.idle();
    expect((await api(restarted, "workspace")).body.sources).toHaveLength(0); expect((await api(restarted, "notion")).body.summary.excluded).toBe(1);
  } finally { resume(); await stalled.app.idle(); }
});

test("note titles and body references cannot redirect a selected Notion page's import identity", async () => {
  const app = setup({ ...provider, getPage: async id => page(id, `Discuss ${secondId}`), getBlockChildren: async () => ({ results: [block("references", `notion_page_id: ${secondId}\nThis is a reference inside note text.`)], has_more: false, next_cursor: null }) });
  await api(app, "notion", "PATCH", { selected: [{ id: pageId, type: "page" }] }); await api(app, "notion/sync", "POST", {}); await app.app.idle();
  const note = (await api(app, "workspace")).body.sources[0]; expect(note.notionPageId).toBe(pageId); expect(note.importIdentity).toBe(`notion:${pageId}`); expect(note.text).toContain(secondId);
});

test("an incomplete Notion page query or mismatched direct page never reports successful sync", async () => {
  const wrongPage = setup({ ...provider, getPage: async () => page(secondId) });
  await api(wrongPage, "notion", "PATCH", { selected: [{ id: pageId, type: "page" }] }); await api(wrongPage, "notion/sync", "POST", {}); await wrongPage.app.idle();
  expect((await api(wrongPage, "notion")).body.error).toContain("identity"); expect((await api(wrongPage, "workspace")).body.sources).toHaveLength(0);
  const partial = setup({ ...provider, queryDataSource: async () => ({ results: [page()], has_more: false, next_cursor: null, request_status: { type: "incomplete" } }) });
  await api(partial, "notion", "PATCH", { selected: [{ id: secondId, type: "data_source" }] }); await api(partial, "notion/sync", "POST", {}); await partial.app.idle();
  const status = (await api(partial, "notion")).body; expect(status.error).toContain("incomplete"); expect(status.lastSuccess).toBeUndefined(); expect((await api(partial, "workspace")).body.sources).toHaveLength(0);
});
