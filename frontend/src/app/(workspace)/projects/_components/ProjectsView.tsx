"use client";

import { call, type Source, type Kind } from "@/shared/lib/organizer-client";
import { labels } from "@/shared/workspace/presentation";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";

export function ProjectsView() {
  const { act, busy, confirmed, empty, filter, go, heading, itemCard, manual, query, selected, setFilter, setModal, sourceButton, tasks, work } = useWorkspaceContext();

    const w = work.find((i) => i.id === selected);
    return (
      <>
        {heading(
          w?.title || "Ideas have room. Projects have a direction.",
          w?.description ||
            "Keep possibilities separate from outcomes you have chosen.",
          <button onClick={() => (w ? setModal(w) : manual("project"))}>
            {w ? "Edit project or idea" : "＋ Add project or idea"}
          </button>,
        )}
        {w ? (
          <>
            <div className="oa-project-meta">
              <span className="oa-badge">{w.kind}</span>
              <label>
                Focus lane
                <select
                  value={w.lane}
                  onChange={(e) =>
                    void act(() =>
                      call(`items/${w.id}`, "PATCH", { lane: e.target.value }),
                    )
                  }
                >
                  {["Now", "Next", "Later"].map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </label>
              {w.kind === "idea" && (
                <button
                  onClick={() =>
                    void act(
                      () => call(`items/${w.id}`, "PATCH", { kind: "project" }),
                      "You chose to pursue this idea as a project.",
                    )
                  }
                >
                  Choose to pursue as project
                </button>
              )}
            </div>
            <section className="oa-work-progress"><h2>Progress toward the outcome</h2><p><strong>Current state:</strong> {w.currentState || "Not recorded yet."}</p><p><strong>Desired outcome:</strong> {w.outcome || "Not recorded yet."}</p><p><strong>Motivation:</strong> {w.motivation || w.description || "Not recorded yet."}</p><label>One next task<select disabled={busy} value={w.nextTaskId || ""} onChange={(event) => void act(() => call(`items/${w.id}`, "PATCH", { nextTaskId: event.target.value }))}><option value="">No task selected</option>{tasks.filter((task) => task.parentId === w.id && !task.done).map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label></section>
            <section><h2>Goals this work advances</h2>{w.goalIds?.length ? w.goalIds.map((id) => { const goal = confirmed.find((entry) => entry.id === id); return goal ? <button key={id} className="oa-text" onClick={() => go("Direction", id)}>{goal.title} →</button> : null; }) : <p className="oa-muted">No goal link chosen. Exploration can remain unaligned.</p>}</section>
            <section>
              <div className="oa-section-heading">
                <h2>Next steps</h2>
                <button
                  className="oa-text"
                  onClick={() => manual("task", undefined, w.id)}
                >
                  ＋ Add task
                </button>
              </div>
              {tasks
                .filter((t) => t.parentId === w.id)
                .map((t) => (
                  <div key={t.id} className="oa-task">
                    <label className="oa-check">
                      <input
                        type="checkbox"
                        checked={t.done}
                        onChange={(e) =>
                          void act(() =>
                            call(`items/${t.id}`, "PATCH", {
                              done: e.target.checked,
                            }),
                          )
                        }
                      />
                      <span className={t.done ? "done" : ""}>{t.title}</span>
                    </label>
                    <button className="oa-text" onClick={() => setModal(t)}>
                      Edit
                    </button>
                    {sourceButton(t.sourceId, "Source")}
                  </div>
                ))}
              {!tasks.some((t) => t.parentId === w.id) && (
                <p className="oa-muted">
                  Choose one concrete next step for this outcome.
                </p>
              )}
            </section>
            <section>
              <h2>Why this started</h2>
              {w.quote && <blockquote>{w.quote}</blockquote>}
              {sourceButton(w.sourceId)}
              {!w.sourceId && (
                <p>{w.description || "You added this directly."}</p>
              )}
            </section>
            <section>
              <h2>Examples, learnings & connections</h2>
              {confirmed
                .filter(
                  (i) =>
                    (i.parentId === w.id && i.kind !== "task") ||
                    (i.id !== w.id &&
                      i.sourceId === w.sourceId &&
                      !!w.sourceId &&
                      ["learning", "example", "question"].includes(i.kind)),
                )
                .map(itemCard)}
              <button onClick={() => manual("learning", undefined, w.id)}>
                Add a learning or example
              </button>
            </section>
            <button className="oa-text" onClick={() => go("Work")}>
              ← All projects & ideas
            </button>
          </>
        ) : (
          <>
            <div className="oa-tabs">
              {["project", "idea", "question", "example", "learning"].map(
                (k) => (
                  <button
                    key={k}
                    className={filter === k ? "selected" : ""}
                    onClick={() => setFilter(k)}
                  >
                    {labels[k]} · {confirmed.filter((i) => i.kind === k).length}
                  </button>
                ),
              )}
            </div>
            {confirmed
              .filter(
                (i) =>
                  i.kind === filter &&
                  i.title.toLowerCase().includes(query.toLowerCase()),
              )
              .map((i) =>
                ["project", "idea"].includes(i.kind) ? (
                  <button
                    className="oa-work-list"
                    key={i.id}
                    onClick={() => go("Work", i.id)}
                  >
                    <strong>{i.title}</strong>
                    <span>
                      {i.lane} ·{" "}
                      {
                        tasks.filter((t) => t.parentId === i.id && !t.done)
                          .length
                      }{" "}
                      open tasks
                    </span>
                  </button>
                ) : (
                  itemCard(i)
                ),
              )}
            {!confirmed.some((i) => i.kind === filter) &&
              empty(
                "Your chosen thoughts will appear here.",
                "Review a journal suggestion or add a thought in your own words.",
                <button onClick={() => manual(filter as Kind)}>
                  Add {labels[filter]?.toLowerCase()}
                </button>,
              )}
          </>
        )}
      </>
    );

}
