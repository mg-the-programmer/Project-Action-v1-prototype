"use client";

import { call } from "@/shared/lib/organizer-client";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";

export function LearningCollection({ examplesOnly = false }: { examplesOnly?: boolean }) {
  const { act, busy, confirmed, error, go, heading, itemCard, manual, query, selected, setModal, setQuery, state, view } = useWorkspaceContext();

    const topics = state!.topics || [];
    const topic = topics.find((entry) => entry.id === selected);
    const rows = confirmed.filter((item) => (examplesOnly ? item.kind === "example" : ["learning", "example"].includes(item.kind)) &&
      (!topic || item.topicIds?.includes(topic.id)) &&
      (item.title + " " + item.description + " " + (item.event || "")).toLowerCase().includes(query.toLowerCase()));
    function topicForm(existing?: (typeof topics)[number]) {
      return <form onSubmit={async (event) => {
        event.preventDefault(); const form = event.currentTarget; const fields = new FormData(form);
        const ok = await act(() => call(existing ? `topics/${existing.id}` : "topics", existing ? "PATCH" : "POST", { title: fields.get("title"), description: fields.get("description") }), "Learning topic saved.");
        if (ok && !existing) form.reset();
      }}>
        <label>Topic title<input key={(existing?.id || "new") + "title"} name="title" defaultValue={existing?.title} required maxLength={300} /></label>
        <label>What belongs here<textarea key={(existing?.id || "new") + "description"} name="description" defaultValue={existing?.description} rows={2} /></label>
        {error && <p role="alert" className="oa-error">{error}</p>}<button disabled={busy}>{existing ? "Save topic" : "Create topic"}</button>
      </form>;
    }
    return <>
      {heading(topic?.title || (examplesOnly ? "Experiences worth keeping." : "Learnings, with examples from your life."),
        topic?.description || "Keep your takeaways beside real experiences. One example can belong to several topics.",
        <button onClick={() => { manual(examplesOnly ? "example" : "learning"); if (topic) setModal({ kind: examplesOnly ? "example" : "learning", title: "", description: "", topicIds: [topic.id], reuseEligible: true, lane: "Later" }); }}>＋ Add {examplesOnly ? "example" : "learning"}</button>)}
      <div className="oa-tabs"><button className={!topic ? "selected" : ""} onClick={() => go(view)}>All topics</button>
        {topics.map((entry) => <button className={topic?.id === entry.id ? "selected" : ""} key={entry.id} onClick={() => go(view, entry.id)}>{entry.title}</button>)}
      </div>
      <details><summary>{topic ? "Edit this topic" : "Create a learning topic"}</summary>{topicForm(topic)}</details>
      {topic && <details><summary>Create another topic</summary>{topicForm()}</details>}
      <label>Find {examplesOnly ? "an example" : "a learning or example"}<input value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <div className={examplesOnly ? "" : "oa-two-col"}>
        {!examplesOnly && <section><div className="oa-section-heading"><h2>My learnings</h2><button className="oa-text" onClick={() => setModal({ kind: "learning", title: "", description: "", topicIds: topic ? [topic.id] : [], lane: "Later" })}>＋ Add takeaway</button></div>
          {rows.filter((item) => item.kind === "learning").map(itemCard)}
          {!rows.some((item) => item.kind === "learning") && <p className="oa-muted">Add a takeaway in your own words, or review one from a journal.</p>}
        </section>}
        <section><div className="oa-section-heading"><h2>My examples</h2><button className="oa-text" onClick={() => setModal({ kind: "example", title: "", description: "", topicIds: topic ? [topic.id] : [], reuseEligible: true, lane: "Later" })}>＋ Add real experience</button></div>
          {rows.filter((item) => item.kind === "example").map(itemCard)}
          {!rows.some((item) => item.kind === "example") && <p className="oa-muted">Save a real experience that makes this topic meaningful to you.</p>}
        </section>
      </div>
      <details><summary>Hidden examples · {state!.items.filter((item) => item.kind === "example" && item.hidden).length}</summary>
        {state!.items.filter((item) => item.kind === "example" && item.hidden).map((item) => <div className="oa-source-row" key={item.id}><span>{item.title}<small>Hidden from assistance and collections</small></span>
          <button disabled={busy} onClick={() => void act(() => call(`items/${item.id}`, "PATCH", { hidden: false }), "Example restored. Its separate assistance preference is retained.")}>Restore</button>
        </div>)}
      </details>
    </>;

}
