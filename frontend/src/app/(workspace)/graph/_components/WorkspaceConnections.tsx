"use client";

import { useMemo, useState } from "react";
import { call, type AppState, type Connection } from "@/shared/lib/organizer-client";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";
import { indexConnections } from "@/shared/workspace/connection-tree";
import { ConnectionTree, type TreeArrangement } from "@/shared/workspace/components/ConnectionTree";

export function WorkspaceConnections({ state, selected, focus, open, evidence, act, busy, error }: {
  state: AppState; selected: string; focus: (id: string) => void; open: (id: string) => void;
  evidence: (id: string, version?: number) => void;
  act: (work: () => Promise<unknown>, message?: string) => Promise<boolean>; busy: boolean; error: string;
}) {
  const { go } = useWorkspaceContext();
  const [arrangement, setArrangement] = useState<TreeArrangement>("goal");
  const [kind, setKind] = useState("all");
  const [suggestions, setSuggestions] = useState(true);
  const index = useMemo(() => indexConnections(state, suggestions), [state, suggestions]);
  const all = index.records;
  const selectedNode = index.byId.get(selected);
  const selectedItem = state.items.find((item) => item.id === selected);
  const selectedGoal = index.goals.some((goal) => goal.id === selected);
  const defaultFrom = selectedNode?.id ?? all[0]?.id;
  const defaultTo = all.find((node) => node.id !== defaultFrom)?.id;
  const connectionOptions = all.map((node) => (
    <option value={node.id} key={node.id}>{node.kind} · {node.title}</option>
  ));

  function relationship(link: Connection) {
    return <article className="oa-record" key={link.id}><span className="oa-badge">{link.status} · {link.origin === "ai" ? "AI proposal origin" : "Owner-created link"}</span><h3>{link.label}</h3><p>{index.byId.get(link.from)?.title} → {index.byId.get(link.to)?.title}</p><p>{link.reason}</p>
      {link.fromQuote && <blockquote>{link.fromQuote}</blockquote>}{link.toQuote && <blockquote>{link.toQuote}</blockquote>}
      <details><summary>Edit connection wording</summary><form onSubmit={async (event) => { event.preventDefault(); const form = new FormData(event.currentTarget); await act(() => call(`links/${link.id}`, "PATCH", { label: form.get("label"), reason: form.get("reason"), status: link.status, comment: form.get("comment") || "" }), "Connection wording saved."); }}>
        <label>Relationship label<input key={link.id + link.label} name="label" required defaultValue={link.label} /></label><label>Why these belong together<textarea key={link.id + link.reason} name="reason" required defaultValue={link.reason} rows={2} /></label>{link.status === "irrelevant" && <label>Explain this update<input name="comment" required /></label>}{error && <p role="alert" className="oa-error">{error}</p>}<button disabled={busy}>Save wording</button>
      </form></details>
      <div className="oa-actions">{link.status !== "confirmed" && <button disabled={busy} onClick={() => void act(() => call(`links/${link.id}`, "PATCH", { status: "confirmed" }), "Connection kept. Its history remains available.")}>{link.status === "irrelevant" ? "Restore connection" : "Keep connection"}</button>}</div>
      {link.status !== "irrelevant" && <details><summary>{link.status === "suggested" ? "Reject this suggestion" : "Mark this connection irrelevant"}</summary><form onSubmit={async (event) => { event.preventDefault(); const form = event.currentTarget, fields = new FormData(form); if (await act(() => call(`links/${link.id}`, "PATCH", { status: "irrelevant", comment: fields.get("comment") }), "Connection marked irrelevant; originals and history are kept.")) form.reset(); }}><label>Why it does not fit<input name="comment" required /></label>{error && <p role="alert" className="oa-error">{error}</p>}<button disabled={busy}>Save decision</button></form></details>}
      {!!link.history?.length && <details><summary>Earlier wording and decisions</summary>{link.history.map((entry, index) => <p key={index}>{new Date(entry.at).toLocaleString()} · {entry.status} · {entry.label} · {entry.reason}</p>)}</details>}
      {!!link.comments.length && <details><summary>Decision comments</summary>{link.comments.map((comment, index) => <p key={index}>{new Date(comment.at).toLocaleString()} · {comment.text}</p>)}</details>}
    </article>;
  }
  return <>
    <div className="oa-graph-tools">
      {selectedNode && <button onClick={() => focus("")}>← All connections</button>}
      <label>Arrange by<select value={arrangement} onChange={(event) => {
        setArrangement(event.target.value as TreeArrangement);
        if (selectedNode) focus("");
      }}>
        <option value="goal">Goal</option>
        <option value="topic">Learning topic</option>
        <option value="record">Record type</option>
      </select></label>
      {!selectedNode && arrangement === "record" && (
        <label>Starting records<select value={kind} onChange={(event) => setKind(event.target.value)}>
          <option value="all">All types</option>
          {[...new Set(all.map((node) => node.kind))].sort().map((type) => <option key={type}>{type}</option>)}
        </select></label>
      )}
      <label className="oa-check"><input type="checkbox" checked={suggestions} onChange={(event) => setSuggestions(event.target.checked)} />Show suggestions</label>
    </div>
    <ConnectionTree index={index} rootId={selectedNode?.id} arrangement={arrangement}
      kind={arrangement === "record" ? kind : "all"} onChoose={focus} onOpenRoot={open} />
    {!selectedNode && arrangement === "goal" && !index.goals.length && (
      <button className="oa-text" onClick={() => go("Direction")}>Open Direction ↗</button>
    )}
    {!selectedNode && arrangement === "topic" && !all.some((record) => record.kind === "topic") && (
      <button className="oa-text" onClick={() => go("Learnings")}>Open Learnings ↗</button>
    )}
    {arrangement === "goal" && index.goals.length > 0 && all.length > 1 && (
      <details>
        <summary>Record a goal decision</summary>
        <form key={selectedNode?.id} onSubmit={async (event) => {
          event.preventDefault();
          const element = event.currentTarget;
          const fields = new FormData(element);
          const from = String(fields.get("goal"));
          const saved = await act(() => call("links/goal-decision", "POST", {
            goalId: from, decisionId: fields.get("decision"), reason: fields.get("reason"),
          }), "Goal decision saved.");
          if (saved) {
            element.reset();
            const disclosure = element.closest("details");
            if (disclosure) disclosure.open = false;
            if (selected !== from) focus(from);
          }
        }}>
          <div className="oa-two-col">
            <label>Goal<select name="goal" defaultValue={selectedGoal ? selected : ""} required>
              <option value="" disabled>Choose a goal</option>
              {index.goals.map((goal) => <option key={goal.id} value={goal.id}>{goal.title}</option>)}
            </select></label>
            <label>Decision record<select name="decision" defaultValue={selectedNode && !selectedGoal ? selected : ""} required>
              <option value="" disabled>Choose the saved record for your decision</option>
              {connectionOptions}
            </select></label>
          </div>
          <label>Why did this goal lead to the decision?<textarea name="reason" rows={3} required maxLength={20000} /></label>
          {error && <p role="alert" className="oa-error">{error}</p>}
          <button disabled={busy}>Save goal decision</button>
        </form>
      </details>
    )}
    {selectedNode && <section className="oa-record">
      <p className="oa-eyebrow">{selectedNode.kind}</p>
      <h2>{selectedNode.title}</h2>
      <p>{selectedNode.description}</p>
      {selectedItem?.quote && <blockquote>{selectedItem.quote}</blockquote>}
      <div className="oa-actions">
        <button onClick={() => open(selectedNode.id)}>Open in its workspace view</button>
        {selectedItem?.sourceId && <button onClick={() => evidence(selectedItem.sourceId!, selectedItem.sourceVersion)}>Inspect original evidence</button>}
      </div>
      {state.links.filter((link) => link.status !== "irrelevant" && (link.from === selected || link.to === selected)).map(relationship)}
    </section>}
    <details>
      <summary>Add a labeled connection</summary>
      <form key={selectedNode?.id} onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        await act(() => call("links", "POST", {
          from: form.get("from"), to: form.get("to"), label: form.get("label"),
        }), "Manual connection saved.");
      }}>
        <div className="oa-two-col">
          <label>From<select name="from" defaultValue={defaultFrom}>{connectionOptions}</select></label>
          <label>To<select name="to" defaultValue={defaultTo}>{connectionOptions}</select></label>
        </div>
        <label>How these connect<input name="label" required maxLength={2000} /></label>
        {error && <p role="alert" className="oa-error">{error}</p>}
        <button disabled={busy || all.length < 2}>Keep manual connection</button>
      </form>
    </details>
    <details><summary>Pending connections · {state.links.filter((link) => link.status === "suggested").length}</summary>{state.links.filter((link) => link.status === "suggested").map(relationship)}</details>
    <details><summary>Connections marked irrelevant · {state.links.filter((link) => link.status === "irrelevant").length}</summary>{state.links.filter((link) => link.status === "irrelevant").map(relationship)}</details>
  </>;
}
