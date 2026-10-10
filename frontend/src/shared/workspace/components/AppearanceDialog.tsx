"use client";

import { call } from "@/shared/lib/organizer-client";
import { defaultPreferences, homeSections, type HomeSection } from "@/shared/types/organizer";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";

export function AppearanceDialog() {
  const { act, busy, customization, customizationDialog, error, setCustomization } = useWorkspaceContext();

    if (!customization) return null;
    const names: Record<HomeSection, string> = { attention: "Review & processing overview", work: "Now / Next / Later", recent: "Recent journals & notes", learnings: "Recent learnings" };
    function move(section: HomeSection, delta: number) {
      const order = [...customization!.sections];
      const position = order.indexOf(section), target = position + delta;
      [order[position], order[target]] = [order[target], order[position]];
      setCustomization({ ...customization!, sections: order });
    }
    return <div className="oa-modal-backdrop">
      <section ref={customizationDialog} className="oa-modal" role="dialog" aria-modal="true" aria-label="Customize Home" onKeyDown={(event) => {
        if (event.key === "Escape" && !busy) setCustomization(null);
        if (event.key === "Tab") {
          const controls = customizationDialog.current?.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), select:not(:disabled)");
          if (!controls?.length) return;
          const first = controls[0], last = controls[controls.length - 1];
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
      }}>
        <div className="oa-section-heading"><h2>Make room for what matters.</h2><button aria-label="Close customization" disabled={busy} onClick={() => setCustomization(null)}>×</button></div>
        <form onSubmit={async (event) => { event.preventDefault(); if (await act(() => call("preferences", "PATCH", customization), "Workspace appearance saved.")) setCustomization(null); }}>
          <label>Home title<input autoFocus required maxLength={120} value={customization.title} onChange={(event) => setCustomization({ ...customization, title: event.target.value })} /></label>
          <div className="oa-two-col">
            {(["theme", "width", "density", "sidebar"] as const).map((setting) => <label key={setting}>{({ theme: "Theme", width: "Page width", density: "Row density", sidebar: "Sidebar" })[setting]}
              <select value={customization[setting]} onChange={(event) => setCustomization({ ...customization, [setting]: event.target.value })}>
                {({ theme: ["light", "dark", "system"], width: ["wide", "comfortable"], density: ["comfortable", "compact"], sidebar: ["shown", "hidden"] })[setting].map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
              </select>
            </label>)}
          </div>
          <h3>Home sections</h3><p className="oa-muted">Choose sections, then move visible sections into your preferred order.</p>
          {[...customization.sections, ...homeSections.filter((section) => !customization.sections.includes(section))].map((section) => {
            const position = customization.sections.indexOf(section);
            return <div className="oa-section-choice" key={section}><label className="oa-check"><input type="checkbox" checked={position >= 0} onChange={(event) => setCustomization({ ...customization, sections: event.target.checked ? [...customization.sections, section] : customization.sections.filter((value) => value !== section) })} />{names[section]}</label>
              {position >= 0 && <div><button type="button" disabled={position === 0} aria-label={`Move ${names[section]} up`} onClick={() => move(section, -1)}>↑</button><button type="button" disabled={position === customization.sections.length - 1} aria-label={`Move ${names[section]} down`} onClick={() => move(section, 1)}>↓</button></div>}
            </div>;
          })}
          {error && <p role="alert" className="oa-error">{error}</p>}
          <div className="oa-actions"><button className="oa-primary" disabled={busy}>Save appearance</button><button type="button" disabled={busy} onClick={() => setCustomization(defaultPreferences())}>Reset to defaults</button><button type="button" disabled={busy} onClick={() => setCustomization(null)}>Cancel</button></div>
        </form>
      </section>
    </div>;

}
