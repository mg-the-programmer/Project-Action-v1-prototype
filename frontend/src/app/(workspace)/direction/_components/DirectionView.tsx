"use client";

import type { Item } from "@/shared/types/organizer";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";

export function DirectionView() {
  const { confirmed, heading, manual, query, setQuery, setModal, itemCard } = useWorkspaceContext();
  const records = confirmed.filter((item) => item.kind === "goal" &&
    (item.title + " " + item.description + " " + (item.theme || "")).toLowerCase().includes(query.toLowerCase()));
  return <>
    {heading("Choose where you’re headed.", "Your mission, goals, strategies, challenges and narratives. You choose what guides your work.",
      <button onClick={() => manual("goal")}>＋ Add Direction record</button>)}
    <label>Find Direction<input value={query} onChange={(event) => setQuery(event.target.value)} /></label>
    <div className="oa-direction-sections">
      {["mission", "goal", "strategy", "challenge", "narrative"].map((type) => <section key={type}>
        <div className="oa-section-heading"><h2>{({ mission: "Mission", goal: "Goals", strategy: "Strategies", challenge: "Challenges", narrative: "Narratives" } as Record<string, string>)[type]}</h2>
          <button className="oa-text" onClick={() => setModal({ kind: "goal", directionType: type as Item["directionType"], title: "", description: "", lane: "Later" })}>＋ Add {type}</button>
        </div>
        {records.filter((item) => (item.directionType || "goal") === type).map(itemCard)}
        {!records.some((item) => (item.directionType || "goal") === type) && <p className="oa-muted">No {type} chosen yet. Add one when it is useful to you.</p>}
      </section>)}
    </div>
    <p className="oa-muted">Saved statements reflect your confirmed choices. Journal suggestions await review in the inbox.</p>
  </>;
}
