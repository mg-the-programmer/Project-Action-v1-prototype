"use client";

import { useRef, useState, type PointerEvent } from "react";
import { call, type AppState, type Connection } from "@/shared/lib/organizer-client";

type Node = { id: string; title: string; kind: string; description: string };
type Edge = { id: string; from: string; to: string; label: string; suggested?: boolean; derived?: boolean };
type Point = { x: number; y: number };
export function WorkspaceGraph({ state, selected, focus, open, evidence, act, busy, error }: {
  state: AppState; selected: string; focus: (id: string) => void; open: (id: string) => void;
  evidence: (id: string, version?: number) => void;
  act: (work: () => Promise<unknown>, message?: string) => Promise<boolean>; busy: boolean; error: string;
}) {
  const [type, setType] = useState("all"), [suggestions, setSuggestions] = useState(true), [neighborhood, setNeighborhood] = useState(false);
  const [camera, setCamera] = useState({ x: 0, y: 0, zoom: 1 });
  const [positions, setPositions] = useState<Record<string, Point>>({});
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id?: string; start: Point; point: Point; moved: boolean } | null>(null);
  const items = state.items.filter((item) => item.status === "confirmed" && !item.hidden);
  const all: Node[] = [...state.sources.map((source) => ({ id: source.id, title: source.title, kind: source.type, description: source.text })), ...items.map((item) => ({ id: item.id, title: item.title, kind: item.kind, description: item.description })), ...(state.topics || []).map((topic) => ({ ...topic, kind: "topic" }))];
  const ids = new Set(all.map((node) => node.id));
  const edges: Edge[] = state.links.filter((link) => link.status !== "irrelevant" && (suggestions || link.status !== "suggested") && ids.has(link.from) && ids.has(link.to)).map((link) => ({ ...link, suggested: link.status === "suggested" }));
  function derive(from: string, to: string | undefined, label: string) { if (to && ids.has(to)) edges.push({ id: `derived-${from}-${to}-${label}`, from, to, label, derived: true }); }
  for (const item of items) {
    derive(item.id, item.sourceId, "source evidence"); derive(item.id, item.parentId, "belongs to");
    for (const id of item.topicIds || []) derive(item.id, id, "learning topic");
    for (const id of item.goalIds || []) derive(item.id, id, "advances goal");
    for (const id of item.directionIds || []) derive(item.id, id, "related Direction");
  }
  const included = all.filter((node) => (type === "all" || node.kind === type) && (!neighborhood || !selected || node.id === selected || edges.some((edge) => edge.from === selected && edge.to === node.id || edge.to === selected && edge.from === node.id)));
  const points = new Map(all.map((node, index) => [node.id, positions[node.id] || { x: 500 + Math.cos(index * 2.39996) * (80 + Math.sqrt(index) * 28), y: 310 + Math.sin(index * 2.39996) * (65 + Math.sqrt(index) * 23) }]));
  const visible = new Set(included.map((node) => node.id));
  const selectedNode = all.find((node) => node.id === selected);
  const selectedItem = items.find((item) => item.id === selected);
  function coordinate(event: PointerEvent<SVGElement>): Point {
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse()); return { x: point.x, y: point.y };
  }
  function begin(event: PointerEvent<SVGElement>, id?: string) {
    if (event.button !== 0) return;
    event.preventDefault(); event.stopPropagation();
    svg.current?.setPointerCapture(event.pointerId);
    drag.current = { id, start: coordinate(event), point: id ? points.get(id)! : { x: camera.x, y: camera.y }, moved: false };
  }
  function move(event: PointerEvent<SVGSVGElement>) {
    if (!drag.current) return;
    const current = coordinate(event), currentDrag = drag.current;
    const dx = current.x - currentDrag.start.x, dy = current.y - currentDrag.start.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) currentDrag.moved = true;
    if (currentDrag.id) setPositions((previous) => ({ ...previous, [currentDrag.id!]: { x: currentDrag.point.x + dx / camera.zoom, y: currentDrag.point.y + dy / camera.zoom } }));
    else setCamera((previous) => ({ ...previous, x: currentDrag.point.x + dx, y: currentDrag.point.y + dy }));
  }
  function finish() { if (drag.current?.id && !drag.current.moved) focus(drag.current.id); drag.current = null; }
  function zoom(value: number) {
    const next = Math.min(2.5, Math.max(.4, value));
    setCamera((previous) => ({ zoom: next, x: 500 - (500 - previous.x) * next / previous.zoom, y: 310 - (310 - previous.y) * next / previous.zoom }));
  }
  function relationship(link: Connection) {
    return <article className="oa-record" key={link.id}><span className="oa-badge">{link.status} · {link.origin === "ai" ? "AI proposal origin" : "Owner-created link"}</span><h3>{link.label}</h3><p>{all.find((node) => node.id === link.from)?.title} → {all.find((node) => node.id === link.to)?.title}</p><p>{link.reason}</p>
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
    <div className="oa-graph-tools"><label>Type<select value={type} onChange={(event) => setType(event.target.value)}><option value="all">All types</option>{[...new Set(all.map((node) => node.kind))].sort().map((kind) => <option key={kind}>{kind}</option>)}</select></label><label className="oa-check"><input type="checkbox" checked={suggestions} onChange={(event) => setSuggestions(event.target.checked)} />Show suggestions</label><label className="oa-check"><input type="checkbox" checked={neighborhood} onChange={(event) => setNeighborhood(event.target.checked)} />Focus neighborhood</label><button aria-label="Zoom in" onClick={() => zoom(camera.zoom + .2)}>＋</button><button aria-label="Zoom out" onClick={() => zoom(camera.zoom - .2)}>−</button><button onClick={() => { setCamera({ x: 0, y: 0, zoom: 1 }); setPositions({}); }}>Reset arrangement</button><button onClick={() => focus("")}>Clear selection</button></div>
    <p className="oa-muted">{included.length} visible of {all.length} nodes · Solid links are confirmed; dashed links are suggestions; thin gray links show source and membership. Drag the canvas to pan or a node to arrange it.</p>
    <div className="oa-graph-canvas"><svg ref={svg} viewBox="0 0 1000 620" role="group" aria-label="Connected workspace graph" onPointerDown={(event) => begin(event)} onPointerMove={move} onPointerUp={finish} onPointerCancel={() => { drag.current = null; }}>
      <g transform={`translate(${camera.x} ${camera.y}) scale(${camera.zoom})`}>
        {edges.filter((edge) => visible.has(edge.from) && visible.has(edge.to)).map((edge) => { const from = points.get(edge.from)!, to = points.get(edge.to)!; return <line className={edge.derived ? "derived" : edge.suggested ? "suggested" : "confirmed"} key={edge.id} x1={from.x} y1={from.y} x2={to.x} y2={to.y}><title>{edge.label}</title></line>; })}
        {included.map((node) => { const point = points.get(node.id)!; return <g key={node.id} role="button" tabIndex={0} aria-label={`${node.kind}: ${node.title}`} className={selected === node.id ? "selected" : ""} onPointerDown={(event) => begin(event, node.id)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); focus(node.id); } }}>
          <title>{node.kind}: {node.title}</title><circle cx={point.x} cy={point.y} r={selected === node.id ? 10 : 7} /><text x={point.x} y={point.y + 24} textAnchor="middle">{node.title.length > 28 ? node.title.slice(0, 28) + "…" : node.title}</text>
        </g>; })}
      </g>
    </svg></div>
    {!all.length && <p>Your saved sources and confirmed thoughts will appear here. No sample nodes have been added.</p>}
    {selectedNode && <section className="oa-record"><p className="oa-eyebrow">{selectedNode.kind}</p><h2>{selectedNode.title}</h2><p>{selectedNode.description}</p>{selectedItem?.quote && <blockquote>{selectedItem.quote}</blockquote>}<div className="oa-actions"><button onClick={() => open(selectedNode.id)}>Open in its workspace view</button>{selectedItem?.sourceId && <button onClick={() => evidence(selectedItem.sourceId!, selectedItem.sourceVersion)}>Inspect original evidence</button>}</div>
      {edges.filter((edge) => edge.derived && (edge.from === selected || edge.to === selected)).map((edge) => { const other = all.find((node) => node.id === (edge.from === selected ? edge.to : edge.from)); return other ? <p key={edge.id}><button className="oa-text" onClick={() => focus(other.id)}>{edge.label} · {other.title}</button></p> : null; })}
      {state.links.filter((link) => link.status !== "irrelevant" && (link.from === selected || link.to === selected)).map(relationship)}
    </section>}
    <details><summary>Draw a labeled connection</summary><form onSubmit={async (event) => { event.preventDefault(); const form = new FormData(event.currentTarget); await act(() => call("links", "POST", { from: form.get("from"), to: form.get("to"), label: form.get("label") }), "Manual connection saved."); }}><div className="oa-two-col"><label>From<select name="from" defaultValue={selected || all[0]?.id}>{all.map((node) => <option value={node.id} key={node.id}>{node.kind}: {node.title}</option>)}</select></label><label>To<select name="to" defaultValue={all.find((node) => node.id !== selected)?.id}>{all.map((node) => <option value={node.id} key={node.id}>{node.kind}: {node.title}</option>)}</select></label></div><label>How these connect<input name="label" required maxLength={2000} /></label>{error && <p role="alert" className="oa-error">{error}</p>}<button disabled={busy || all.length < 2}>Keep manual connection</button></form></details>
    <details><summary>Pending connections · {state.links.filter((link) => link.status === "suggested").length}</summary>{state.links.filter((link) => link.status === "suggested").map(relationship)}</details>
    <details><summary>Connections marked irrelevant · {state.links.filter((link) => link.status === "irrelevant").length}</summary>{state.links.filter((link) => link.status === "irrelevant").map(relationship)}</details>
  </>;
}
