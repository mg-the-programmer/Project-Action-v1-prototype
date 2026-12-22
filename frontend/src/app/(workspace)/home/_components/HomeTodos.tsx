"use client";

import { useRef, useState } from "react";
import { call } from "@/shared/lib/organizer-client";
import type { Todo } from "@/shared/types/organizer";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";

export function HomeTodos() {
  const { state, act, busy } = useWorkspaceContext();
  const [draft, setDraft] = useState("");
  const capture = useRef<{ key: string; title: string } | null>(null);
  const todos = state?.todos || [];
  const open = todos.filter((todo) => !todo.done);
  const completed = todos.filter((todo) => todo.done);

  function rows(entries: Todo[]) {
    return <ul className="oa-todo-list">{entries.map((todo) => <li key={todo.id}>
      <label className={`oa-todo-row ${todo.done ? "is-complete" : ""}`}>
        <input type="checkbox" checked={todo.done} disabled={busy} onChange={(event) => {
          void act(() => call(`todos/${todo.id}`, "PATCH", { done: event.target.checked }), event.target.checked ? "To-do completed." : "To-do reopened.");
        }} />
        <span>{todo.title}</span>
      </label>
    </li>)}</ul>;
  }

  return <section className="oa-home-section oa-todos" aria-labelledby="home-todo-heading">
    <div className="oa-section-heading"><div><h2 id="home-todo-heading">To-do</h2><p className="oa-muted">Small things you want to get done.</p></div><span className="oa-todo-count">{open.length} to do</span></div>
    <form className="oa-todo-add" onSubmit={(event) => {
      event.preventDefault();
      const title = draft.trim();
      if (!title || busy) return;
      if (!capture.current || capture.current.title !== title) capture.current = { key: crypto.randomUUID(), title };
      const captureKey = capture.current.key;
      void act(() => call("todos", "POST", { title, captureKey }), "To-do added.").then((ok) => {
        if (ok) { setDraft(""); capture.current = null; }
      });
    }}>
      <input aria-label="New to-do" placeholder="Add something to do…" value={draft} maxLength={300} disabled={busy} onChange={(event) => setDraft(event.target.value)} />
      <button className="oa-primary" disabled={busy || !draft.trim()}>＋ Add</button>
    </form>
    {open.length ? rows(open) : <p className="oa-todo-empty">{completed.length ? "All caught up. Add something whenever you need." : "Your list is clear. Add a reminder whenever you need."}</p>}
    {!!completed.length && <details className="oa-todo-completed"><summary>Completed · {completed.length}</summary>{rows(completed)}</details>}
  </section>;
}
