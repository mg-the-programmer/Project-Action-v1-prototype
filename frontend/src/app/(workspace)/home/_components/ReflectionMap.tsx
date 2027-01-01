"use client";

import { useEffect, useRef, useState } from "react";
import { call, type Source } from "@/shared/lib/organizer-client";
import type { TodoJournal } from "@/shared/types/organizer";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";
import { JournalPassagePlay } from "./JournalPassagePlay";
import { buildSketch, type Branch, type Cue, type Edge, type Interpretation, type MapNode, type NoteMap } from "./reflection-sketch";
import styles from "./reflection-map.module.css";

export function ReflectionMap({ source }: { source: Source }) {
  const { sourceById, setModalVersion, setSourceModal } = useWorkspaceContext();
  const { map, error, retry } = useReflectionMap(source.id);
  const fullMap = useRef<HTMLDialogElement>(null);
  const evidence = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState<MapNode>();
  const [excerpt, setExcerpt] = useState<Cue>();
  const [allNotes, setAllNotes] = useState(false);

  const storageKey = `reflection-anchor:${source.id}:${source.sourceVersion ?? 1}`;
  const [anchor, setAnchor] = useState<string>();
  useEffect(() => {
    try {
      setAnchor(localStorage.getItem(storageKey) ?? undefined);
    } catch { /* Storage may be disabled. */ }
  }, [storageKey]);

  const ai = useInterpretation(source, anchor, !!map);

  function pin(reference?: string) {
    setAnchor(reference);
    setAllNotes(false);
    evidence.current?.close();
    fullMap.current?.scrollTo(0, 0);
    try {
      if (reference) localStorage.setItem(storageKey, reference);
      else localStorage.removeItem(storageKey);
    } catch { /* The selection still works for this visit. */ }
  }

  function openOriginal(passage: Pick<TodoJournal, "sourceId" | "version">) {
    const journal = sourceById(passage.sourceId);
    if (!journal) return;
    evidence.current?.close();
    fullMap.current?.close();
    setSourceModal(journal);
    setModalVersion(passage.version);
  }

  function choose(node: MapNode) {
    setSelected(node);
    evidence.current?.scrollTo(0, 0);
    evidence.current?.showModal();
  }

  function inspect(cue: Cue) {
    const node = map?.nodes.find(n => n.sourceId === cue.passage.sourceId);
    if (node && cue.edge) {
      const { from, to, id } = cue.edge;
      const other = from.sourceId === node.sourceId ? to : from;
      choose({ ...node, parentId: other.sourceId, connectionId: id });
      return;
    }
    setExcerpt(cue);
    evidence.current?.scrollTo(0, 0);
    evidence.current?.showModal();
  }

  const mode = map && !!map.nodes.length && <div className={styles.mode} role="group" aria-label="Reflection view">
      <button type="button" aria-pressed={!allNotes} onClick={() => setAllNotes(false)}>Sketch</button>
      <button type="button" aria-pressed={allNotes} onClick={() => setAllNotes(true)}>
        {map.nodes.length === 1 ? "1 linked note" : `All ${map.nodes.length} notes`}
      </button>
  </div>;
  const content = map && (allNotes && map.nodes.length
      ? <MapDiagram map={map} source={source} choose={choose} openOriginal={openOriginal} />
      : <Sketch map={map} source={source} inspect={inspect} ai={ai} anchor={anchor} clear={() => pin()} />);
  return (
    <section className={styles.reflectionMap} aria-labelledby="reflection-tree-heading">
      <div className={styles.mapHeading}>
        <h3 id="reflection-tree-heading">Reflection tree</h3>
        {mode}
        {map && <button className="oa-text" type="button" onClick={() => {
          setExpanded(true);
          fullMap.current?.showModal();
        }}>Full-screen map <span aria-hidden="true">↗</span></button>}
      </div>
      {!map && !error && <p className="oa-muted" role="status">Finding connected notes…</p>}
      {error && <div role="status">
        <p>{error}</p>
        <button type="button" className="oa-text" onClick={retry}>Retry connections</button>
      </div>}
      {content}

      <dialog className={styles.fullMap} ref={fullMap} aria-labelledby="expanded-map-heading" onClose={() => setExpanded(false)}>
        <div className={styles.dialogHeader}>
          <h2 id="expanded-map-heading">Reflection tree</h2>
          {mode}
          <button type="button" onClick={() => fullMap.current?.close()}>Close map</button>
        </div>
        {expanded && content}
      </dialog>

      <dialog className={styles.evidence} data-excerpt={!!excerpt && !excerpt.why} ref={evidence} aria-labelledby="map-note-heading" onClose={() => { setSelected(undefined); setExcerpt(undefined); }}>
        <div className={styles.dialogHeader}>
          <h2 id="map-note-heading">{selected?.title ?? (excerpt?.why ? "Why this thought?" : "Today’s reflection")}</h2>
          <button type="button" onClick={() => evidence.current?.close()}>Close</button>
        </div>
        {excerpt && <div className={styles.citations}>
          {excerpt.why && <div className={styles.reason}>
            <h3>{excerpt.text}</h3>
            <p>{excerpt.why}</p>
          </div>}
          {[excerpt.passage, ...(excerpt.earlier ?? [])].map((passage, i) => {
            const journal = sourceById(passage.sourceId);
            const reference = excerpt.earlier?.[i - 1]?.anchor;
            return <section key={i} className={styles.quote}>
              <h4>{i === 0 ? "Today’s reflection" : journal?.title ?? "Earlier journal"}</h4>
              <blockquote>“{passage.quote}”</blockquote>
              <div className={styles.evidenceActions}>
                <JournalPassagePlay source={journal} passage={passage} />
                <button type="button" className="oa-text" onClick={() => openOriginal(passage)}>Open journal ↗</button>
                {reference && reference !== anchor && <button type="button" className="oa-text"
                  onClick={() => pin(reference)}>Start my sketch here</button>}
              </div>
            </section>;
          })}
        </div>}
        {selected && map && <ConnectionEvidence key={selected.sourceId} node={selected} pin={pin} map={map} source={source} openOriginal={openOriginal} />}
      </dialog>
    </section>
  );
}

