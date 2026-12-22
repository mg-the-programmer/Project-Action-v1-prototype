"use client";

import { useState, type ReactNode } from "react";
import { SketchIcon, type JournalInvestigationModel } from "./investigation-prototype.shared";
import "./thought-map.prototype.css";

/** Topic clusters stay readable when one journal contains many collected details. */
export function ThoughtMapPrototype({ model, panel }: { model: JournalInvestigationModel; panel: ReactNode }) {
  const [expanded, setExpanded] = useState<string | null>(model.groups[0]?.id ?? null);
  const choosing = model.stage === "choose";

  return <div className={`ji-map ${choosing ? "ji-map-choosing" : "ji-map-exploring"}`}>
    <section className="ji-map-garden" aria-label="Topics connected to your journal">
      <div className="ji-map-caption"><span className="ji-eyebrow">A LITTLE MAP OF YOUR MIND</span><h1>{choosing ? "One journal. Many threads." : "Keep the bigger picture."}</h1><p>{choosing ? "Open a topic, then follow one detail." : "The other threads can wait while you explore this one."}</p></div>
      <button type="button" className="ji-map-journal" onClick={() => model.openOriginal()}>
        <span className="ji-map-journal-tape" aria-hidden="true"/><SketchIcon name="book" size={26}/><span><strong>{model.source.title}</strong><small>{model.groups.length} topics · {model.thoughts.length} collected details</small></span><span className="ji-map-original-link">Read original ↗</span>
      </button>
      <div className="ji-map-clusters">
        {model.groups.map((group, index) => {
          const open = expanded === group.id;
          const completed = group.thoughts.filter((thought) => model.completedIds.includes(thought.id)).length;
          const counts = group.thoughts.reduce<Record<string, number>>((total, thought) => ({ ...total, [thought.kind]: (total[thought.kind] || 0) + 1 }), {});
          return <section key={group.id} className={`ji-map-cluster ji-map-cluster-${index % 3}${open ? " is-open" : ""}`}>
            <button type="button" className="ji-map-thought" onClick={() => setExpanded(open ? null : group.id)} aria-expanded={open} aria-controls={`ji-map-group-${index}`}>
              <span className="ji-map-topic-number">{String(index + 1).padStart(2, "0")}</span><span className="ji-map-topic-heading"><strong>{group.title}</strong><span>{group.thoughts.length} {group.thoughts.length === 1 ? "detail" : "details"}{completed > 0 ? ` · ${completed} explored` : ""}</span></span><span className="ji-map-topic-toggle" aria-hidden="true">{open ? "−" : "+"}</span>
            </button>
            <div className="ji-map-kind-counts" aria-label="Kinds of thoughts in this topic">{Object.entries(counts).map(([kind, count]) => <span key={kind}>{kind}<b>{count}</b></span>)}</div>
            {open && <div className="ji-map-details" id={`ji-map-group-${index}`}>
              {group.thoughts.map((thought) => <button type="button" key={thought.id} className={`ji-map-detail${!choosing && model.selected === thought.id ? " is-selected" : ""}`} onClick={() => model.selectThought(thought.id)} aria-pressed={!choosing && model.selected === thought.id}>
                <span className="ji-map-detail-icon"><SketchIcon name={model.completedIds.includes(thought.id) ? "check" : thought.kind.toLowerCase().includes("idea") ? "spark" : "thought"} size={17}/></span><span><strong>{thought.title}</strong><small>{thought.kind}{model.completedIds.includes(thought.id) ? " · explored" : ""}</small></span><span className="ji-map-detail-arrow" aria-hidden="true">↗</span>
              </button>)}
            </div>}
          </section>;
        })}
      </div>
      <div className="ji-map-footnote"><SketchIcon name="leaf" size={17}/><p>{model.completedIds.length} of {model.thoughts.length} details explored.<br/><span>You can stop after any thought.</span></p></div>
    </section>
    {panel && <section className="ji-map-panel" aria-label="Explore your selected thought"><div className="ji-map-panel-anchor"><span className={`ji-map-anchor-dot ji-tint-${model.thought.color}`}/><span>{model.thought.topic} <span aria-hidden="true">/</span> {model.thought.kind}</span><button type="button" className="ji-link" onClick={model.restart}>Back to map</button></div>{panel}</section>}
  </div>;
}
