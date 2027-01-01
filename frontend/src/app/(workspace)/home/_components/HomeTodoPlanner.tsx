"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { call, type Source, type Thread } from "@/shared/lib/organizer-client";
import type { Todo, TodoFocus, TodoJournal } from "@/shared/types/organizer";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";
import styles from "./home.module.css";

type PlanEntry = { title: string; journal: TodoJournal; taskId?: string };
type PlanResponse = { needsFocus: true } | { focus: TodoFocus; tasks: PlanEntry[] };
type PlanStatus = "idle" | "planning" | "choose" | "retry" | "empty" | "saved";

export function HomeTodoPlanner({ reflection, recordingForTodos, setRecordingForTodos }: {
  reflection?: Source;
  recordingForTodos: boolean;
  setRecordingForTodos: (active: boolean) => void;
}) {
  const { act, busy, clearCapture, recorded, recordedUrl, recorder, recording, sourceById, startRecording } = useWorkspaceContext();
  const [starting, setStarting] = useState(false);
  const [recordingId, setRecordingId] = useState<string>();
  const [status, setStatus] = useState<PlanStatus>("idle");
  const [savedCount, setSavedCount] = useState(0);
  const [planFocus, setPlanFocus] = useState<TodoFocus>();
  const uploadThread = useRef<string>(null);
  const uploadAttempt = useRef<File>(null);
  const autoPlan = useRef<string>(null);
  const retryFocus = useRef<TodoFocus | undefined>(undefined);
  const saveAttempt = useRef<{ signature: string; focus: TodoFocus; entries: (PlanEntry & { captureKey: string })[] }>(null);

  const voiceNote = sourceById(recordingId);
  const waiting = !!recordingId && (!voiceNote || ["saved", "transcribing", "analyzing"].includes(voiceNote.status));
  const noteFailed = !!voiceNote && !voiceNote.text.trim() && ["failed", "needs-transcript"].includes(voiceNote.status);
  const draft = recordingForTodos ? recorded : null;
  const recordingHere = recordingForTodos && recording;
  const reflectionId = reflection?.text.trim() && ["ready", "failed"].includes(reflection.status) ? reflection.id : undefined;

  async function recordNote() {
    if (recordingHere) {
      recorder.current?.stop();
      return;
    }
    setStarting(true);
    setRecordingForTodos(true);
    try {
      if (await startRecording()) {
        uploadThread.current = null;
        setRecordingId(undefined);
        setStatus("idle");
      } else {
        setRecordingForTodos(false);
      }
    } finally {
      setStarting(false);
    }
  }

  async function uploadNote(file: File) {
    uploadAttempt.current = file;
    const ok = await act(async () => {
      if (!uploadThread.current) {
        const thread = await call<Thread>("threads", "POST", { title: "To-do voice note" });
        uploadThread.current = thread.id;
      }
      const form = new FormData();
      form.set("mode", "current");
      form.set("title", "To-do voice note");
      form.set("threadId", uploadThread.current);
      form.set("transcriptOnly", "true");
      form.append("files", file);
      const result = await call<{ sources: Source[] }>("upload", "POST", form);
      if (!result.sources[0]) throw new Error("The voice note could not be saved. Try again.");
      setRecordingId(result.sources[0].id);
    }, "To-do recording saved.");
    if (ok) {
      clearCapture();
      setRecordingForTodos(false);
    }
  }

  async function makePlan(focus?: TodoFocus) {
    retryFocus.current = focus;
    setStatus("planning");
    const input = { focus, recordingId, sourceId: reflectionId };
    const signature = JSON.stringify([input, voiceNote?.sourceVersion]);
    const ok = await act(async () => {
      if (saveAttempt.current?.signature !== signature) {
        const result = await call<PlanResponse>("todos/plan", "POST", input);
        if ("needsFocus" in result) {
          setStatus("choose");
          return "Choose a focus for today.";
        }
        setPlanFocus(result.focus);
        if (!result.tasks.length) {
          setStatus("empty");
          return "No matching untracked tasks found in earlier journals.";
        }
        saveAttempt.current = {
          signature, focus: result.focus,
          entries: result.tasks.map(({ title, journal, taskId }) => ({ title, journal, taskId, captureKey: crypto.randomUUID() })),
        };
      }
      const { entries, focus: chosenFocus } = saveAttempt.current;
      const saved = await call<Todo[]>("todos", "POST", { focus: chosenFocus, entries });
      setSavedCount(saved.length);
      setPlanFocus(chosenFocus);
      setStatus("saved");
      saveAttempt.current = null;
      return "Your journal tasks are in the homepage to-do list.";
    });
    if (!ok) setStatus("retry");
  }

  const autoUpload = useEffectEvent((file: File) => {
    if (uploadAttempt.current !== file) void uploadNote(file);
  });
  const planFromNote = useEffectEvent((id: string) => {
    if (autoPlan.current === id) return;
    autoPlan.current = id;
    void makePlan();
  });
  useEffect(() => {
    if (draft && !busy) autoUpload(draft);
  }, [busy, draft]);
  useEffect(() => {
    if (voiceNote?.text.trim() && !waiting && !busy && !draft && !recordingHere && status === "idle") {
      planFromNote(voiceNote.id);
    }
  }, [busy, draft, recordingHere, status, voiceNote, waiting]);

  return (
    <section className={`${styles.panel} ${styles.todoPlanner}`} aria-labelledby="todo-planner-heading">
      <div className={styles.plannerHeader}>
        <div>
          <h2 id="todo-planner-heading" tabIndex={-1}>Create a to-do list</h2>
          <p className="oa-muted">Say how you’re feeling or what you’d like to work on. Your list will pull from unfinished tasks in earlier journals.</p>
        </div>
        <button type="button" className={`oa-primary ${styles.recordButton}`}
          disabled={busy || starting || waiting || !!draft || (!recordingForTodos && (recording || !!recorded))}
          onClick={() => void recordNote()}>
          <span aria-hidden="true" className={recordingHere ? styles.recordingDot : styles.recordDot} />
          {recordingHere ? "Stop recording" : starting ? "Opening microphone…" : "Record for to-dos"}
        </button>
      </div>

      {draft && busy && <p role="status" className="oa-muted">Saving your recording…</p>}
      {draft && !busy && uploadAttempt.current === draft && <div className="oa-actions">
        {recordedUrl && <audio aria-label="Play unsent to-do recording" src={recordedUrl} controls />}
        <button type="button" className="oa-text" onClick={() => void uploadNote(draft)}>Retry saving recording</button>
        <button type="button" className="oa-text" onClick={() => {
          clearCapture();
          setRecordingForTodos(false);
        }}>Discard recording</button>
      </div>}
      {waiting && <p role="status" className="oa-muted">Transcribing your recording…</p>}
      {noteFailed && voiceNote && <div className="oa-actions">
        <p role="status">{voiceNote.error || "This recording needs a transcript."}</p>
        <button type="button" className="oa-text" disabled={busy}
          onClick={() => void act(() => call(`sources/${voiceNote.id}/retry`, "POST"), "Retrying transcription.")}>Retry transcription</button>
      </div>}
      {voiceNote?.text.trim() && !waiting && <details className={styles.plannerTranscript}>
        <summary>What I heard</summary>
        <p>{voiceNote.text}</p>
      </details>}

      {status === "idle" && !recordingId && !draft && !recordingHere && <button type="button" className="oa-text" disabled={busy || starting}
        onClick={() => setStatus("choose")}>Choose a focus instead</button>}
      {(status === "choose" || status === "empty") && <div className={styles.focusPrompt}>
        {status === "empty" && <p role="status">No matching unfinished tasks were found for {planFocus} work.</p>}
        <p id="todo-focus-question">Do you feel creative or productive today?</p>
        <div className={styles.focusOptions} role="group" aria-labelledby="todo-focus-question">
          <button type="button" disabled={busy || recordingHere || !!draft || starting} onClick={() => void makePlan("creative")}>Creative</button>
          <button type="button" disabled={busy || recordingHere || !!draft || starting} onClick={() => void makePlan("productive")}>Productive</button>
        </div>
      </div>}
      {status === "planning" && <p role="status" className="oa-muted">Looking for unfinished tasks in your earlier journals…</p>}
      {status === "retry" && <button type="button" className="oa-text" disabled={busy || recordingHere || !!draft || starting}
        onClick={() => void makePlan(retryFocus.current)}>Retry creating to-dos</button>}
      {status === "saved" && <div className={styles.plannerSuccess}>
        <p role="status">{savedCount} {planFocus} {savedCount === 1 ? "task" : "tasks"} in your to-do list.</p>
        <a href="#home-todo-heading">View to-do list ↓</a>
      </div>}
    </section>
  );
}