function useReflectionMap(sourceId: string) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ attempt: number; map?: NoteMap; error?: string }>();
  const pending = useRef<{ attempt: number; request: Promise<{ map: NoteMap }> } | null>(null);

  useEffect(() => {
    if (pending.current?.attempt !== attempt) {
      pending.current = { attempt, request: call<{ map: NoteMap }>(`sources/${sourceId}/today-plan?contextOnly=true`, "POST") };
    }
    let active = true;
    void pending.current.request.then(
      ({ map }) => { if (active) setResult({ attempt, map }); },
      (failure: Error) => { if (active) setResult({ attempt, error: failure.message }); },
    );
    return () => { active = false; };
  }, [attempt, sourceId]);

  return {
    ...(result?.attempt === attempt ? result : undefined),
    retry: () => setAttempt((value) => value + 1),
  };
}

function useInterpretation(source: Source, anchor: string | undefined, ready: boolean) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; sketch?: Interpretation; error?: string }>();
  const pending = useRef<{ key: string; request: Promise<Interpretation> } | null>(null);
  const version = source.sourceVersion ?? 1;
  const key = JSON.stringify([source.id, version, anchor, attempt]);
  useEffect(() => {
    if (!ready) return;
    if (pending.current?.key !== key) {
      const refresh = attempt > 0 && pending.current?.key === JSON.stringify([source.id, version, anchor, attempt - 1]);
      pending.current = { key, request: call<Interpretation>(`sources/${source.id}/reflection-sketch`,
        "POST", { version, anchor, refresh }) };
    }
    let active = true;
    void pending.current.request.then(
      sketch => { if (active) setResult({ key, sketch }); },
      (failure: Error) => { if (active) setResult({ key, error: failure.message }); },
    );
    return () => { active = false; };
  }, [ready, key, anchor, attempt, source.id, version]);
  return { ...(result?.key === key ? result : undefined), retry: () => setAttempt(value => value + 1) };
}

