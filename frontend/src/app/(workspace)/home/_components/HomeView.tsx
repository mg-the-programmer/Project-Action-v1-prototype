"use client";

import { useState } from "react";
import { call } from "@/shared/lib/organizer-client";
import { type HomeSection } from "@/shared/types/organizer";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";
import { HomeTodos } from "./HomeTodos";

export function HomeView() {
  const [homeProject, setHomeProject] = useState("");
  const { act, busy, confirmed, go, heading, manual, proposals, setCustomization, sourceButton, sourceRow, state, tasks, work } = useWorkspaceContext();

    const sections = state!.preferences.sections;
    const attention = state!.sources.filter((source) => ["failed", "needs-transcript"].includes(source.status)).length;
    const processing = state!.sources.filter((source) => ["saved", "transcribing", "analyzing"].includes(source.status)).length;
    const chosen = work.find((item) => item.id === homeProject) || work[0];
    const sectionContent: Record<HomeSection, React.ReactNode> = {
      attention: <section className="oa-home-section" aria-label="Review and processing overview">
        <div className="oa-summary">
          <button onClick={() => go("Review")}><b>{proposals.length}</b><span>thoughts to review</span></button>
          <button onClick={() => go("Buddy")}><b>{state!.links.filter((link) => link.status === "suggested").length}</b><span>connections to consider</span></button>
          <button onClick={() => go("Batch")}><b>{attention}</b><span>sources need attention · {processing} processing</span></button>
          <button onClick={() => go("Library")}><b>{state!.sources.length}</b><span>journals & notes saved</span></button>
        </div>
      </section>,
      work: <section className="oa-home-section">
        <div className="oa-section-heading">
          <div><h2>Your focus</h2><p className="oa-muted">{work.length} projects & ideas · showing up to 2 per lane</p></div>
          <button className="oa-text" onClick={() => manual("project")}>＋ Add project or idea</button>
        </div>
        <div className="oa-lanes">
          {(["Now", "Next", "Later"] as const).map((lane) => {
            const inLane = work.filter((item) => item.lane === lane);
            return <section key={lane}>
              <h3>{lane}<small>{inLane.length} total</small></h3>
              {inLane.slice(0, 2).map((item) => {
                const next = tasks.find((task) => task.id === item.nextTaskId && task.parentId === item.id && !task.done) || tasks.find((task) => task.parentId === item.id && !task.done);
                return <article className="oa-work-card" key={item.id}>
                  <div className="oa-home-card-top"><span className="oa-eyebrow">{item.kind}</span>
                    <select disabled={busy} aria-label={`Priority for ${item.title}`} value={item.lane} onChange={(event) => void act(() => call(`items/${item.id}`, "PATCH", { lane: event.target.value }))}>
                      {["Now", "Next", "Later"].map((value) => <option key={value}>{value}</option>)}
                    </select>
                  </div>
                  <button className="oa-title-button" title={item.title} onClick={() => go("Work", item.id)}>{item.title}</button>
                  <p title={next?.title}>{next ? next.title : "Choose the next step when you are ready."}</p>
                </article>;
              })}
              {!inLane.length && <p className="oa-muted">Room to choose your focus.</p>}
              {inLane.length > 2 && <button className="oa-text" onClick={() => go("Work")}>See all {inLane.length} in Projects & ideas →</button>}
            </section>;
          })}
        </div>
        {!!work.length && <details className="oa-home-context">
          <summary>Inspect a project or idea here</summary>
          <label>Project or idea<select value={chosen?.id || ""} onChange={(event) => setHomeProject(event.target.value)}>
            {work.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select></label>
          {chosen && <div>
            <h3>{chosen.title}</h3><p>{chosen.motivation || chosen.description || "No starting context saved yet."}</p>
            {chosen.currentState && <p><strong>Current state:</strong> {chosen.currentState}</p>}{chosen.outcome && <p><strong>Desired outcome:</strong> {chosen.outcome}</p>}
            {chosen.quote && <blockquote>{chosen.quote}</blockquote>}
            {sourceButton(chosen.sourceId, "Read starting source")}
            <div className="oa-home-task-list">
              {tasks.filter((task) => task.parentId === chosen.id && !task.done).slice(0, 3).map((task) => <label className="oa-check" key={task.id}>
                <input type="checkbox" disabled={busy} checked={task.done} onChange={(event) => void act(() => call(`items/${task.id}`, "PATCH", { done: event.target.checked }))} />{task.title}
              </label>)}
              <p className="oa-muted">{tasks.filter((task) => task.parentId === chosen.id && !task.done).length} open tasks · showing up to 3</p>
            </div>
            <h3>Related examples</h3>
            {confirmed.filter((item) => item.kind === "example" && (
              item.parentId === chosen.id || state!.links.some((link) => link.status === "confirmed" &&
                ((link.from === chosen.id && link.to === item.id) || (link.to === chosen.id && link.from === item.id)))
            )).slice(0, 3).map((item) => <article className="oa-record" key={item.id}><h3>{item.title}</h3><p>{item.description}</p>{sourceButton(item.sourceId)}</article>)}
            <p className="oa-muted">Showing up to 3 explicitly connected examples.</p>
            <button className="oa-text" onClick={() => go("Work", chosen.id)}>Open project or idea →</button>
          </div>}
        </details>}
      </section>,
      recent: <section className="oa-home-section"><div className="oa-section-heading"><h2>Recent journals & notes</h2><button className="oa-text" onClick={() => go("Library")}>See all {state!.sources.length}</button></div>
        <p className="oa-muted">Showing up to 3 most recently saved sources.</p>
        {state!.sources.slice(-3).reverse().map(sourceRow)}
        {!state!.sources.length && <p>Import old journals or write a new one to start your library.</p>}
      </section>,
      learnings: <section className="oa-home-section"><div className="oa-section-heading"><h2>Learnings to return to</h2><button className="oa-text" onClick={() => go("Learnings")}>See all</button></div>
        <p className="oa-muted">{confirmed.filter((item) => item.kind === "learning").length} learnings · showing up to 3</p>
        {confirmed.filter((item) => item.kind === "learning").slice(-3).map((item) => <div className="oa-record" key={item.id}><h3>{item.title}</h3><p>{item.description}</p>{sourceButton(item.sourceId)}</div>)}
        {!confirmed.some((item) => item.kind === "learning") && <p>Keep a takeaway from a journal, or write one in Learnings.</p>}
      </section>,
    };
    return <div className="oa-home">
      {heading(state!.preferences.title, "See what needs a decision, then choose where to focus.",
        <div className="oa-heading-actions"><button onClick={() => setCustomization({ ...state!.preferences })}>Customize Home</button><button className="oa-primary" onClick={() => go("NewJournal")}>Add a journal</button></div>)}
      <HomeTodos />
      {!state!.sources.length && !work.length && <div className="oa-home-start"><p>Your workspace starts with your own thoughts.</p><button className="oa-text" onClick={() => go("Batch")}>Import earlier journals & notes →</button></div>}
      {sections.map((section) => <div key={section}>{sectionContent[section]}</div>)}
      {!sections.length && <p>Choose sections in Customize Home to show your focus and recent activity.</p>}
    </div>;

}
