"use client";

import { useEffect, useState } from "react";
import { JournalFilePicker } from "@/shared/components/JournalFilePicker";
import { call, type Source } from "@/shared/lib/organizer-client";
import type { Batch, BatchFile } from "@/shared/types/organizer";
import { date, audio, formatFileSize } from "@/shared/workspace/presentation";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";
import intakeStyles from "@/shared/styles/journal-intake.module.css";
import styles from "./import.module.css";

export function ImportView() {
  const { act, busy, capture, captureForm, go, heading, proposals, selected, setError, setFilter, setSelected, state } = useWorkspaceContext();
  const [selectedCount, setSelectedCount] = useState(0);

    const historical = state!.sources.filter((source) => source.origin !== "current");
    const indexed = historical.filter((source) => source.status === "ready").length;
    const failed = historical.filter((source) => ["failed", "needs-transcript"].includes(source.status)).length;
    const processing = historical.filter((source) => ["saved", "transcribing", "analyzing"].includes(source.status)).length;
    const historicalReview = proposals.filter((item) => historical.some((source) => source.id === item.sourceId)).length;
    const baselineReady = !!state!.baseline?.ready;
    const b =
      state!.batches.find((b) => b.id === selected) || state!.batches.at(-1);
    const sources = b
      ? state!.sources.filter((s) => b.sourceIds.includes(s.id))
      : [];
    const reviewCount = proposals.filter((i) =>
      sources.some((s) => s.id === i.sourceId),
    ).length;
    return (
      <div className={intakeStyles.intake}>
        {heading(
          "Import old journals & notes",
          "Upload earlier recordings or notes, then review the suggestions.",
        )}
        <ol className={`oa-steps ${styles.steps}`}>
          <li className="active">1 · Import</li>
          <li>2 · Review structure</li>
          <li>3 · Connected knowledge</li>
        </ol>
        <div className={styles.layout}>
          <form
            ref={captureForm}
            className="oa-panel"
            onSubmit={(e) =>
              void capture(e, "historical").catch((e) => setError(e.message))
            }
          >
            <h2>Upload files</h2>
            <p>Choose audio, transcripts, text or Markdown.</p>
            <label>
              Batch name
              <input
                name="title"
                placeholder="e.g. Creative reflections · last year"
              />
            </label>
            <JournalFilePicker
              label="Choose multiple files"
              describedBy="import-upload-help"
              disabled={busy}
              required
              showDetails
              onCountChange={setSelectedCount}
            />
            <p className="oa-muted" id="import-upload-help">
              Up to 30 files · 50 MiB total
            </p>
            <button className="oa-primary" disabled={busy}>
              {busy ? "Saving…" : selectedCount > 1 ? `Import ${selectedCount} files and analyze` : "Import and analyze"}
            </button>
          </form>
          {b && (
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
              <button
                className={`oa-primary ${styles.batchReview}`}
                onClick={() => {
                  setFilter("all");
                  go("Review", b.id);
                }}
              >
                Review this batch
              </button>
              <ImportedSources key={b.id} batch={b} sources={sources} />
              <div className="oa-actions">
                <button onClick={() => go("Work")}>See organized thoughts</button>
                <button onClick={() => go("NewJournal")}>
                  Reflect on a new journal →
                </button>
              </div>
            </section>
          )}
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
          <section className="oa-baseline">
            <div className="oa-section-heading">
              <h2>Historical context coverage</h2>
              <span className="oa-badge">{baselineReady ? "Marked ready by you" : "Building your context"}</span>
            </div>
            <p>
              {historical.length} saved sources · {indexed} indexed · {failed} need attention ·{" "}
              {processing} processing · {historicalReview} suggestions awaiting review
            </p>
            <p className="oa-muted">
              {historical.length
                ? "Failed or unreviewed sources still need attention."
                : "Your baseline is empty. You can start a new journal now and add older context later."}
            </p>
            <div className="oa-actions">
              <button disabled={busy} onClick={() => void act(
                () => call("baseline", "PATCH", { ready: !baselineReady }),
                baselineReady ? "Baseline reopened for more context." : "Baseline readiness saved.",
              )}>
                {baselineReady ? "Keep building this baseline" : "Mark available context ready"}
              </button>
              <button className="oa-text" onClick={() => go("NewJournal")}>Start a new journal →</button>
            </div>
          </section>
        </div>
      </div>
    );

}

function ImportedSources({ batch, sources }: { batch: Batch; sources: Source[] }) {
  const { sourceRow } = useWorkspaceContext();
  const [olderFiles, setOlderFiles] = useState<BatchFile[]>();
  const hasSavedFiles = batch.files !== undefined;

  useEffect(() => {
    if (hasSavedFiles) return;
    let active = true;
    void call<BatchFile[]>(`batches/${encodeURIComponent(batch.id)}/files`)
      .then((files) => { if (active) setOlderFiles(files); })
      .catch(() => {});
    return () => { active = false; };
  }, [batch.id, hasSavedFiles]);

  return sources.map((source) => {
    const files = (batch.files ?? olderFiles)?.filter((file) => file.sourceId === source.id) ?? [{
      name: source.fileName || source.title,
      sourceId: source.id,
      size: null,
      hasAudio: !!source.audioFile,
    }];

    return (
      <div className={styles.savedSource} key={source.id}>
        {sourceRow(source)}
        {files.map((file, index) => (
          <div className={styles.savedFile} key={index}>
            <div className={styles.fileMetadata}>
              <span>{file.name}</span>
              <small className="oa-muted">{file.size === null ? "Size unavailable" : formatFileSize(file.size)}</small>
            </div>
            {file.hasAudio && source.audioFile && (
              <audio aria-label={`Play saved ${file.name}`} controls preload="none" src={audio(source)} />
            )}
          </div>
        ))}
      </div>
    );
  });
}
