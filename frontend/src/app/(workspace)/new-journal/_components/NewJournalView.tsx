"use client";

import { useState } from "react";
import { call } from "@/shared/lib/organizer-client";
import { audio } from "@/shared/workspace/presentation";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";
import { JournalFilePicker } from "@/shared/components/JournalFilePicker";
import styles from "@/shared/styles/journal-intake.module.css";

export function NewJournalView() {
  const {
    act, busy, captureThread, clearCapture, connectionCard, go, heading,
    setCaptureThread, setPromptedBy, sourceButton, sourceById, sourceRow, state,
  } = useWorkspaceContext();

    const thread = state!.threads.find((t) => t.id === captureThread);
    const sources = state!.sources.filter((s) => s.threadId === captureThread);
    const links = state!.links.filter(
      (l) => sources.some((s) => s.id === l.from) && l.status !== "irrelevant",
    );
    const processing = sources.some((s) =>
      ["saved", "transcribing", "analyzing"].includes(s.status),
    );
    return (
      <div className={styles.intake}>
        {heading(
          "New journal",
          "Record, write, or upload a thought to start or continue a reflection.",
        )}
        <div className="oa-thread-picker">
          <label>
            Reflection
            <select
              value={captureThread}
              onChange={(e) => {
                clearCapture();
                setCaptureThread(e.target.value);
                setPromptedBy("");
                const url = new URL(location.href);
                if (e.target.value)
                  url.searchParams.set("thread", e.target.value);
                else url.searchParams.delete("thread");
                url.searchParams.delete("promptedBy");
                history.replaceState(null, "", url);
              }}
            >
              <option value="">Start a new reflection</option>
              {state!.threads.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} · {t.status}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="oa-reflection-layout">
          <section>
            {(!thread || thread.status === "reflecting") && (
              <NewJournalForm hasSources={sources.length > 0} />
            )}
            {sources.map((s, index) => (
              <article className="oa-current-source" key={s.id}>
                <p className="oa-eyebrow">Reflection journal {index + 1}</p>
                {sourceRow(s)}
                {s.promptedBy && <p className="oa-muted">Prompted by: {sourceButton(s.promptedBy, sourceById(s.promptedBy)?.title || "Earlier moment")}</p>}
                {s.audioFile && <audio controls src={audio(s)} />}
                <p className="oa-preserve-text">
                  {s.text ||
                    "Your original recording is saved. Waiting for its transcript."}
                </p>
                {s.error && (
                  <div className="oa-warning">
                    {s.error}
                    <button
                      className="oa-text"
                      onClick={() => go("Library", s.id)}
                    >
                      Add or correct transcript
                    </button>
                  </div>
                )}
              </article>
            ))}
            {thread && sources.length > 0 && (
              <div className="oa-finish">
                <p>No tasks are created while you are reflecting.</p>
                {thread.error && (
                  <div className="oa-warning">{thread.error}</div>
                )}
                <div className="oa-actions">
                  {thread.status === "reflecting" || thread.error ? (
                    <>
                      <button
                        className="oa-primary"
                        disabled={busy || processing || !!thread.busy}
                        onClick={() =>
                          void act(
                            () =>
                              call(`threads/${thread.id}/finish`, "POST", {}),
                            "Reflection finished. Organizing your thoughts…",
                          )
                        }
                      >
                        {thread.busy
                          ? "Organizing…"
                          : "Finish reflection & organize"}
                      </button>
                      <button
                        disabled={busy || processing || !!thread.busy}
                        onClick={() =>
                          void act(
                            () =>
                              call(`threads/${thread.id}/finish`, "POST", {
                                manual: true,
                              }),
                            "Reflection finished. Add your own structure from the review screen.",
                          )
                        }
                      >
                        Finish with manual review
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        className="oa-primary"
                        disabled={thread.busy}
                        onClick={() => go("Review", thread.id)}
                      >
                        {thread.busy
                          ? "Organizing…"
                          : "Review organized suggestions →"}
                      </button>
                      <button
                        disabled={busy || thread.busy}
                        onClick={() =>
                          void act(
                            () =>
                              call(`threads/${thread.id}/reopen`, "POST", {}),
                            "Reflection reopened. Existing reviewed work is preserved.",
                          )
                        }
                      >
                        Add another thought
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </section>
          <aside className="oa-context">
            <div className="oa-eyebrow">✦ Your buddy</div>
            <h2>Hey, this brought something back.</h2>
            {(thread?.memoryCoverage?.error || sources.find(source=>source.memoryCoverage?.error)?.memoryCoverage?.error) && <p className="oa-warning" role="status">{thread?.memoryCoverage?.error || sources.find(source=>source.memoryCoverage?.error)?.memoryCoverage?.error}</p>}
            {processing ? (
              <p>
                Looking through earlier journals and your confirmed knowledge…
              </p>
            ) : links.length ? (
              links.map(connectionCard)
            ) : (
              <p>
                {sources.length
                  ? "No related moment has been suggested yet. Keep reflecting; a connection does not need to be forced."
                  : "Save a journal to look for earlier moments. Your reflections and original recordings will appear together here."}
              </p>
            )}
            <p className="oa-muted">
              Connections are suggestions. You decide whether they still fit
              your thinking.
            </p>
          </aside>
        </div>
      </div>
    );

}

function NewJournalForm({ hasSources }: { hasSources: boolean }) {
  const {
    busy, capture, captureForm, captureThread, promptedBy, recorded, recordedUrl,
    recorder, recording, setError, setPromptedBy, setRecorded, sourceButton,
    startRecording, state,
  } = useWorkspaceContext();
  const [selectedCount, setSelectedCount] = useState(0);

  return (
    <form
      ref={captureForm}
      className="oa-panel"
      onSubmit={(e) =>
        void capture(e, "current").catch((e) => setError(e.message))
      }
    >
      <h2>{hasSources ? "Add your next thought." : "What’s on your mind?"}</h2>
      <div className="oa-actions">
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            recording
              ? recorder.current?.stop()
              : void startRecording()
          }
        >
          {recording ? "Stop recording" : "Record journal"}
        </button>
        {recorded && (
          <>
            <span className="oa-badge">
              Recording ready to upload
            </span>
            <button type="button" onClick={() => setRecorded(null)}>
              Clear recording
            </button>
          </>
        )}
      </div>
      {recorded && <audio controls src={recordedUrl} />}
      <label>
        Journal title
        <input name="title" placeholder="Give this moment a name" />
      </label>
      <label>Earlier moment that prompted this journal<select value={promptedBy} onChange={(event) => { setPromptedBy(event.target.value); const url = new URL(location.href); if (event.target.value) url.searchParams.set("promptedBy", event.target.value); else url.searchParams.delete("promptedBy"); history.replaceState(null, "", url); }}><option value="">No particular moment</option>{state!.sources.filter((source) => source.origin !== "current" || source.threadId === captureThread || state!.threads.find((entry) => entry.id === source.threadId)?.status === "finished").map((source) => <option key={source.id} value={source.id}>{source.title}</option>)}</select></label>
      {promptedBy && sourceButton(promptedBy, "Revisit the prompting journal")}
      <JournalFilePicker
        label="Upload journal files"
        describedBy="journal-upload-help"
        disabled={busy}
        onCountChange={setSelectedCount}
      />
      <p className="oa-muted" id="journal-upload-help">
        Select up to 30 files at once, up to 50 MB total. Leave Your
        words blank for multiple files.
      </p>
      <label>
        Your words
        <textarea
          name="text"
          rows={7}
          placeholder="Write in your own language. Keep the thought as it is."
          aria-describedby="journal-text-help"
        />
      </label>
      <p className="oa-muted" id="journal-text-help">
        Write a reflection on its own, or add a transcript for one audio recording.
      </p>
      <button className="oa-primary" disabled={busy || recording}>
        {busy
          ? "Saving…"
          : selectedCount > 1
            ? `Save ${selectedCount} files & find context`
            : hasSources
              ? "Save follow-up & find context"
              : "Save journal & find context"}
      </button>
    </form>
  );
}