function Sketch({ source, map, inspect, ai, anchor, clear }: {
  ai: ReturnType<typeof useInterpretation>;
  source: Source;
  map: NoteMap;
  inspect: (cue: Cue) => void;
  anchor?: string;
  clear: () => void;
}) {
  if (!ai.sketch && !ai.error) return <div className={styles.sheet}>
    <p role="status" className={styles.reading}>Looking for connections between today and earlier journals…</p>
  </div>;
  const { root, branches, end } = ai.sketch ?? buildSketch({
    sourceId: source.id, version: source.sourceVersion ?? 1, quote: source.text,
  }, map, anchor);

  function group(branch: Branch, kind: string) {
    return <div className={styles.inkGroup} data-kind={kind} key={kind}>
      {kind === "end" && <svg className={styles.outline} aria-hidden="true" viewBox="0 0 400 100" preserveAspectRatio="none">
        <path d="M5 5 Q188 0 391 4 Q399 48 394 96 Q183 92 6 97 Q1 47 5 5Z" fill="#ddf1df" />
        <path d="M11 7 Q255 0 396 5 L395 94 Q183 99 5 95 Q2 53 6 4 L35 4" fill="none" />
      </svg>}
      <h4>{branch.label}</h4>
      {branch.cues.map((cue, i) => <button key={i} type="button"
        className={styles.cue} onClick={() => inspect(cue)}>
        <span>{cue.text}</span><sup aria-hidden="true">↗</sup>
      </button>)}
    </div>;
  }

  const fork = branches.length === 2;
  return <div className={styles.sheet}>
    <div className={styles.sketch}>
      {group(root, "root")}
      {(!!branches.length || end) && <Arrows fork={fork} />}
      {!!branches.length && <div className={styles.paths} data-fork={fork}>
        {branches.map(branch => group(branch, branch.kind ?? (branch.cues[0].edge ? "past" : "now")))}
      </div>}
      {end && !!branches.length && <Arrows fork={fork} join />}
      {end && group(end, "end")}
    </div>
    <div className={styles.hint} role="status">
      {ai.error ? <>Local sketch · {ai.error}</> : <>AI interpretation · Select a thought to see why and replay the evidence.</>}
      <button type="button" className="oa-text" onClick={ai.retry}>{ai.error ? "Retry AI" : "Rethink"}</button>
      {anchor && <button type="button" className="oa-text" onClick={clear}>Reset starting point</button>}
    </div>
  </div>;
}

function Arrows({ fork, join }: { fork: boolean; join?: boolean }) {
  return <div className={styles.arrows} aria-hidden="true">
    {fork && <svg viewBox="0 0 800 64" preserveAspectRatio="none">
      {join ? <>
        <path d="M201 3 C206 46 315 21 365 58 m-15 -2 l16 3 -5 -15" />
        <path d="M598 4 C583 48 477 19 435 58 m5 -15 l-6 16 17 -4" />
      </> : <>
        <path d="M373 4 C315 32 226 9 202 59 m-2 -17 1 18 15 -8" />
        <path d="M427 4 C486 29 577 8 599 58 m-16 -7 17 9 -2 -17" />
      </>}
    </svg>}
    <span data-fork={fork}>↓</span>
  </div>;
}

function MapDiagram({ map, source, choose, openOriginal }: {
  map?: NoteMap;
  source: Source;
  choose: (node: MapNode) => void;
  openOriginal: (passage: Pick<TodoJournal, "sourceId" | "version">) => void;
}) {
  const [highlight, setHighlight] = useState<string>();
  if (!map) return null;
  const related = new Set<string>();
  for (const { from, to } of map.connections) {
    if (from.sourceId === highlight) related.add(to.sourceId);
    if (to.sourceId === highlight) related.add(from.sourceId);
  }
  const children = new Map<string, MapNode[]>();
  const edges = new Map(map.connections.map((edge) => [edge.id, edge]));
  const branchEdges = new Set(map.nodes.map((node) => node.connectionId));
  const extra = new Map<string, number>();

  for (const node of map.nodes) {
    const siblings = children.get(node.parentId);
    if (siblings) siblings.push(node);
    else children.set(node.parentId, [node]);
  }
  for (const { id, from, to } of map.connections) {
    if (branchEdges.has(id)) continue;
    for (const sourceId of [from.sourceId, to.sourceId]) extra.set(sourceId, (extra.get(sourceId) ?? 0) + 1);
  }

  function branch(node: MapNode, depth: number) {
    const nested = children.get(node.sourceId) ?? [];
    const edge = edges.get(node.connectionId);
    const otherLinks = extra.get(node.sourceId);
    return (
      <li key={node.sourceId}>
        <button type="button" className={styles.noteNode}
          data-linked={related.has(node.sourceId) || undefined}
          onMouseEnter={() => setHighlight(node.sourceId)} onMouseLeave={() => setHighlight(undefined)}
          onFocus={() => setHighlight(node.sourceId)} onBlur={() => setHighlight(undefined)}
          onClick={() => choose(node)}>
          <strong>{node.title}</strong>
          {(edge?.label || edge?.reason || !!otherLinks) && <span className={styles.nodeRelationship}>
            <span className={styles.edgeSummary}>{edge?.label || edge?.reason}</span>
            {!!otherLinks && <span className={styles.otherLinks}>+{otherLinks} {otherLinks === 1 ? "link" : "links"}</span>}
          </span>}
        </button>
        {!!nested.length && <ul className={styles.descendants} data-deep={depth >= 3 || undefined} aria-label={`Connected to ${node.title}`}>
          {nested.map((child) => branch(child, depth + 1))}
        </ul>}
      </li>
    );
  }

  const roots = children.get(source.id) ?? [];
  return <div className={styles.diagram}>
    <div className={styles.rootNode} data-linked={related.has(source.id) || undefined}>
      <strong>Today’s reflection</strong>
      <p>{source.text}</p>
      <button type="button" className="oa-text" onClick={() => openOriginal({ sourceId: source.id, version: source.sourceVersion ?? 1 })}>
        Read full reflection <span aria-hidden="true">↗</span>
      </button>
    </div>
    {roots.length ? <ul className={styles.branches} data-single={roots.length === 1 || undefined} aria-label="Connected notes">
      {roots.map((node) => branch(node, 1))}
    </ul> : <p className={styles.empty}>No connected notes found.</p>}
  </div>;
}

