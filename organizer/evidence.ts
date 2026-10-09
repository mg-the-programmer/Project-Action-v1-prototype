import { evidenceExists, type Item, type Source, type Workspace } from "./model";

// Quote boundaries may vary between analyses. The original sentences touched by
// a quote identify its evidence; additional sentences are additional evidence.
export function passageIdentity(source: Source, quote: string) {
  const text = source.text.replace(/\s+/gu, " ").trim();
  const normalized = quote.replace(/\s+/gu, " ").trim();
  const start = text.indexOf(normalized);
  if (start < 0 || !normalized) return undefined;
  const end = start + normalized.length;
  let cursor = 0;
  const passages: string[] = [];
  for (const match of text.matchAll(/[^.!?。！？]+[.!?。！？]*\s*/gu)) {
    const passage = match[0];
    if (cursor < end && cursor + passage.length > start)
      passages.push(passage.trim());
    cursor += passage.length;
  }
  return passages.join(" ");
}

export function endpointSource(state: Workspace, endpoint: string) {
  return state.sources.find(source => source.id === endpoint) ||
    state.sources.find(source => source.id === state.items.find(item => item.id === endpoint)?.sourceId);
}

export function evidenceSource(source: Source, version?: number): Source {
  if (version === undefined || version === (source.sourceVersion || 1)) return source;
  const snapshot = source.versions?.find(snapshot => snapshot.version === version);
  return snapshot ? { ...source, text: snapshot.text, segments: snapshot.segments, sourceVersion: version } : { ...source, text: "", segments: [] };
}

export function ownerEntrySource(item: Item, version = item.history.length + 1): Source {
  const entry = version === item.history.length + 1 ? item : item.history[version - 1];
  const text = entry && !entry.sourceId
    ? [entry.quote, entry.title, entry.description, entry.event, entry.meaning, entry.lesson]
        .filter(value => typeof value === "string" && value.trim()).join("\n")
    : "";
  return { id: item.id, title: entry?.title || item.title, type: "note", origin: "historical", text,
    createdAt: item.createdAt, digest: "owner-entry", segments: [], status: "ready", sourceVersion: version };
}

export function achievementRejected(state: Workspace, item: Item) {
  const original=state.items.find(entry=>entry.id===item.id) || item;
  return state.links.some(link => {
    if(link.status!=="irrelevant")return false;
    // The owner rejected this saved event's identity; editing its wording does not revoke that choice.
    if(link.to===item.id)return true;
    if(link.to!==item.sourceId)return false;
    const source=state.sources.find(source=>source.id===item.sourceId);
    if(!source)return false;
    const cited=evidenceSource(source,link.toVersion);
    return [original,...original.history].some(entry=>entry.sourceId===source.id && typeof entry.quote==="string" &&
      evidenceExists(cited.text,entry.quote) &&
      (evidenceExists(entry.quote,link.toQuote) || evidenceExists(link.toQuote,entry.quote) || passageIdentity(cited,entry.quote)===passageIdentity(cited,link.toQuote) && !!passageIdentity(cited,link.toQuote)));
  });
}

export function endpointEvidence(state: Workspace, endpoint: string, quote: string, version?: number) {
  const source = endpointSource(state, endpoint);
  const item = state.items.find(item => item.id === endpoint);
  if (item && !item.sourceId) return evidenceExists(ownerEntrySource(item, version).text, quote);
  return !!source && (!item || evidenceExists(item.quote, quote)) &&
    evidenceExists(evidenceSource(source, version ?? item?.sourceVersion).text, quote);
}
