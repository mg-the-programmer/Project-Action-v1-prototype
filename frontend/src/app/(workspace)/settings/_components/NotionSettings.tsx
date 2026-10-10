"use client";

import { useEffect, useState } from "react";
import { call, type AppState } from "@/shared/lib/organizer-client";
import type { NotionSelection } from "@/shared/types/organizer";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";

export function NotionSettings({ state }: { state: AppState }) {
  const { mutate } = useWorkspaceContext();
  const settings = state.notion;
  const [selected, setSelected] = useState<NotionSelection[]>(settings?.selected || []);
  const [syncOnOpen, setSyncOnOpen] = useState(settings?.syncOnOpen ?? true);
  const [editing, setEditing] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(""), [message, setMessage] = useState("");
  const [excluded, setExcluded] = useState<string[]>([]);
  const [awaitingRevision, setAwaitingRevision] = useState<number | null>(null);
  useEffect(() => { void call<{ excludedIds: string[] }>("notion").then((value) => setExcluded(value.excludedIds)).catch((failure) => setError(failure.message)); }, []);
  useEffect(() => {
    if (editing || awaitingRevision !== null && state.revision <= awaitingRevision) return;
    setSelected(settings?.selected || []); setSyncOnOpen(settings?.syncOnOpen ?? true);
    setAwaitingRevision(null);
  }, [editing, awaitingRevision, state.revision, JSON.stringify(settings?.selected), settings?.syncOnOpen]);
  function normalize(value: string) {
    const text = value.trim();
    if (!text.includes("/")) return text;
    try { const path = new URL(text).pathname; return path.match(/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}|[a-f0-9]{32}/i)?.[0] || text; } catch { return text; }
  }
  async function perform(work: () => Promise<unknown>, success: string) {
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await mutate(work);
      if (!result.saved) { setError(result.error); return; }
      setAwaitingRevision(state.revision);
      setEditing(false); setMessage(success);
    }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Could not update Notion settings. Saved notes remain available."); }
    finally { setBusy(false); }
  }
  return <div>
    <h2>Selected Notion notes</h2><span className="oa-badge">{state.configuration.notion ? "Runtime connection available" : "Needs runtime configuration"}</span>
    <p>Select the pages or collections you want in your knowledge base. Sync reads their current text; your Notion notes remain authoritative.</p>
    {!state.configuration.notion && <p className="oa-warning">Set up a server-side Notion integration and share the selected pages with it. Markdown exports can be imported while live sync is unavailable.</p>}
    <form onSubmit={(event) => { event.preventDefault(); void perform(() => call("notion", "PATCH", { selected: selected.map((entry) => ({ ...entry, id: normalize(entry.id) })), syncOnOpen }), "Selected Notion sources saved."); }}>
      {selected.map((entry, index) => <div className="oa-notion-selection" key={index}><label>Source type<select disabled={busy || settings?.busy} value={entry.type} onChange={(event) => { setEditing(true); setSelected(selected.map((value, position) => position === index ? { ...value, type: event.target.value as NotionSelection["type"] } : value)); }}><option value="page">Page</option><option value="data_source">Data source</option><option value="database">Database</option></select></label><label>Notion URL or ID<input required value={entry.id} disabled={busy || settings?.busy} onChange={(event) => { setEditing(true); setSelected(selected.map((value, position) => position === index ? { ...value, id: event.target.value } : value)); }} /></label><button type="button" disabled={busy || settings?.busy} aria-label={`Remove source ${index + 1}`} onClick={() => { setEditing(true); setSelected(selected.filter((_, position) => position !== index)); }}>Remove</button></div>)}
      <button type="button" disabled={busy || settings?.busy || selected.length >= 30} onClick={() => { setEditing(true); setSelected([...selected, { id: "", type: "page" }]); }}>Add selected source</button>
      <label className="oa-check"><input type="checkbox" checked={syncOnOpen} disabled={busy || settings?.busy} onChange={(event) => { setEditing(true); setSyncOnOpen(event.target.checked); }} />Sync selected sources when the workspace opens</label>
      <button disabled={busy || settings?.busy}>Save source selection</button>
    </form>
    <div className="oa-actions"><button className="oa-primary" disabled={busy || settings?.busy || editing || awaitingRevision !== null || !state.configuration.notion || !settings?.selected.length} onClick={() => void perform(() => call("notion/sync", "POST", {}), "Sync queued. Progress and results will appear here.")}>{settings?.busy ? "Syncing selected notes…" : "Sync selected notes now"}</button></div>
    {editing && <p className="oa-muted">Save your selection before syncing.</p>}
    <p className="oa-muted">Last attempt: {settings?.lastAttempt ? new Date(settings.lastAttempt).toLocaleString() : "never"} · Last successful sync: {settings?.lastSuccess ? new Date(settings.lastSuccess).toLocaleString() : "never"}</p>
    {settings?.summary && <p>{settings.summary.imported} imported · {settings.summary.updated} updated · {settings.summary.unchanged} unchanged · {settings.summary.excluded} excluded</p>}
    {(error || settings?.error) && <p role="alert" className="oa-error">{error || settings?.error}</p>}{message && <p role="status" className="oa-message">{message}</p>}
    <p className="oa-muted">The configured published-ideas destination and its descendants are excluded from input.{excluded.length ? ` ${excluded.length} output destinations are configured for exclusion.` : ""} Earlier evidence versions are retained when a note changes.</p>
  </div>;
}
