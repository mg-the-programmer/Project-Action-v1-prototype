"use client";

import { useState } from "react";
import { call, type Source } from "@/shared/lib/organizer-client";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";
import styles from "./home.module.css";

import { ReflectionMap } from "./ReflectionMap";

export function HomeToday({ source, recordingForTodos }: {
  source?: Source;
  recordingForTodos: boolean;
}) {
  const {
    act, busy, capture, captureForm, captureThread, clearCapture, recorded, recordedUrl,
    recorder, recording, setCaptureThread, setError, startRecording,
  } = useWorkspaceContext();
  const [starting, setStarting] = useState(false);
  const reflectionRecording = !recordingForTodos && recording;
  const reflectionDraft = !recordingForTodos && recorded;
  const processing = source && ["saved", "transcribing", "analyzing"].includes(source.status);
  const failed = source && (source.status === "failed" || source.status === "needs-transcript");

  async function record() {
    if (reflectionRecording) {
      recorder.current?.stop();
      return;
    }
    setStarting(true);
    try {
      await startRecording();
    } finally {
      setStarting(false);
    }
  }

  return (
    <section className={styles.panel} aria-labelledby="today-heading">
      <form ref={captureForm} onSubmit={(event) => {
        void capture(event, "current", source ? "" : captureThread).catch((failure) => setError(failure.message));
      }}>
        <input type="hidden" name="title" value="Today’s reflection" />
        <div className="oa-section-heading">
          <h2 id="today-heading">What’s on your mind today?</h2>
          {!reflectionDraft && <button type="button" className="oa-primary" disabled={busy || starting || !!processing || recordingForTodos} onClick={() => void record()}>
            {reflectionRecording ? "Stop recording" : starting ? "Opening microphone…" : "Record"}
          </button>}
        </div>
        {reflectionDraft && (
          <>
            {recordedUrl && <audio aria-label="Your new recording" controls src={recordedUrl} />}
            <div className="oa-actions">
              <button className="oa-primary" disabled={busy}>Save reflection</button>
              <button type="button" disabled={busy} onClick={clearCapture}>Discard recording</button>
            </div>
          </>
        )}
      </form>

      {processing && <p className="oa-muted" role="status">Finding related memories from your journal…</p>}
      {failed && <div role="status">
        <p>{source.error || "This journal needs a transcript."}</p>
        <button className="oa-text" disabled={busy} onClick={() => void act(() => call(`sources/${source.id}/retry`, "POST"), "Retrying journal processing.")}>
          Retry journal processing
        </button>
      </div>}
      {source?.text.trim() && !processing && (
        <ReflectionMap key={`${source.id}:${source.sourceVersion ?? 1}:${source.analysisVersion ?? 0}`} source={source} />
      )}
      {source && !processing && !reflectionDraft && !reflectionRecording && (
        <button type="button" className="oa-text" disabled={busy || starting} onClick={() => {
          if (!recordingForTodos) clearCapture();
          setCaptureThread("");
          const url = new URL(location.href);
          url.searchParams.delete("thread");
          history.replaceState(null, "", url);
        }}>Clear reflection</button>
      )}
    </section>
  );
}
