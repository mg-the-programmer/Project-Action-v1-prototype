"use client";

import { useState } from "react";
import { call, type Item } from "@/shared/lib/organizer-client";
import type { Recreation } from "@/shared/types/organizer";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";

export function MemoryRecreations({ moment, records, configured }: { moment: Item; records: Recreation[]; configured: boolean }) {
  const { mutate } = useWorkspaceContext();
  const [scenario, setScenario] = useState(moment.event || moment.description || moment.quote || moment.title);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const generating = records.some((record) => record.status === "generating");
  async function generate() {
    setBusy(true); setError("");
    try {
      const result = await mutate(() => call(`moments/${moment.id}/recreate`, "POST", { scenario }));
      if (!result.saved) setError(result.error);
    }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Could not start this recreation. Your original memory remains available."); }
    finally { setBusy(false); }
  }
  return <section className="oa-recreations">
    <h3>Recreate this remembered scene</h3>
    <p>Optional AI illustrations accompany your original words and recording. Review the scene before creating an image.</p>
    {!configured && <p className="oa-warning">Image generation needs provider setup. Your memories and original playback remain available.</p>}
    <form onSubmit={(event) => { event.preventDefault(); void generate(); }}>
      <label>Remembered scenario<textarea required maxLength={8000} rows={4} value={scenario} onChange={(event) => setScenario(event.target.value)} /></label>
      <button className="oa-primary" disabled={!configured || busy || generating}>{generating ? "Creating illustration…" : busy ? "Starting…" : "Create AI recreation"}</button>
      {error && <p role="alert" className="oa-error">{error}</p>}
    </form>
    {records.slice().reverse().map((record) => <article key={record.id} className="oa-record">
      <p className="oa-eyebrow">AI recreation · {new Date(record.createdAt).toLocaleString()}</p>
      {record.status === "ready" && <figure><img src={`/api/recreations/${record.id}/image`} alt={`AI illustration of this remembered scenario: ${record.scenario}`} /><figcaption>AI recreation of a remembered scene. It is not a photograph or evidence of the event.</figcaption></figure>}
      {record.status === "generating" && <p role="status">Creating an illustration of this scene. You can leave this page and return.</p>}
      {record.status === "failed" && <p role="alert" className="oa-warning">{record.error || "Generation failed. Your original memory remains safe."}</p>}
      <details><summary>Scene and generation provenance</summary><p>{record.scenario}</p><pre>{record.prompt}</pre></details>
      {record.status !== "generating" && <button onClick={() => setScenario(record.scenario)}>Use this scene in the form</button>}
    </article>)}
  </section>;
}
