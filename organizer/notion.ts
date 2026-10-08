import type { Store } from "./store";
import { InputError, type Organizer } from "./service";
import { knownSourceDate } from "./markdown";
import { now, type NotionSelection, type NotionState } from "./model";

type Parent = { type: string; page_id?: string; database_id?: string; data_source_id?: string; workspace?: boolean };
export type NotionPage = { object: string; id: string; parent: Parent; properties: Record<string, { type?: string; title?: { plain_text?: string; text?: { content?: string } }[] }>; created_time?: string; last_edited_time?: string; archived?: boolean; in_trash?: boolean };
export type NotionList<T> = { results: T[]; has_more: boolean; next_cursor: string | null; request_status?: { type: string } };
export type NotionBlock = { object: string; id: string; type: string; has_children?: boolean; [key: string]: any };
export interface NotionProvider {
  configured: boolean;
  excludedIds?: string[];
  getPage(id: string): Promise<NotionPage>;
  getDatabase(id: string): Promise<{ data_sources: { id: string }[] }>;
  getDataSource(id: string): Promise<{ parent: Parent }>;
  queryDataSource(id: string, cursor?: string): Promise<NotionList<NotionPage>>;
  getBlockChildren(id: string, cursor?: string): Promise<NotionList<NotionBlock>>;
}
export function notionId(value: unknown) {
  if (typeof value !== "string" || !/^(?:[a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(value.trim())) return;
  return value.trim().replace(/-/g, "").toLowerCase();
}
export class ConfiguredNotion implements NotionProvider {
  configured = !!(process.env.NOTION_API_KEY || process.env.NOTION_TOKEN);
  excludedIds = [process.env.NOTION_DATA_SOURCE_ID, process.env.NOTION_PUBLISHED_DATABASE_ID].map(notionId).filter((id): id is string => !!id);
  private async request(path: string, body?: object): Promise<any> {
    if (!this.configured) throw new InputError("Configure the server-side Notion integration and share selected pages with it before syncing.");
    const response = await fetch(`https://api.notion.com/v1/${path}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${process.env.NOTION_API_KEY || process.env.NOTION_TOKEN}`, "Notion-Version": "2025-09-03", "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(30000), redirect: "error",
    });
    if (!response.ok) throw new InputError(`Notion could not read a selected source (HTTP ${response.status}). Check the integration's read access and selected IDs, then sync again.`);
    return response.json();
  }
  getPage(id: string) { return this.request(`pages/${id}`); }
  getDatabase(id: string) { return this.request(`databases/${id}`); }
  getDataSource(id: string) { return this.request(`data_sources/${id}`); }
  queryDataSource(id: string, cursor?: string) { return this.request(`data_sources/${id}/query`, { page_size: 100, result_type: "page", ...(cursor ? { start_cursor: cursor } : {}) }); }
  getBlockChildren(id: string, cursor?: string) { return this.request(`blocks/${encodeURIComponent(id)}/children?page_size=100${cursor ? "&start_cursor=" + encodeURIComponent(cursor) : ""}`); }
}
const initial = (): NotionState => ({ selected: [], syncOnOpen: true, busy: false });
const plainText = (rich: any) => Array.isArray(rich) ? rich.map(part => typeof part?.plain_text === "string" ? part.plain_text : typeof part?.text?.content === "string" ? part.text.content : "").join("") : "";

export class NotionSync {
  constructor(readonly store: Store, readonly app: Organizer, readonly provider: NotionProvider) {
    if (store.read().notion?.busy) store.update(state => { state.notion!.busy = false; state.notion!.error = "Notion sync was interrupted. Your saved notes are preserved; sync again."; });
  }
  status() { return { ...(this.store.read().notion || initial()), configured: this.provider.configured, excludedIds: this.provider.excludedIds || [] }; }
  select(patch: { selected?: unknown; syncOnOpen?: unknown }) {
    if (this.status().busy) throw new InputError("Wait for the current Notion sync to finish before changing sources.", 409);
    const selected = patch.selected;
    if (selected !== undefined && (!Array.isArray(selected) || selected.length > 30 || selected.some(entry => !entry || !notionId(entry.id) || !["page", "data_source", "database"].includes(entry.type)))) throw new InputError("Select up to 30 Notion page, data source or database IDs.");
    if (patch.syncOnOpen !== undefined && typeof patch.syncOnOpen !== "boolean") throw new InputError("Choose whether Notion syncs when the workspace opens.");
    const normalized = selected === undefined ? undefined : (selected as NotionSelection[]).map(entry => ({ id: notionId(entry.id)!, type: entry.type }));
    if (normalized?.some(entry => (this.provider.excludedIds || []).includes(entry.id))) throw new InputError("The published-ideas destination is excluded from Notion input.");
    if (normalized && new Set(normalized.map(entry => entry.type + ":" + entry.id)).size !== normalized.length) throw new InputError("Choose each Notion source only once.");
    this.store.update(state => { const settings = state.notion ||= initial(); if (normalized) settings.selected = normalized; if (patch.syncOnOpen !== undefined) settings.syncOnOpen = patch.syncOnOpen as boolean; settings.error = undefined; });
    return this.status();
  }
  queue(onOpen = false) {
    const settings = this.status();
    if (onOpen && (!settings.syncOnOpen || !settings.selected.length || !settings.configured)) return { queued: false, ...settings };
    if (settings.busy) return { queued: false, ...settings };
    if (!settings.configured) throw new InputError("Configure the server-side Notion integration and share selected pages with it before syncing.");
    if (!settings.selected.length) throw new InputError("Choose at least one Notion page, data source or database before syncing.");
    this.store.update(state => { const settings = state.notion ||= initial(); settings.busy = true; settings.lastAttempt = now(); settings.error = undefined; });
    this.app.enqueue("notion-sync", () => this.run(settings.selected));
    return { queued: true, ...this.status() };
  }
  private async list<T>(read: (cursor?: string) => Promise<NotionList<T>>) {
    const all: T[] = [], seen = new Set<string>();
    let cursor: string | undefined;
    do {
      const page = await read(cursor);
      if (!Array.isArray(page.results) || typeof page.has_more !== "boolean" || page.request_status?.type === "incomplete") throw new InputError("Notion returned an incomplete source list. Narrow the selected sources and sync again.");
      all.push(...page.results);
      if (all.length > 10000 || seen.size >= 100) throw new InputError("This Notion selection is too large. Select smaller sources and sync again.");
      if (!page.has_more) break;
      if (!page.next_cursor || seen.has(page.next_cursor)) throw new InputError("Notion pagination could not finish. Your saved notes are preserved; sync again.");
      seen.add(page.next_cursor); cursor = page.next_cursor;
    } while (cursor);
    return all;
  }
  private async blocks(id: string, visited = new Set<string>(), depth = 0): Promise<string[]> {
    if (visited.has(id) || depth > 32) throw new InputError("A Notion block tree could not be read completely. Your saved note is preserved.");
    visited.add(id);
    const lines: string[] = [];
    for (const block of await this.list(cursor => this.provider.getBlockChildren(id, cursor))) {
      if (block.type === "unsupported") throw new InputError("Notion returned unsupported blocks. The saved note is preserved; convert those blocks into supported text in Notion before syncing.");
      const content = block[block.type];
      const text = plainText(content?.rich_text);
      if (text) lines.push(text);
      if (block.type === "table_row" && Array.isArray(content?.cells)) lines.push(content.cells.map(plainText).join(" | "));
      if (block.type === "child_page" || block.type === "child_database") { if (typeof content?.title === "string") lines.push(content.title); }
      if (content?.caption) { const caption = plainText(content.caption); if (caption) lines.push(caption); }
      if (typeof content?.expression === "string") lines.push(content.expression);
      if (typeof content?.url === "string") lines.push(content.url);
      if (block.has_children) lines.push(...await this.blocks(block.id, visited, depth + 1));
    }
    visited.delete(id);
    return lines;
  }
  private async excluded(page: NotionPage, ancestors = new Set<string>()): Promise<boolean> {
    const excluded = new Set(this.provider.excludedIds || []);
    if (page.archived || page.in_trash || excluded.has(notionId(page.id) || "")) return true;
    if (ancestors.has(page.id) || ancestors.size >= 32) throw new InputError("A Notion page parent could not be checked. Your saved notes are preserved.");
    ancestors.add(page.id);
    const parent = page.parent;
    if (!parent) throw new InputError("Notion did not provide a page parent. Its output exclusion could not be checked.");
    if (parent.type === "workspace") return false;
    if (parent.type === "page_id") {
      const id = notionId(parent.page_id); if (!id) throw new InputError("Notion returned an invalid page parent.");
      return excluded.has(id) || this.excluded(await this.provider.getPage(id), ancestors);
    }
    if (parent.type === "data_source_id") {
      const id = notionId(parent.data_source_id); if (!id) throw new InputError("Notion returned an invalid data source parent.");
      if (excluded.has(id)) return true;
      const dataSource = await this.provider.getDataSource(id);
      const database = notionId(dataSource.parent?.database_id); if (!database) throw new InputError("Notion did not provide this data source's database parent.");
      return excluded.has(database);
    }
    if (parent.type === "database_id") {
      const id = notionId(parent.database_id); if (!id) throw new InputError("Notion returned an invalid database parent.");
      if (excluded.has(id)) return true;
      const database = await this.provider.getDatabase(id);
      return database.data_sources.some(source => excluded.has(notionId(source.id) || ""));
    }
    throw new InputError("This Notion parent type cannot be checked safely. Select another source.");
  }
  private async run(selected: NotionSelection[]) {
    try {
      const summary = { imported: 0, updated: 0, unchanged: 0, excluded: 0 };
      const pages = new Map<string, NotionPage>();
      const dataSources = new Set<string>();
      for (const selection of selected) {
        if ((this.provider.excludedIds || []).includes(selection.id)) { summary.excluded++; continue; }
        if (selection.type === "page") {
          const page = await this.provider.getPage(selection.id);
          if (notionId(page.id) !== selection.id) throw new InputError("Notion returned a page identity different from the selected source. Check its ID and read access, then sync again.");
          pages.set(selection.id, page);
        }
        else if (selection.type === "data_source") dataSources.add(selection.id);
        else {
          const database = await this.provider.getDatabase(selection.id);
          if (!Array.isArray(database.data_sources)) throw new InputError("Notion did not return this database's data sources.");
          for (const source of database.data_sources) {
            const id = notionId(source.id); if (!id) throw new InputError("Notion returned an invalid data source identity.");
            dataSources.add(id);
          }
        }
      }
      for (const id of dataSources) {
        if ((this.provider.excludedIds || []).includes(id)) { summary.excluded++; continue; }
        const source = await this.provider.getDataSource(id);
        const parentId = notionId(source.parent?.database_id); if (!parentId) throw new InputError("Notion did not return this data source's parent database.");
        if ((this.provider.excludedIds || []).includes(parentId)) { summary.excluded++; continue; }
        for (const page of await this.list(cursor => this.provider.queryDataSource(id, cursor))) {
          const pageId = notionId(page.id); if (page.object !== "page" || !pageId) throw new InputError("Notion returned a source without a readable page identity.");
          pages.set(pageId, page);
        }
      }
      for (const page of pages.values()) {
        if (!notionId(page.id) || page.object !== "page") throw new InputError("Notion returned an invalid selected page.");
        if (await this.excluded(page)) { summary.excluded++; continue; }
        const title = Object.values(page.properties || {}).filter(property => property.type === "title").map(property => plainText(property.title)).find(Boolean) || "Untitled Notion note";
        const text = (await this.blocks(page.id)).join("\n\n");
        const existing = this.store.read().sources.find(source => source.notionPageId === notionId(page.id));
        const result = await this.app.upload([new File([`# ${title}\n\n${text}`], `${notionId(page.id)}.md`, { type: "text/markdown" })], "historical", undefined, "Selected Notion sync");
        if (result.duplicates) summary.unchanged++; else if (existing) summary.updated++; else summary.imported++;
        this.store.update(state => { const source = state.sources.find(source => source.id === result.sources[0].id)!; source.recordedAt ||= knownSourceDate(page.created_time); source.notionLastEditedAt = knownSourceDate(page.last_edited_time); source.notionLastSyncedAt = now(); });
      }
      this.store.update(state => { Object.assign(state.notion!, { busy: false, error: undefined, lastSuccess: now(), summary }); });
    } catch (error) {
      this.store.update(state => { state.notion!.busy = false; state.notion!.error = error instanceof InputError ? error.message : "Notion sync could not complete. Your saved notes are preserved; check read access and selected IDs, then sync again."; });
    }
  }
}
