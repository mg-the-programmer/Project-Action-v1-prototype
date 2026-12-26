"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { call } from "@/shared/lib/organizer-client";
import { SourceEvidence } from "@/shared/components/SourceEvidence";
import { WorkspaceContext } from "../WorkspaceContext";
import { useWorkspaceController } from "../use-workspace-controller";
import { workspaceHref } from "../routes";
import { ItemDialog } from "./ItemDialog";
import { AppearanceDialog } from "./AppearanceDialog";
import "@/shared/styles/workspace.css";

const navigation = [
  ["Home", "⌂", "Home"],
  ["Batch", "↑", "Import old journals & notes"],
  ["NewJournal", "＋", "New journal"],
  ["Review", "✓", "Review inbox"],
  ["Library", "▤", "Journals & notes"],
  ["Work", "□", "Projects & ideas"],
  ["Learnings", "◇", "Learnings"],
  ["Examples", "◈", "Examples"],
  ["Graph", "⋈", "Graph & connections"],
  ["Buddy", "✦", "Your buddy"],
  ["Achievements", "☆", "Wall of fame"],
  ["Morning", "☀", "Happy mornings"],
  ["Direction", "↗", "Direction"],
  ["Persona", "○", "Persona"],
  ["Ask", "?", "Ask"],
  ["Insights", "▥", "Insights"],
  ["Settings", "⚙", "Settings"],
];

