"use client";

import { useEffect, useRef, useState } from "react";
import { call, type Source } from "@/shared/lib/organizer-client";
import { audio } from "@/shared/workspace/presentation";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";
import styles from "./home.module.css";

type Suggestion = { title: string; taskId?: string };
type TodayPlan = {
  moments: { id: string; sourceId: string; version: number; title: string; quote: string; reason: string; startSeconds?: number }[];
  tasks: Suggestion[];
  error?: string;
};

export function HomeToday() {
  const {
    act, busy, capture, captureForm, captureThread, clearCapture, recorded, recordedUrl,
    recorder, recording, setCaptureThread, setError, startRecording, state,
  } = useWorkspaceContext();
  const [starting, setStarting] = useState(false);
  const source = captureThread ? state?.sources.filter((entry) => entry.threadId === captureThread).at(-1) : undefined;
  const processing = source && ["saved", "transcribing", "analyzing"].includes(source.status);
  const failed = source && (source.status === "failed" || source.status === "needs-transcript");

  async function record() {
    if (recording) {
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
          {!recorded && <button type="button" className="oa-primary" disabled={busy || starting || !!processing} onClick={() => void record()}>
            {recording ? "Stop recording" : starting ? "Opening microphone…" : "Record"}
          </button>}
        </div>
        {recorded && (
          <>
            {recordedUrl && <audio aria-label="Your new recording" controls src={recordedUrl} />}
            <div className="oa-actions">
              <button className="oa-primary" disabled={busy}>Save & suggest tasks</button>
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
        <TodayResults key={`${source.id}:${source.sourceVersion ?? 1}:${source.analysisVersion ?? 0}`} source={source} />
      )}
      {source && !processing && !recorded && !recording && (
        <button type="button" className="oa-text" disabled={busy || starting} onClick={() => {
          clearCapture();
          setCaptureThread("");
          const url = new URL(location.href);
          url.searchParams.delete("thread");
          history.replaceState(null, "", url);
        }}>Clear this plan</button>
      )}
    </section>
  );
}

function TodayResults({ source }: { source: Source }) {
  const { sourceById, sourceButton } = useWorkspaceContext();
  const [attempt, setAttempt] = useState(0);
  const [response, setResponse] = useState<{ attempt: number; plan: TodayPlan }>();
  const pending = useRef<{ attempt: number; request: Promise<TodayPlan> } | null>(null);

  useEffect(() => {
    if (pending.current?.attempt !== attempt) {
      pending.current = { attempt, request: call<TodayPlan>(`sources/${source.id}/today-plan`, "POST") };
    }
    let active = true;
    void pending.current.request.then(
      (plan) => { if (active) setResponse({ attempt, plan }); },
      (failure: Error) => {
        if (active) setResponse({ attempt, plan: { moments: [], tasks: [], error: failure.message } });
      },
    );
    return () => { active = false; };
  }, [attempt, source.id]);

  const plan = response?.attempt === attempt ? response.plan : undefined;
  if (!plan) return <p role="status" className="oa-muted">Putting together a few next steps…</p>;

  return (
    <div className={styles.results}>
      <section aria-labelledby="today-memories">
        <h3 id="today-memories">From your earlier notes</h3>
        {!plan.moments.length && <p className="oa-muted">No relevant earlier moments found.</p>}
        {plan.moments.map((moment) => {
          const earlier = sourceById(moment.sourceId);
          return (
          <article className={styles.moment} key={moment.id}>
            {sourceButton(moment.sourceId, moment.title, moment.version)}
            <blockquote>{moment.quote}</blockquote>
            {moment.reason && <p className="oa-muted">{moment.reason}</p>}
            {earlier?.audioFile && (
              <audio controls preload="none" aria-label="Play earlier journal"
                src={audio(earlier) + (moment.startSeconds === undefined ? "" : `#t=${moment.startSeconds}`)} />
            )}
          </article>
          );
        })}
      </section>
      {!!plan.tasks.length && <section aria-labelledby="today-suggestions">
        <h3 id="today-suggestions">Suggested to-dos</h3>
        <ul className="oa-todo-list">
          {plan.tasks.map((task) => <SuggestedTodo key={task.taskId ?? task.title} suggestion={task} />)}
        </ul>
      </section>}
      {plan.error && <div role="status">
        <p>{plan.error}</p>
        <button className="oa-text" onClick={() => setAttempt(attempt + 1)}>Retry suggestions</button>
      </div>}
    </div>
  );
}

function SuggestedTodo({ suggestion }: { suggestion: Suggestion }) {
  const { act, busy, state, tasks } = useWorkspaceContext();
  const captureKey = useRef<string>(null);
  const item = tasks.find((task) => task.id === suggestion.taskId);
  const saved = item ?? (!suggestion.taskId ? state?.todos?.find((todo) => todo.title === suggestion.title) : undefined);

  return (
    <li className={styles.suggestion}>
      {saved ? (
        <label className={`oa-todo-row${saved.done ? " is-complete" : ""}`}>
          <input type="checkbox" checked={saved.done} disabled={busy} onChange={(event) => {
            void act(() => call(`${item ? "items" : "todos"}/${saved.id}`, "PATCH", { done: event.target.checked }));
          }} />
          <span>{saved.title}</span>
        </label>
      ) : (
        <>
          <span>{suggestion.title}</span>
          <button className="oa-text" disabled={busy || !!suggestion.taskId} onClick={() => {
            const key = captureKey.current ??= crypto.randomUUID();
            void act(() => call("todos", "POST", { title: suggestion.title, captureKey: key }), "Added to your to-dos.");
          }}>{suggestion.taskId ? "Unavailable" : "Add to to-do list"}</button>
        </>
      )}
    </li>
  );
}
