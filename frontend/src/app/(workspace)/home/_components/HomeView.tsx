"use client";

import { useState } from "react";
import { call } from "@/shared/lib/organizer-client";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";
import { HomeToday } from "./HomeToday";
import { HomeTodoPlanner } from "./HomeTodoPlanner";
import { HomeTodos } from "./HomeTodos";
import styles from "./home.module.css";

const laneOrder = { Now: 0, Next: 1, Later: 2 };

export function HomeView() {
  const { act, busy, captureThread, confirmed, go, manual, setModal, state, tasks, work } = useWorkspaceContext();
  const [recordingForTodos, setRecordingForTodos] = useState(false);
  const reflection = captureThread ? state?.sources.filter((source) => source.threadId === captureThread).at(-1) : undefined;
  const projects = work.filter((item) => item.kind === "project" && !item.done)
    .sort((a, b) => laneOrder[a.lane] - laneOrder[b.lane]);
  const goals = confirmed.filter((item) => item.kind === "goal" && (item.directionType ?? "goal") === "goal" && !item.done)
    .sort((a, b) => laneOrder[a.lane] - laneOrder[b.lane]);

  return (
    <div className={`oa-home ${styles.home}`}>
      <header className={styles.header}>
        <h1>Focus</h1>
      </header>

      <HomeTodoPlanner reflection={reflection} recordingForTodos={recordingForTodos} setRecordingForTodos={setRecordingForTodos} />
      <HomeToday source={reflection} recordingForTodos={recordingForTodos} />

      <div className={styles.columns}>
        <div className={styles.work}>
          <section className={styles.panel} aria-labelledby="home-goals">
            <div className="oa-section-heading">
              <h2 id="home-goals">Main goals</h2>
              <button className="oa-text" onClick={() => go("Direction")}>Manage goals</button>
            </div>
            {goals.length ? (
              <ul className={styles.goals}>
                {goals.slice(0, 4).map((goal) => <li key={goal.id}>
                  <button className="oa-title-button" onClick={() => setModal(goal)}>{goal.title}</button>
                </li>)}
              </ul>
            ) : <p className="oa-muted">Add a goal you want to keep in view.</p>}
          </section>

          <section className={styles.panel} aria-labelledby="home-projects">
            <div className="oa-section-heading">
              <h2 id="home-projects">Active projects <small>{projects.length}</small></h2>
              <button className="oa-text" onClick={() => manual("project")}>Add project</button>
            </div>
            {projects.map((project) => {
              const openTasks = tasks.filter((task) => task.parentId === project.id && !task.done);
              const next = openTasks.find((task) => task.id === project.nextTaskId);
              const orderedTasks = next ? [next, ...openTasks.filter((task) => task.id !== next.id)] : openTasks;
              return (
                <details className={styles.project} key={project.id}>
                  <summary>{project.title} <small>{openTasks.length} open</small></summary>
                  {project.outcome && <p className="oa-muted">{project.outcome}</p>}
                  {orderedTasks.length ? (
                    <ul className="oa-todo-list">
                      {orderedTasks.map((task) => <li key={task.id}>
                        <label className="oa-todo-row">
                          <input type="checkbox" checked={task.done} disabled={busy} onChange={(event) => {
                            void act(() => call(`items/${task.id}`, "PATCH", { done: event.target.checked }));
                          }} />
                          <span>{task.title}</span>
                        </label>
                      </li>)}
                    </ul>
                  ) : <p className="oa-muted">No open tasks.</p>}
                  <div className="oa-actions">
                    <button className="oa-text" onClick={() => manual("task", undefined, project.id)}>Add task</button>
                    <button className="oa-text" onClick={() => go("Work", project.id)}>Open project</button>
                  </div>
                </details>
              );
            })}
            {!projects.length && <p className="oa-muted">No active projects yet.</p>}
          </section>
        </div>
        <HomeTodos />
      </div>
    </div>
  );
}
