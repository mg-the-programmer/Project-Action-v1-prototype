"use client";

import { useEffect, useState } from "react";
import { call } from "@/shared/lib/organizer-client";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";

type CloudStatus = {
  configured: boolean;
  automatic: boolean;
  externalScheduler: boolean;
  busy: boolean;
  lastBackup: { completedAt: number } | null;
  error: string | null;
};

type Snapshot = { id: string; createdAt: string };

export function CloudWorkspaceBackup({ occupied }: { occupied: boolean }) {
  const { mutate } = useWorkspaceContext();
  const [status, setStatus] = useState<CloudStatus>();
  const [snapshots, setSnapshots] = useState<Snapshot[]>();
  const [selection, setSelection] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let mounted = true;
    const loadStatus = () => {
      void call<CloudStatus>("cloud-backup")
        .then((value) => { if (mounted) setStatus(value); })
        .catch(() => { if (mounted) setStatus(undefined); });
    };
    loadStatus();
    const timer = window.setInterval(loadStatus, 10_000);
    return () => { mounted = false; window.clearInterval(timer); };
  }, []);

  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not complete the cloud backup operation.");
    } finally {
      try {
        setStatus(await call<CloudStatus>("cloud-backup"));
      } catch {
        setStatus(undefined);
      }
      setBusy(false);
    }
  }

  async function list() {
    const available = await call<Snapshot[]>("cloud-backup/snapshots");
    setSnapshots(available);
    setSelection(available[0]?.id ?? "");
  }

  async function backup() {
    await call("cloud-backup/snapshots", "POST");
    setMessage("Complete encrypted backup saved to Supabase.");
    if (snapshots) await list();
  }

  async function restore() {
    const result = await mutate(() => call<{ sources: number; originals: number }>(
      "cloud-backup/restore", "POST", { id: selection },
    ));
    if (!result.saved) throw new Error(result.error);
    setMessage(`Restored ${result.value.sources} sources and ${result.value.originals} original files.`);
  }

  const working = busy || status?.busy;
  const automaticMessage = status?.externalScheduler
    ? "Automatic backups are managed by this computer’s scheduler."
    : "Automatic backups run daily when the backend is running and your workspace has changed.";
  return <section>
    <h2>Supabase backups</h2>
    {status?.configured ? <>
      <p>{status.automatic ? automaticMessage : "Run backups on demand or restore a saved copy below."}</p>
      {status.lastBackup && <p>Last backup from this computer {new Date(status.lastBackup.completedAt * 1000).toLocaleString()}</p>}
      <button disabled={working || !occupied} onClick={() => void perform(backup)}>Back up now</button>
      <button disabled={busy} onClick={() => void perform(list)}>Find cloud backups</button>
      {snapshots?.length === 0 && <p>No complete backups found.</p>}
      {!!snapshots?.length && <>
        <label>Backup to restore <select value={selection} disabled={busy} onChange={(event) => setSelection(event.target.value)}>
          {snapshots.map((snapshot) => <option key={snapshot.id} value={snapshot.id}>{new Date(snapshot.createdAt).toLocaleString()}</option>)}
        </select></label>
        {occupied ? <p>Open an empty workspace to restore a cloud backup.</p> :
          <button disabled={working || !selection} onClick={() => void perform(restore)}>Restore into this empty workspace</button>}
      </>}
    </> : <p>{status ? "Set up the private Supabase bucket and credentials in .local/action-cloud-backup.env." : "Checking cloud backup status…"}</p>}
    {working && <p role="status">Cloud backup operation in progress…</p>}
    {(error || status?.error) && <p className="oa-error" role="alert">{error || status?.error}</p>}
    {message && <p className="oa-status" role="status">{message}</p>}
  </section>;
}
