"use client";

import { PassageAudio } from "@/shared/components/PassageAudio";
import { useState, type ReactNode } from "react";
import { SketchIcon, formatTime, type JournalInvestigationModel } from "./investigation-prototype.shared";
import "./journal-trail.prototype.css";

/** A chapter index and one source passage keep long journals approachable. */
export function JournalTrailPrototype({ model, panel }: { model: JournalInvestigationModel; panel: ReactNode }) {
  const choosing = model.stage === "choose";
  const [previewId, setPreviewId] = useState(model.selected);
  const initialGroup = model.groups.find((group) => group.thoughts.some((thought) => thought.id === model.selected));
  const [openGroup, setOpenGroup] = useState<string | null>(initialGroup?.id ?? model.groups[0]?.id ?? null);
  const preview = choosing ? model.thoughts.find((thought) => thought.id === previewId) ?? model.thought : model.thought;
  const previewIndex = model.thoughts.findIndex((thought) => thought.id === preview.id);
  const journalDate = new Date(model.source.recordedAt || model.source.createdAt);
  const dateLabel = Number.isNaN(journalDate.getTime()) ? null : journalDate.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  function showDetail(id: string) {
    setPreviewId(id);
    const group = model.groups.find((entry) => entry.thoughts.some((thought) => thought.id === id));
    if (group) setOpenGroup(group.id);
    if (!choosing) model.selectThought(id);
  }

  return <div className="ji-trail">
    <aside className="ji-trail-index" aria-label="Journal topic and detail index">
      <div className="ji-trail-index-heading"><SketchIcon name="book" size={21}/><span>Inside this journal</span></div>
      <p className="ji-trail-index-note">{model.groups.length} topics. Room for every detail.</p>
      <div className="ji-trail-chapters">
        {model.groups.map((group, index) => {
          const open = openGroup === group.id;
          const completed = group.thoughts.filter((thought) => model.completedIds.includes(thought.id)).length;
          return <section key={group.id} className={`ji-trail-chapter${open ? " is-open" : ""}`}>
            <button type="button" className="ji-trail-chapter-toggle" onClick={() => setOpenGroup(open ? null : group.id)} aria-expanded={open} aria-controls={`ji-trail-chapter-${index}`}><span>{String(index + 1).padStart(2, "0")}</span><strong>{group.title}</strong><span className="ji-trail-chapter-count">{group.thoughts.length}</span><span aria-hidden="true">{open ? "−" : "+"}</span></button>
            {open && <div className="ji-trail-chapter-details" id={`ji-trail-chapter-${index}`}>
              {group.thoughts.map((thought) => <button type="button" key={thought.id} className={`ji-trail-detail${preview.id === thought.id ? " is-selected" : ""}`} aria-pressed={preview.id === thought.id} onClick={() => showDetail(thought.id)}><span className={`ji-trail-detail-mark ji-tint-${thought.color}`} aria-hidden="true">{model.completedIds.includes(thought.id) ? "✓" : ""}</span><span><strong>{thought.title}</strong><small>{thought.kind}{model.completedIds.includes(thought.id) ? " · explored" : ""}</small></span></button>)}
            </div>}
            {completed > 0 && <span className="ji-trail-chapter-progress">{completed} explored</span>}
          </section>;
        })}
      </div>
      <button type="button" className="ji-link ji-trail-read-all" onClick={() => model.openOriginal()}><SketchIcon name="book" size={16}/>Read the complete journal ↗</button>
      <p className="ji-trail-index-footnote">The original stays whole.<br/>You can explore these in any order.</p>
    </aside>

    <section className="ji-trail-page" aria-label="Selected journal passage and reflection">
      <header className="ji-trail-page-heading"><span className="ji-eyebrow">{model.source.type === "journal" ? "YOUR JOURNAL" : "YOUR NOTE"}{dateLabel ? ` · ${model.source.recordedAt ? "Recorded" : "Saved"} ${dateLabel}` : ""}</span><h1>{model.source.title}</h1><span className="ji-trail-preserved"><SketchIcon name="check" size={13}/> Original preserved</span></header>
      <article className={`ji-trail-paper ji-tint-${preview.color}`}>
        <div className="ji-trail-paper-head"><span>{preview.topic} <span aria-hidden="true">/</span> {preview.kind}</span><span>{previewIndex + 1} of {model.thoughts.length}</span></div>
        <h2>{preview.title}</h2>
        {preview.quote ? <blockquote className="ji-trail-excerpt">{preview.quote}</blockquote> : <p className="ji-trail-no-quote">Open the original journal to read this detail in context.</p>}
        <div className="ji-trail-evidence-actions">{typeof preview.start === "number" && <span className="ji-trail-offset">At {formatTime(preview.start)}</span>}<button type="button" className="ji-link" onClick={() => model.openOriginal(preview.quote || preview.title)}>See in original ↗</button><div className="ji-trail-passage-pager"><button type="button" aria-label="Previous detail" disabled={previewIndex <= 0} onClick={() => showDetail(model.thoughts[previewIndex - 1].id)}>←</button><button type="button" aria-label="Next detail" disabled={previewIndex >= model.thoughts.length - 1} onClick={() => showDetail(model.thoughts[previewIndex + 1].id)}>→</button></div></div>
        {model.source.audioFile && typeof preview.start === "number" && <div className="ji-trail-audio"><span>Hear this passage in the original recording</span><PassageAudio key={preview.id} source={model.source} start={preview.start} aria-label="Selected passage in original recording"/></div>}
      </article>
      {choosing ? <div className="ji-trail-invitation"><span className="ji-handwritten">a small place to begin</span><h2>What would you like to unpack?</h2><p>Browse the topics on your page. We’ll work through one detail at a time.</p><button type="button" className="ji-button ji-button-primary" onClick={() => model.selectThought(preview.id)}>Explore this detail <SketchIcon name="arrow" size={18}/></button></div> : <div className="ji-trail-conversation"><div className="ji-trail-conversation-label"><span className="ji-handwritten">a little space to untangle</span><button type="button" className="ji-link" onClick={model.restart}>Back to contents</button></div>{panel}</div>}
    </section>
  </div>;
}
