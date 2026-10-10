"use client";

import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";

export function PersonaView() {
  const { confirmed, selected, query, setQuery, heading, manual, go, empty, itemCard } = useWorkspaceContext();
  const records = confirmed.filter((item) => item.kind === "belief" &&
    (item.title + " " + item.description + " " + (item.theme || "")).toLowerCase().includes(query.toLowerCase()));
  const selectedRecord = records.find((item) => item.id === selected);
  const themes = [...new Set(records.map((item) => item.theme || "Unsorted"))];
  return <>
    {heading("What matters to you, as it changes.", "Confirmed beliefs, values and frameworks, organized by your own themes.",
      <button onClick={() => manual("belief")}>＋ Add Persona statement</button>)}
    <label>Find a Persona statement<input value={query} onChange={(event) => setQuery(event.target.value)} /></label>
    <div className="oa-persona-map" aria-label="Persona map grouped by theme">
      {themes.map((theme) => <section className="oa-persona-theme" key={theme}><h2>{theme}</h2><div className="oa-persona-branches">
        {records.filter((item) => (item.theme || "Unsorted") === theme).map((item) => <button className={selected === item.id ? "oa-persona-node selected" : "oa-persona-node"} key={item.id} onClick={() => go("Persona", item.id)}><small>{item.personaType || "belief"}</small><span>{item.title}</span>{!!item.directionIds?.length && <small>{item.directionIds.length} Direction links</small>}</button>)}
      </div></section>)}
    </div>
    {!records.length && empty("Your own words belong here.", "Add a belief, value or framework directly, or review an evidence-backed suggestion from a finished journal.")}
    {selectedRecord ? <section><div className="oa-section-heading"><h2>Selected statement and evidence</h2><button onClick={() => go("Persona")}>Show all statements</button></div>{itemCard(selectedRecord)}</section> :
      !!records.length && <details><summary>All current statements and evidence</summary>{records.map(itemCard)}</details>}
    <p className="oa-muted">Saved statements reflect your confirmed choices. Journal suggestions await review in the inbox.</p>
  </>;
}