function ConnectionEvidence({ node, map, source, openOriginal, pin }: {
  pin: (reference: string) => void;
  node: MapNode;
  map: NoteMap;
  source: Source;
  openOriginal: (passage: TodoJournal) => void;
}) {
  const { sourceById } = useWorkspaceContext();
  const titles = new Map(map.nodes.map((entry) => [entry.sourceId, entry.title]));
  titles.set(source.id, "Today’s reflection");
  const [target, setTarget] = useState(node.parentId);
  const [index, setIndex] = useState(0);
  const groups = new Map<string, Edge[]>();
  for (const edge of map.connections) {
    const { from, to } = edge;
    if (from.sourceId !== node.sourceId && to.sourceId !== node.sourceId) continue;
    const id = from.sourceId === node.sourceId ? to.sourceId : from.sourceId;
    const links = groups.get(id) ?? [];
    if (edge.id === node.connectionId) links.unshift(edge);
    else links.push(edge);
    groups.set(id, links);
  }
  const links = groups.get(target);
  const edge = links?.[index];
  if (!links || !edge) return null;

  function quote(passage: TodoJournal, link: Edge) {
    return <section className={styles.quote}>
      <h4>{titles.get(passage.sourceId)}</h4>
      <blockquote>“{passage.quote}”</blockquote>
      <div className={styles.evidenceActions}>
        <JournalPassagePlay source={sourceById(passage.sourceId)} passage={passage} />
        <button type="button" className="oa-text" onClick={() => openOriginal(passage)}>Open note ↗</button>
        {passage.sourceId !== source.id && <button type="button" className="oa-text"
          onClick={() => pin((passage === link.from ? "a" : "b") + link.id)}>Start my sketch here</button>}
      </div>
    </section>;
  }

  function selectNote(id: string) {
    setTarget(id);
    setIndex(0);
  }

  const [left, right] = edge.from.sourceId === node.sourceId ? [edge.from, edge.to] : [edge.to, edge.from];
  return <div className={styles.explorer}>
    <label className={styles.notePicker}>
      Connected to
      <select value={target} onChange={(event) => selectNote(event.target.value)}>
        {[...groups].map(([id, connections]) => (
          <option key={id} value={id}>{titles.get(id)} ({connections.length})</option>
        ))}
      </select>
    </label>
    <nav className={styles.neighbors} aria-label="Connected notes">
      <strong>Connected to</strong>
      {[...groups].map(([id, connections]) => (
        <button key={id} type="button" aria-pressed={target === id} onClick={() => selectNote(id)}>
          {titles.get(id)}
          <small>{connections.length} {connections.length === 1 ? "link" : "links"}</small>
        </button>
      ))}
    </nav>
    <div className={styles.comparison} aria-live="polite">
      {links.length > 1 && <div className={styles.topics} role="group" aria-label="Shared topics">
        {links.map((link, i) => <button key={link.id} type="button"
          aria-pressed={index === i} onClick={() => setIndex(i)}>
          {i + 1} · {link.label || "Connection"}
        </button>)}
      </div>}
      <div className={styles.reason}>
        <h3>{edge.label || "How they connect"}</h3>
        {edge.reason && <p>{edge.reason}</p>}
      </div>
      <div key={edge.id} className={styles.pair}>
        {quote(left, edge)}
        <span aria-hidden="true">↔</span>
        {quote(right, edge)}
      </div>
    </div>
  </div>;
}
