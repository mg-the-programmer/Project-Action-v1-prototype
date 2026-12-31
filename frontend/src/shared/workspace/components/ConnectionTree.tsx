"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { useWorkspaceContext } from "../WorkspaceContext";
import { indexConnections } from "../connection-tree";
import styles from "./connection-tree.module.css";

type Index = ReturnType<typeof indexConnections>;
type Choose = (id: string) => void;
type Scope = "workspace" | "home" | "library";
export type TreeArrangement = "goal" | "topic" | "record";

const sourceKinds = ["journal", "note"];
const workKinds = ["project", "idea", "task"];
const kindLabels: Record<string, string> = { cue: "Recall cue", goal: "Direction", topic: "Learning topic" };

export function useOpenConnection(): Choose {
  const { captureThread, confirmed, go, setModal, sourceById, state } = useWorkspaceContext();

  return (id) => {
    const item = confirmed.find((entry) => entry.id === id);
    if (sourceById(id)) go("Library", id, captureThread);
    else if (state?.topics?.some((entry) => entry.id === id)) go("Learnings", id);
    else if (item?.kind === "project" || item?.kind === "idea") go("Work", id);
    else if (item?.kind === "belief") go("Persona", id);
    else if (item?.kind === "goal") go("Direction", id);
    else if (item) setModal(item);
  };
}

export function ConnectionTreePanel({ scope, rootId }: { scope: "home" | "library"; rootId?: string }) {
  const { go, state } = useWorkspaceContext();
  const open = useOpenConnection();
  const index = useMemo(() => indexConnections(state!), [state]);

  return (
    <details className={styles.panel} key={rootId} open={scope === "home" || !!rootId}>
      <summary>Connection tree</summary>
      <ConnectionTree index={index} scope={scope} rootId={rootId} onChoose={open} />
      <button className="oa-text" onClick={() => go("Graph", rootId)}>Manage connections ↗</button>
    </details>
  );
}

export function ConnectionTree({ index, scope = "workspace", rootId, kind = "all", arrangement = "record", onChoose, onOpenRoot }: {
  index: Index;
  scope?: Scope;
  rootId?: string;
  kind?: string;
  arrangement?: TreeArrangement;
  onChoose: Choose;
  onOpenRoot?: Choose;
}) {
  const records = index.records.filter((record) => kind === "all" || kind === record.kind);
  const sources = records.filter((record) => sourceKinds.includes(record.kind)).reverse();
  const work = records.filter((record) => workKinds.includes(record.kind));
  const knowledge = records.filter((record) => !sourceKinds.includes(record.kind) && !workKinds.includes(record.kind));
  const groups = (scope === "library" ? [
    { title: "Journals", records: sources.filter((record) => record.kind === "journal") },
    { title: "Notes", records: sources.filter((record) => record.kind === "note") },
  ] : [
    { title: "Journals & notes", records: sources },
    { title: "Projects, ideas & tasks", records: work },
    { title: "Saved knowledge", records: knowledge },
  ]).filter((group) => group.records.length);

  const startingRecords = arrangement === "goal" ? index.goals : records.filter((record) => record.kind === "topic");

  return (
    <div className={styles.canvas} role="group" aria-label="Connection tree">
      {rootId && index.byId.has(rootId) ? (
        <RecordBranch key={rootId} index={index} id={rootId} path={[]} choose={onChoose} chooseRoot={onOpenRoot} showReason={arrangement !== "record"} root />
      ) : arrangement !== "record" ? (
        startingRecords.length ? (
          <Branch key={arrangement} title={arrangement === "goal" ? "Goals" : "Learning topics"} root fan={startingRecords.length <= 3}>
            {startingRecords.map(({ id }) => (
              <li key={id}><RecordBranch index={index} id={id} path={[]} choose={onChoose} showReason showEmpty /></li>
            ))}
          </Branch>
        ) : <p>{arrangement === "goal" ? "Add a goal in Direction to start a goal branch." : "Add a learning topic in Learnings to start a topic branch."}</p>
      ) : groups.length ? (
        <Branch title={scope === "home" ? "Home" : scope === "library" ? "Journals & notes" : "Project Action"} root fan>
          {groups.map((group) => (
            <li key={group.title}>
              <Branch title={group.title} caption={String(group.records.length)}>
                {group.records.map((record) => (
                  <li key={record.id}><RecordBranch index={index} id={record.id} path={[]} choose={onChoose} /></li>
                ))}
              </Branch>
            </li>
          ))}
        </Branch>
      ) : <p>{scope === "library" ? "Save a journal or note to start connecting it." : "Your saved sources and confirmed thoughts will appear here."}</p>}
    </div>
  );
}

function RecordBranch({ index, id, path, choose, chooseRoot, root = false, showEmpty = false, showReason = false }: {
  index: Index;
  id: string;
  path: string[];
  choose: Choose;
  chooseRoot?: Choose;
  root?: boolean;
  showEmpty?: boolean;
  showReason?: boolean;
}) {
  const record = index.byId.get(id)!;
  const nextPath = [...path, id];
  const connections = [...(index.neighbors.get(id) ?? [])].filter(([other]) => !nextPath.includes(other));
  const caption = kindLabels[record.kind] || record.kind;

  return (
    <Branch title={record.title} caption={caption} root={root} fan={connections.length <= 3} choose={root ? chooseRoot && (() => chooseRoot(id)) : () => choose(id)}>
      {connections.length ? connections.map(([other, { labels, reason }]) => (
        <li key={other}>
          <span className={styles.edge}>{[...labels].join(" · ")}</span>
          {showReason && reason && (
            <details className={styles.reason}>
              <summary>Why they connect</summary>
              <p>{reason}</p>
            </details>
          )}
          <RecordBranch index={index} id={other} path={nextPath} choose={choose} showReason={showReason} />
        </li>
      )) : root || showEmpty ? <li><p>No connections yet.</p></li> : undefined}
    </Branch>
  );
}

function Branch({ title, caption, children, root, fan, choose }: {
  title: string;
  caption?: string;
  children?: ReactNode;
  root?: boolean;
  fan?: boolean;
  choose?: () => void;
}) {
  const id = useId();
  const [visibility, setVisibility] = useState(root ? "open" : "unopened");
  const expanded = visibility === "open";

  return (
    <div className={root ? styles.root : styles.branch}>
      <div className={children ? styles.node : styles.leaf}>
        {children ? (
          <button type="button" className={styles.toggle} aria-label={`${expanded ? "Collapse" : "Expand"} ${title}`}
            aria-expanded={expanded} aria-controls={id} onClick={() => setVisibility(expanded ? "closed" : "open")}>
            <span>{title}{caption && <small>{caption}</small>}</span>
            <span aria-hidden="true">{expanded ? "−" : "+"}</span>
          </button>
        ) : <button type="button" className={styles.toggle} onClick={choose}><span>{title}{caption && <small>{caption}</small>}</span></button>}
        {children && choose && (
          <button type="button" className={styles.open} aria-label={`Open ${title}`} onClick={choose}>↗</button>
        )}
      </div>
      {children && (
        <ul id={id} className={root && fan ? styles.fan : styles.children} hidden={!expanded}>
          {visibility !== "unopened" && children}
        </ul>
      )}
    </div>
  );
}
