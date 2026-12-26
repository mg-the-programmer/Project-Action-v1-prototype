"use client";

import { useState, type FormEvent } from "react";
import { call, type AppState } from "@/shared/lib/organizer-client";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";
import { CloudWorkspaceBackup } from "./CloudWorkspaceBackup";

type BackupPreview = { format: string; version: number; createdAt: string; workspace: { sources: unknown[]; items: unknown[] }; files: unknown[] };

export function WorkspaceBackup({ state }: { state: AppState }) {
  const { mutate } = useWorkspaceContext();
  const cloud = state.configuration.storage === "supabase";
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [message, setMessage] = useState("");
  const [backup, setBackup] = useState<BackupPreview | null>(null);
  const occupied = !!(state.sources.length || state.items.length || state.links.length || state.threads.length || state.batches.length || state.topics?.length || state.recreations?.length || state.todos?.length);
  async function download() {
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await call("backup");
      const url = URL.createObjectURL(new Blob([JSON.stringify(result)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url; link.download = "project-action-complete-backup.json";
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Complete backup prepared for download, including your original files. Keep it in a safe place.");
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not prepare a complete backup."); }
    finally { setBusy(false); }
  }
  async function inspect(file?: File) {
    setBackup(null); setError(""); setMessage("");
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > 450 * 1024 * 1024) throw new Error("This file exceeds the restore limit. Use a smaller complete backup or restore the private data folder while the app is stopped.");
      const content = JSON.parse(await file.text());
      if (content?.format !== "project-action-complete-backup" || content.version !== 1 || !Array.isArray(content.workspace?.sources) || !Array.isArray(content.workspace?.items) || !Array.isArray(content.files))
        throw new Error("Choose a complete Project Action backup. A metadata export does not include recordings and cannot be restored here.");
      setBackup(content);
    } catch (failure) { setError(failure instanceof SyntaxError ? "This file is not a readable backup." : failure instanceof Error ? failure.message : "Could not read this backup."); }
    finally { setBusy(false); }
  }
  async function restore(event: FormEvent) {
    event.preventDefault(); if (!backup) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await mutate(() => call<{ sources: number; originals: number }>("restore", "POST", backup));
      if (!result.saved) { setError(result.error); return; }
      setBackup(null);
      setMessage(`Restored ${result.value.sources} sources and ${result.value.originals} original files. Open Journals & notes to read and replay them.`);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not restore this backup. Your existing workspace is preserved."); }
    finally { setBusy(false); }
  }
  return <div>
    <CloudWorkspaceBackup occupied={occupied} />
    <h2>Complete workspace backup</h2>
    <p>Download your saved organization, preferences, original recordings, documents and recreation images together. This backup contains your personal material.</p>
    <button disabled={busy} onClick={() => void download()}>{busy ? "Working…" : "Download complete backup"}</button>
    <details><summary>What is included and how to restore</summary><p>The JSON file includes a workspace snapshot and the original files with integrity checks. Restore into an empty workspace. A failed integrity check preserves the active workspace.</p>{cloud ? <p>Use Supabase backups for libraries beyond the browser download limit.</p> : <p>For a library beyond the browser backup limit, stop the app and copy the complete .local/organizer folder, including the database and all original-file folders. Restore that folder while the app is stopped.</p>}</details>
    <h3>Restore a complete backup</h3>
    <p>{occupied ? "This workspace already contains saved thoughts or sources. Restore is available only in an empty workspace, so your current material stays safe." : "Choose a complete backup, inspect its counts, then restore its saved organization and originals."}</p>
    <form onSubmit={restore}>
      <label>Complete backup file<input type="file" accept=".json,application/json" disabled={occupied || busy} onChange={(event) => void inspect(event.target.files?.[0])} /></label>
      {backup && <p>{backup.workspace.sources.length} sources · {backup.workspace.items.length} organized thoughts · {backup.files.length} original files. Saved {backup.createdAt ? new Date(backup.createdAt).toLocaleString() : "date unavailable"}.</p>}
      <button disabled={occupied || busy || !backup} className="oa-primary">Restore into this empty workspace</button>
    </form>
    {error && <p role="alert" className="oa-error">{error}</p>}{message && <p role="status" className="oa-message">{message}</p>}
    <h3>Organization metadata only</h3><p>Use this smaller export for inspecting organization data. It contains references to originals and cannot restore audio or documents by itself.</p>
    <a className="oa-button" href="/api/export" download>Export metadata only</a>
  </div>;
}
