"use client";

import { PassageAudio } from "@/shared/components/PassageAudio";
// Zettelkasten review experiment: actual stored links, grouped by destination journal.
// Decisions stay in memory; this does not generate new AI links or save approvals.
import { useMemo, useState } from "react";
import { evidenceExists, passageStart, type Source, type Workspace } from "@/shared/types/organizer";
import { formatTime, SketchIcon } from "./investigation-prototype.shared";
import "./journal-connections.prototype.css";

type Decision = { status: "approved" | "aside"; reason?: string };

export function JournalConnections({ source, workspace, openOriginal }: { source: Source; workspace: Workspace; openOriginal: (query?: string) => void }) {
  const [active, setActive] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [previous, setPrevious] = useState<Record<string, Decision> | null>(null);
  const [visible, setVisible] = useState(4);
  const candidates = useMemo(() => workspace.links.flatMap((link) => {
    if (link.status === "irrelevant") return [];
    const resolve = (id: string) => {
      const item = workspace.items.find((entry) => entry.id === id);
      const journal = workspace.sources.find((entry) => entry.id === (item?.sourceId || id));
      return { item, journal };
    };
    const from = resolve(link.from), to = resolve(link.to);
    if (from.journal?.id !== source.id && to.journal?.id !== source.id) return [];
    const outgoing = from.journal?.id === source.id;
    const here = outgoing ? from : to, other = outgoing ? to : from;
    if (!other.journal || here.item?.hidden || other.item?.hidden || here.item?.status === "dismissed" || other.item?.status === "dismissed") return [];
    const quote = outgoing ? link.fromQuote : link.toQuote;
    const otherQuote = outgoing ? link.toQuote : link.fromQuote;
    const version = outgoing ? link.fromVersion : link.toVersion;
    const otherVersion = outgoing ? link.toVersion : link.fromVersion;
    const verified = (!version || version === (source.sourceVersion || 1)) && (!otherVersion || otherVersion === (other.journal.sourceVersion || 1)) && evidenceExists(source.text, quote) && evidenceExists(other.journal.text, otherQuote);
    return [{ link, other: other.journal, title: other.item?.title || other.journal.title, quote, otherQuote, verified }];
  }), [workspace, source]);
  const groups = [...new Set(candidates.map((entry) => entry.other.id))].map((id) => ({ id, source: candidates.find((entry) => entry.other.id === id)!.other, entries: candidates.filter((entry) => entry.other.id === id) }));
  const group = groups.find((entry) => entry.id === active);
  const eligible = group?.entries.filter((entry) => entry.verified && entry.link.status === "suggested" && !decisions[entry.link.id]) || [];
  const selectedHere = eligible.filter((entry) => selected.includes(entry.link.id));
  const approved = Object.values(decisions).filter((entry) => entry.status === "approved").length;
  function decide(ids: string[], decision: Decision) {
    setPrevious(decisions);
    setDecisions((current) => ({ ...current, ...Object.fromEntries(ids.map((id) => [id, decision])) }));
    setSelected((current) => current.filter((id) => !ids.includes(id)));
    setNotice(decision.status === "approved" ? `${ids.length} ${ids.length === 1 ? "connection" : "connections"} approved in this preview.` : "Connection set aside in this preview.");
  }
  return <section className="ji-zk" aria-labelledby="ji-zk-heading">
    <header className="ji-zk-heading"><span className="ji-handwritten">your thoughts can find each other</span><h1 id="ji-zk-heading">A journal today.<br/>A web of ideas over time.</h1><p>Review the connections Action found. Keep the ones that help you think.</p></header>
    <div className="ji-zk-summary"><span>{candidates.length} existing connections · {groups.length} journal groups</span><span>{approved} approved in preview</span></div>
    <p className="ji-small">Zettelkasten preview · Existing suggestions from Action. New AI discovery and saved approvals aren’t connected here yet.</p>
    <div className="ji-zk-map"><div className="ji-zk-origin"><SketchIcon name="book" size={23}/><span className="ji-eyebrow">THIS JOURNAL</span><strong>{source.title}</strong></div><span className="ji-zk-branch" aria-hidden="true">↳</span><div className="ji-zk-groups">{groups.map((entry) => <button className="ji-zk-group" type="button" aria-pressed={active === entry.id} key={entry.id} onClick={() => { setActive(entry.id); setVisible(4); setNotice(""); }}><span className="ji-eyebrow">{entry.entries.length} {entry.entries.length === 1 ? "CONNECTION" : "CONNECTIONS"}</span><strong>{entry.source.title}</strong><span>{entry.entries.filter((candidate) => candidate.link.status === "confirmed" || decisions[candidate.link.id]?.status === "approved").length} kept · Review this group ↗</span></button>)}</div></div>
    {!groups.length && <p>No existing connections for this journal yet. Your original is still available; this preview won’t invent related memories.</p>}
    {group ? <div className="ji-zk-review">
      <div className="ji-zk-review-heading"><div><span className="ji-eyebrow">ONE GROUP AT A TIME</span><h2>What belongs with {group.source.title}?</h2><p>Each line is a separate connection. Choose the ones you want to keep.</p></div><button className="ji-link" type="button" onClick={() => setActive("")}>Close group</button></div>
      <div className="ji-zk-selection"><button className="ji-link" type="button" disabled={!eligible.length} onClick={() => setSelected((current) => selectedHere.length === eligible.length ? current.filter((id) => !eligible.some((entry) => entry.link.id === id)) : [...new Set([...current, ...eligible.map((entry) => entry.link.id)])])}>{eligible.length > 0 && selectedHere.length === eligible.length ? "Clear selection" : `Select all ${eligible.length} reviewable`}</button><span>{selectedHere.length} selected in this group</span></div>
      <div className="ji-zk-entries">{group.entries.slice(0, visible).map((entry) => {
        const decision = decisions[entry.link.id];
        const actionable = eligible.some((candidate) => candidate.link.id === entry.link.id);
        const start = passageStart(entry.other, entry.otherQuote);
        return <article className="ji-zk-entry" key={entry.link.id}>
          <label className="ji-zk-entry-title"><input type="checkbox" disabled={!actionable} checked={selected.includes(entry.link.id)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, entry.link.id] : current.filter((id) => id !== entry.link.id))}/><span><small>{decision ? decision.status === "approved" ? "Approved in preview" : "Set aside in preview" : entry.link.status === "confirmed" ? "Already kept in Action" : "Suggested connection"}</small><strong>{entry.link.label}</strong></span></label>
          <p className="ji-zk-reason">{entry.link.reason || "No explanation was supplied for this connection."}</p>
          <p className="ji-small">Connects to: {entry.title}</p>
          {!entry.verified ? <p className="ji-small">The passages couldn’t be verified against the current originals. This connection needs a fresh review before approval.</p> : <details className="ji-zk-evidence"><summary>Why this link? Compare original passages</summary><div className="ji-zk-passages"><div><span className="ji-eyebrow">{source.title}</span><blockquote>{entry.quote}</blockquote><button className="ji-link" type="button" onClick={() => openOriginal(entry.quote)}>See in this journal ↗</button></div><div><span className="ji-eyebrow">{entry.other.title}</span><blockquote>{entry.otherQuote}</blockquote>{entry.other.audioFile && start !== undefined && <><span className="ji-small">Original voice · {formatTime(start)}</span><PassageAudio aria-label={`Connected recording: ${entry.link.label}`} source={entry.other} start={start}/></>}<a className="ji-link" href={`/new-journal?prototype=investigation&variant=A&journal=${entry.other.id}`} target="_blank" rel="noreferrer">Open connected journal ↗</a></div></div></details>}
          {actionable && <details className="ji-zk-aside"><summary>This connection feels off</summary><label>What makes it a different context?<textarea rows={2} value={reasons[entry.link.id] || ""} onChange={(event) => setReasons((current) => ({ ...current, [entry.link.id]: event.target.value }))} placeholder="Optional: what the suggestion missed…"/></label><button type="button" className="ji-link" onClick={() => decide([entry.link.id], { status: "aside", reason: reasons[entry.link.id]?.trim() })}>Set this connection aside</button></details>}
          {decision?.reason && <p className="ji-small">Your reason: {decision.reason}</p>}
        </article>;
      })}</div>
      {group.entries.length > visible && <button className="ji-link" type="button" onClick={() => setVisible(visible + 4)}>Show more connections ({group.entries.length - visible} remaining)</button>}
      <div className="ji-zk-approval"><div><strong>{selectedHere.length} selected connections</strong><p>Unchecked suggestions stay undecided. Thoughts and journals stay separate.</p></div><button type="button" className="ji-button ji-button-primary" disabled={!selectedHere.length} onClick={() => decide(selectedHere.map((entry) => entry.link.id), { status: "approved" })}>Approve {selectedHere.length} together <SketchIcon name="check" size={18}/></button></div>
    </div> : !!groups.length && <p className="ji-zk-prompt ji-handwritten">Choose a journal group to follow its threads ↑</p>}
    <div className="ji-zk-status" role="status">{notice}{previous && <button type="button" className="ji-link" onClick={() => { setDecisions(previous); setPrevious(null); setNotice("Last preview decision undone."); }}>Undo last decision</button>}</div>
    <details className="ji-zk-state"><summary>Preview connection decisions</summary><pre>{JSON.stringify({ group: active || null, selected, decisions }, null, 2)}</pre></details>
  </section>;
}
