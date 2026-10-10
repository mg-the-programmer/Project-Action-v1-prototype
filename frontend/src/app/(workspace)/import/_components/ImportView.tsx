"use client";

import { call } from "@/shared/lib/organizer-client";
import { date, audio } from "@/shared/workspace/presentation";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";

export function ImportView() {
  const { act, busy, capture, captureForm, go, heading, proposals, selected, setError, setFilter, setSelected, sourceRow, state } = useWorkspaceContext();

    const historical = state!.sources.filter((source) => source.origin !== "current");
    const indexed = historical.filter((source) => source.status === "ready").length;
    const failed = historical.filter((source) => ["failed", "needs-transcript"].includes(source.status)).length;
    const processing = historical.filter((source) => ["saved", "transcribing", "analyzing"].includes(source.status)).length;
    const historicalReview = proposals.filter((item) => historical.some((source) => source.id === item.sourceId)).length;
    const b =
      state!.batches.find((b) => b.id === selected) || state!.batches.at(-1);
    const sources = b
      ? state!.sources.filter((s) => b.sourceIds.includes(s.id))
      : [];
    const reviewCount = proposals.filter((i) =>
      sources.some((s) => s.id === i.sourceId),
    ).length;
    return (
      <>
        {heading(
          "Bring your earlier thoughts together.",
          "Import → process → review → organize. The originals stay with you.",
        )}
        <ol className="oa-steps">
          <li className="active">1 · Import</li>
          <li>2 · Review structure</li>
          <li>3 · Connected knowledge</li>
        </ol>
        <section className="oa-baseline"><div className="oa-section-heading"><h2>Historical context coverage</h2><span className="oa-badge">{state!.baseline?.ready ? "Marked ready by you" : "Building your context"}</span></div><p>{historical.length} saved sources · {indexed} indexed · {failed} need attention · {processing} processing · {historicalReview} suggestions awaiting review</p><p className="oa-muted">{historical.length ? "Readiness is your choice; failed or unreviewed material means coverage is still partial." : "Your baseline is empty. You can start a new journal now and add older context later."}</p><div className="oa-actions"><button disabled={busy} onClick={() => void act(() => call("baseline", "PATCH", { ready: !state!.baseline?.ready }), state!.baseline?.ready ? "Baseline reopened for more context." : "Baseline readiness saved. Coverage remains visible.")}>{state!.baseline?.ready ? "Keep building this baseline" : "Mark available context ready"}</button><button className="oa-text" onClick={() => go("NewJournal")}>Start a new journal →</button></div></section>
        <div className="oa-two-col">
          <form
            ref={captureForm}
            className="oa-panel"
            onSubmit={(e) =>
              void capture(e, "historical").catch((e) => setError(e.message))
            }
          >
            <h2>Old journals & notes</h2>
            <p>
              Choose audio, transcripts or Markdown exports from Notion.
              Identical files are recognized.
            </p>
            <label>
              Batch name
              <input
                name="title"
                placeholder="e.g. Creative reflections · last year"
              />
            </label>
            <label>
              Choose multiple files
              <input
                type="file"
                name="files"
                multiple
                accept=".txt,.md,.json,.m4a,.mp3,.mp4,.wav,.webm,.ogg,.flac"
                required
              />
            </label>
            <p className="oa-muted">
              Up to 30 files · 50 MB per file · 55 MB per upload
            </p>
            <button className="oa-primary" disabled={busy}>
              {busy ? "Saving…" : "Import and analyze"}
            </button>
          </form>
          <aside className="oa-context">
            <h2>A place for each thought.</h2>
            <p>
              Projects · Ideas · Learnings · Open questions · Examples ·
              Connections
            </p>
            <p>
              AI proposes a structure. You decide what belongs, what needs
              context, and which relationships matter.
            </p>
            <button
              onClick={() =>
                void act(
                  () => call("import-existing", "POST", {}),
                  "Existing knowledge imported. Review the new suggestions.",
                )
              }
              disabled={busy}
            >
              Bring in existing knowledge
            </button>
            <p className="oa-muted">
              Reads your existing configured Supabase journal and note entries.
            </p>
          </aside>
        </div>
        {state!.batches.length > 0 && (
          <section className="oa-batch-status">
            <div className="oa-section-heading">
              <h2>Batch progress</h2>
              <select
                aria-label="Select import batch"
                value={b?.id}
                onChange={(e) => setSelected(e.target.value)}
              >
                {state!.batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title} · {date(b.createdAt)}
                  </option>
                ))}
              </select>
            </div>
            <p>
              {sources.filter((s) => s.status === "ready").length} ready ·{" "}
              {sources.filter((s) => s.status === "failed").length} need
              attention · {reviewCount} suggestions awaiting review
            </p>
            {sources.map(sourceRow)}
            <div className="oa-actions">
              <button
                className="oa-primary"
                onClick={() => {
                  setFilter("all");
                  go("Review", b!.id);
                }}
              >
                Review this batch
              </button>
              <button onClick={() => go("Work")}>See organized thoughts</button>
              <button onClick={() => go("NewJournal")}>
                Reflect on a new journal →
              </button>
            </div>
          </section>
        )}
      </>
    );

}