export default function WorkspaceShell({ children }: { children: ReactNode }) {
  const workspace = useWorkspaceController();
  const { view, state, loading, error, setError, refresh, refreshError, message, setMessage, busy, menu, setMenu, ignore, setIgnore, sourceModal, setSourceModal, modalVersion, setModalVersion, captureThread, go, act, proposals } = workspace;
  const [compactNavigation, setCompactNavigation] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches);
  const [sidebarChanging, setSidebarChanging] = useState(false);
  const sidebarToggle = useRef<HTMLButtonElement>(null);
  const localNavigation = compactNavigation || view === "Home";
  const sidebarVisible = localNavigation ? menu : state?.preferences.sidebar !== "hidden";
  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)");
    const update = () => { setCompactNavigation(media.matches); setMenu(false); };
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [setMenu]);
  useEffect(() => {
    if (!localNavigation || !menu) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setMenu(false);
      sidebarToggle.current?.focus();
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [localNavigation, menu, setMenu]);
  async function toggleSidebar() {
    if (localNavigation) { setMenu(!menu); return; }
    if (!state || sidebarChanging) return;
    setSidebarChanging(true);
    try { await act(() => call("preferences", "PATCH", { sidebar: sidebarVisible ? "hidden" : "shown" }), ""); }
    finally { setSidebarChanging(false); }
  }
  if (loading)
    return (
      <div className="oa-root">
        <main className="oa-loading">Opening your saved workspace…</main>
      </div>
    );
  if (!state)
    return (
      <div className="oa-root">
        <main className="oa-loading">
          <h1>Couldn’t open your workspace.</h1>
          <p>{error || refreshError}</p>
          <button
            onClick={() => void refresh().catch((e) => setError(e.message))}
          >
            Retry
          </button>
        </main>
      </div>
    );
  return (
    <WorkspaceContext.Provider value={workspace}>
    <div className={`oa-root oa-density-${state.preferences.density} oa-width-${state.preferences.width}`} data-theme={state.preferences.theme}>
      <header className="oa-topbar">
        <button
          ref={sidebarToggle}
          className="oa-menu-button"
          data-sidebar={sidebarVisible ? "shown" : "hidden"}
          aria-label={sidebarVisible ? "Hide sidebar" : "Show sidebar"}
          title={sidebarVisible ? "Hide sidebar" : "Show sidebar"}
          aria-expanded={sidebarVisible}
          aria-controls="workspace-navigation"
          disabled={sidebarChanging}
          onClick={() => void toggleSidebar()}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16" />{sidebarVisible ? <path d="m16 9-3 3 3 3" /> : <path d="m13 9 3 3-3 3" />}</svg>
        </button>
        <button className="oa-brand" onClick={() => go("Home")}>
          P <span>Project Action</span>
        </button>
        <span className="oa-muted">{state.configuration.storage === "supabase" ? "Saved in Supabase" : "Saved on this computer"}</span>
      </header>
      <div className={`oa-app ${!sidebarVisible ? "oa-sidebar-hidden" : ""}`}>
        {compactNavigation && menu && <button className="oa-nav-dismiss" aria-label="Close sidebar" onClick={() => setMenu(false)} />}
        <aside id="workspace-navigation" className={"oa-sidebar " + (menu ? "open" : "")} inert={!sidebarVisible} aria-hidden={!sidebarVisible}>
          <nav aria-label="Pages">
            {navigation.map(([key, icon, label]) => (
              <a
                key={key}
                href={workspaceHref(key)}
                className={view === key ? "selected" : ""}
                aria-current={view === key ? "page" : undefined}
                onClick={(e) => {
                  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  go(key);
                }}
              >
                <span aria-hidden="true">{icon}</span>
                {label}
                {key === "Review" && proposals.length > 0 && (
                  <small>{proposals.length}</small>
                )}
              </a>
            ))}
          </nav>
          <p>
            Capture a thought.
            <br />
            Give it context.
            <br />
            Choose what to keep.
          </p>
        </aside>
        <main className={`oa-main ${view === "Home" ? "oa-home-main" : ""}`} inert={compactNavigation && menu}>
          {error && (
            <div role="alert" className="oa-error">
              {error}
              <button onClick={() => setError("")} aria-label="Dismiss error">
                ×
              </button>
            </div>
          )}
          {message && (
            <div role="status" className="oa-message">
              {message}
              <button
                onClick={() => setMessage("")}
                aria-label="Dismiss message"
              >
                ×
              </button>
            </div>
          )}
          {refreshError && <div role="status" className="oa-warning">
            {refreshError}
            <button disabled={busy} onClick={() => void refresh().catch(() => {})}>Retry refreshing</button>
          </div>}
          {children}
        </main>
      </div>
      <ItemDialog />
      <AppearanceDialog />
      {sourceModal && (
        <div className="oa-modal-backdrop" onClick={() => setSourceModal(null)}>
          <section
            className="oa-modal oa-source-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Original source"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="oa-section-heading">
              <h2>{sourceModal.title}</h2>
              <button
                onClick={() => setSourceModal(null)}
                aria-label="Close original source"
              >
                ×
              </button>
            </div>
            <SourceEvidence key={sourceModal.id} source={sourceModal} version={modalVersion} chooseVersion={setModalVersion} />
            <button
              onClick={() => {
                go("Library", sourceModal.id, captureThread, modalVersion);
                setSourceModal(null);
              }}
            >
              Open full journal page →
            </button>
          </section>
        </div>
      )}
      {ignore && (
        <div className="oa-modal-backdrop">
          <section
            className="oa-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Mark reminder irrelevant"
          >
            <h2>This reminder doesn’t fit anymore.</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const ok = await act(
                  () =>
                    call(`links/${ignore.id}`, "PATCH", {
                      status: "irrelevant",
                      comment: f.get("comment"),
                    }),
                  "Reminder marked irrelevant. Original sources and your comment are kept.",
                );
                if (ok) setIgnore(null);
              }}
            >
              {error && (
                <p role="alert" className="oa-error">
                  {error}
                </p>
              )}
              <label>
                What should your buddy understand?
                <textarea
                  name="comment"
                  required
                  rows={4}
                  placeholder="My thinking changed, or this connection misses the point…"
                />
              </label>
              <div className="oa-actions">
                <button className="oa-primary" disabled={busy}>
                  Mark irrelevant & keep comment
                </button>
                <button type="button" onClick={() => setIgnore(null)}>
                  Cancel
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
    </WorkspaceContext.Provider>
  );
}
