"use client";

// Throwaway: selected layout A, refined for readable thought cards and evidence.
// The original A/B/C exploration is preserved on codex/journal-page-prototype.
import { useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { JournalNotes } from "@/shared/components/JournalNotes";
import { CaptureOrigin } from "@/shared/components/CaptureOrigin";
import { SourceEvidence } from "@/shared/components/SourceEvidence";
import { ConnectionTreePanel } from "@/shared/workspace/components/ConnectionTree";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";
import { date, labels, statusLabel } from "@/shared/workspace/presentation";
import type { Item } from "@/shared/types/organizer";
import { JournalsView } from "./JournalsView";
import { ReferenceAudio } from "./ReferenceAudio";
import "./journal-prototype.css";

const categories = ["idea", "project", "learning", "belief", "goal", "example", "task", "cue", "question", "achievement", "happy", "context"];
type Group = { key: string; label: string; count: number; content: ReactNode };
type LayoutProps = { reader: ReactNode; notes: ReactNode; groups: Group[]; referenceCount: number };

export function JournalPrototypeEntry() {
  const search = useSearchParams();
  return process.env.NODE_ENV !== "production" && search.get("prototype") === "journal" ? <JournalPrototype /> : <JournalsView />;
}

function Panel({ title, count, children, className = "" }: { title: string; count?: number; children: ReactNode; className?: string }) {
  return <section className={`jp-panel ${className}`}><div className="jp-panel-heading"><h2>{title}</h2>{count !== undefined && <span className="jp-count">{count}</span>}</div>{children}</section>;
}

function Thought({ item }: { item: Item }) {
  return <details className="jp-row"><summary><span className="jp-row-title">{item.title}</span><span className={`jp-status jp-status-${item.status}`}>{item.status === "confirmed" ? "Kept" : "Suggested"}</span><span className="jp-chevron" aria-hidden="true">⌄</span></summary>
    <div className="jp-row-body">{item.description && <p className="jp-description">{item.description}</p>}<CaptureOrigin provenance={item.provenance} />{item.quote && <JournalPassage quote={item.quote} label="Original journal passage" />}<div className="jp-item-meta">{item.topic && <span><small>Topic</small>{item.topic}</span>}<span><small>Focus</small>{item.lane}</span></div></div>
  </details>;
}

function JournalPassage({ quote, label }: { quote: string; label: string }) {
  return <details className="jp-passage"><summary><span aria-hidden="true">❝</span><span>{label}</span><span className="jp-chevron" aria-hidden="true">⌄</span></summary><blockquote>{quote}</blockquote></details>;
}

export function VariantA({ reader, notes, groups, referenceCount }: LayoutProps) {
  return <div className="jp-containers"><div className="jp-reading-column">{reader}{notes}</div><aside className="jp-organized-column" aria-label="Organized from this journal">
    <div className="jp-section-intro"><span className="jp-kicker">CONNECTED & COLLECTED</span><h2>What came from this journal</h2><p>Open a section, then a thought. The original words are always one click away.</p></div>
    {groups.map((group) => <details className={`jp-group jp-group-${group.key}`} key={group.key} open={group.key === "references"}><summary><span className={`jp-symbol jp-symbol-${group.key}`} aria-hidden="true">{group.key === "references" ? "↗" : group.key === "idea" ? "✦" : group.key === "learning" ? "◇" : "○"}</span><span>{group.label}</span><span className="jp-count">{group.count}</span><span className="jp-chevron" aria-hidden="true">⌄</span></summary><div className="jp-group-body">{group.content}</div></details>)}
    <p className="jp-footnote">{referenceCount} connections · Suggestions still await your review.</p>
  </aside></div>;
}

function JournalPrototype() {
  const { state, selected, readerVersion } = useWorkspaceContext();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const variant = "A";
  const source = selected ? state!.sources.find((entry) => entry.id === selected) : state!.sources.filter((entry) => entry.type === "journal").at(-1) || state!.sources.at(-1);
  const [notice, setNotice] = useState("");
  const [irrelevant, setIrrelevant] = useState<string[]>([]);
  function navigate(sourceId?: string, version?: number) {
    const query = new URLSearchParams(params.toString());
    if (sourceId) query.set("id", sourceId);
    if (version) query.set("version", String(version)); else query.delete("version");
    setNotice("");
    router.replace(`${pathname}?${query}`, { scroll: false });
  }
  if (!source) return <><p className="jp-empty">Choose a saved journal to explore the prototype.</p><JournalsView /></>;
  const items = state!.items.filter((item) => item.sourceId === source.id && item.status !== "dismissed" && !item.hidden);
  const sourceItemIds = new Set(state!.items.filter((item) => item.sourceId === source.id).map((item) => item.id));
  const connected = state!.links.filter((link) => link.status !== "irrelevant" && !irrelevant.includes(link.id) && [link.from, link.to].some((endpoint) => endpoint === source.id || sourceItemIds.has(endpoint)));
  const references = connected.map((link) => {
    const fromHere = link.from === source.id || sourceItemIds.has(link.from);
    const otherId = fromHere ? link.to : link.from;
    const otherSource = state!.sources.find((entry) => entry.id === otherId);
    const otherItem = state!.items.find((entry) => entry.id === otherId);
    const referenceSource = otherSource || state!.sources.find((entry) => entry.id === otherItem?.sourceId);
    const version = (fromHere ? link.toVersion : link.fromVersion) ?? otherItem?.sourceVersion;
    return { link, otherSource, otherItem, referenceSource, version, quote: fromHere ? link.toQuote : link.fromQuote, title: otherSource?.title || otherItem?.title || link.label, category: otherSource ? "Journals & notes" : labels[otherItem?.kind || ""] || "Other connections" };
  });
  const referenceCategories = [...new Set(references.map((reference) => reference.category))];
  const referenceContent = referenceCategories.length ? referenceCategories.map((category) => <div className="jp-reference-category" key={category}>
    <h3>{category}<span>{references.filter((reference) => reference.category === category).length}</span></h3>
    {references.filter((reference) => reference.category === category).map(({ link, title, quote, otherSource, otherItem, referenceSource, version }) => <details className="jp-row" key={link.id}>
      <summary><span className="jp-row-title">{title}</span><span className={`jp-status jp-status-${link.status}`}>{link.status === "confirmed" ? "Kept" : "Suggested"}</span><span className="jp-chevron" aria-hidden="true">⌄</span></summary>
      <div className="jp-row-body"><div className="jp-connection-label">{link.label}</div>{link.reason && <p className="jp-description">{link.reason}</p>}
        <ReferenceAudio source={referenceSource} quote={quote} version={version} />
        {quote && <JournalPassage quote={quote} label="Connected source passage" />}
        {otherItem?.quote && otherItem.quote !== quote && <JournalPassage quote={otherItem.quote} label="Supporting source passage" />}
        {!!link.comments.length && <div className="jp-comments"><small>Your comments</small>{link.comments.map((comment, index) => <p key={index}>{comment.text}</p>)}</div>}
        <div className="jp-row-actions">{otherSource && <button onClick={() => navigate(otherSource.id)}>Open journal ↗</button>}<button className="oa-text" onClick={() => { setIrrelevant([...irrelevant, link.id]); setNotice("Reference hidden for this preview. Reload to restore it."); }}>Mark irrelevant</button></div>
      </div>
    </details>)}
  </div>) : <p className="jp-empty">No connections kept or suggested yet.</p>;
  const groups: Group[] = [{ key: "references", label: "References", count: references.length, content: referenceContent }, ...categories.filter((kind) => ["idea", "learning", "belief"].includes(kind) || items.some((item) => item.kind === kind)).map((kind) => {
    const members = items.filter((item) => item.kind === kind);
    return { key: kind, label: labels[kind] || "Needs context", count: members.length, content: members.length ? members.map((item) => <Thought key={item.id} item={item} />) : <p className="jp-empty">No {kind === "belief" ? "persona statements" : (labels[kind] || kind).toLowerCase()} from this journal yet.</p> };
  })];
  const notes = source.additionalNotes || [];
  const notesPanel = <JournalNotes key={source.id} source={source} />;
  const reader = <Panel title="Original journal" className="jp-reader"><span className="jp-reader-caption">YOUR WORDS, PRESERVED</span><SourceEvidence key={source.id} source={source} version={readerVersion} chooseVersion={(version) => navigate(source.id, version)} />{source.error && <p className="oa-warning">{source.error}</p>}</Panel>;
  const layoutProps = { reader, notes: notesPanel, groups, referenceCount: references.length };
  return <div className={`jp-prototype jp-variant-${variant}`}>
    <div className="jp-breadcrumb"><a href="/journals">← Journals & notes</a><span>/</span><span>Journal reader</span><span className="jp-preview-badge">Design preview</span></div>
    <header className="jp-header"><div><span className="jp-kicker">{source.type === "journal" ? "VOICE JOURNAL" : "NOTE"} · {date(source.recordedAt || source.createdAt)}</span><h1>{source.title}</h1><p>Your reflection, its connections, and a little room for what comes next.</p></div><label className="jp-journal-picker">Choose a journal<select value={source.id} onChange={(event) => navigate(event.target.value)}>{state!.sources.map((entry) => <option key={entry.id} value={entry.id}>{entry.title}</option>)}</select></label></header>
    <div className="jp-summary"><span><i aria-hidden="true" />{statusLabel(source.status)}</span><span>{references.length} references</span><span>{items.length} collected thoughts</span><span>{notes.length} additional notes</span></div>
    {notice && <p className="jp-notice" role="status">{notice}</p>}
    <ConnectionTreePanel scope="library" rootId={source.id} />
    <VariantA key={source.id} {...layoutProps} />
    <details className="jp-state"><summary>Preview state · {variant} / {source.title} · {notes.length} notes</summary><pre>{JSON.stringify({ variant, sourceId: source.id, version: readerVersion || source.sourceVersion || 1, groups: groups.map(({ key, count }) => ({ key, count })), references: references.map(({ link }) => ({ id: link.id, status: link.status })), thoughts: items.map(({ id, kind, status }) => ({ id, kind, status })), notes, hiddenReferences: irrelevant, storage: "Additional notes are saved in Action. Reference hiding remains preview-only." }, null, 2)}</pre></details>
  </div>;
}
