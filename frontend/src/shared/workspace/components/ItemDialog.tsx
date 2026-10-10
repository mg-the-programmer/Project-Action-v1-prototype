"use client";

import { call, type Source, type Kind } from "@/shared/lib/organizer-client";
import { kinds } from "@/shared/types/organizer";
import { labels, date } from "@/shared/workspace/presentation";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";

export function ItemDialog() {
  const { act, busy, confirmed, error, modal, setModal, sourceButton, state, tasks, work } = useWorkspaceContext();

    if (!modal) return null;
    const existing = state!.items.find((i) => i.id === modal.id);
    return (
      <div className="oa-modal-backdrop" onClick={() => setModal(null)}>
        <section
          className="oa-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Organize thought"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="oa-section-heading">
            <h2>
              {existing?.status === "suggested"
                ? "Review this thought"
                : "Your thought"}
            </h2>
            <button onClick={() => setModal(null)} aria-label="Close">
              ×
            </button>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const patch = {
                title: String(f.get("title")),
                description: String(f.get("description")),
                kind: String(f.get("kind")),
                ...(["learning", "example"].includes(String(f.get("kind"))) ? { topicIds: f.getAll("topicIds").map(String),newTopicTitles:f.getAll("newTopicSelection").map(index=>String(f.get(`newTopicTitle-${index}`) || "")) } : {}),
                ...(String(f.get("kind")) === "example" ? { event: String(f.get("event") || ""), meaning: String(f.get("meaning") || ""), lesson: String(f.get("lesson") || ""), eventDate: String(f.get("eventDate") || ""), reuseEligible: f.has("reuseEligible") } : {}),
                ...(["achievement", "happy"].includes(String(f.get("kind"))) ? { event: String(f.get("event") || ""), meaning: String(f.get("meaning") || ""), eventDate: String(f.get("eventDate") || "") } : {}),
                ...(["project", "idea"].includes(String(f.get("kind"))) ? { currentState: String(f.get("currentState") || ""), outcome: String(f.get("outcome") || ""), motivation: String(f.get("motivation") || ""), nextTaskId: String(f.get("nextTaskId") || "") } : {}),
                ...(String(f.get("kind")) === "goal" ? { directionType: String(f.get("directionType")), currentState: String(f.get("currentState") || ""), outcome: String(f.get("outcome") || ""), finishCriteria: String(f.get("finishCriteria") || ""), eventDate: String(f.get("eventDate") || "") } : {}),
                ...(String(f.get("kind")) === "belief" ? { personaType: String(f.get("personaType")), theme: String(f.get("theme") || ""), directionIds: f.getAll("directionIds").map(String), eventDate: String(f.get("eventDate") || "") } : {}),
                ...(["project", "idea", "goal"].includes(String(f.get("kind"))) ? { goalIds: f.getAll("goalIds").map(String) } : {}),
                parentId: String(f.get("parentId") || ""),
                lane: String(f.get("lane")),
                status: "confirmed",
                sourceId: modal.sourceId,
                quote: String(f.get("quote") || modal.quote || ""),
              };
              const ok = await act(
                () =>
                  call(
                    existing ? `items/${existing.id}` : "items",
                    existing ? "PATCH" : "POST",
                    patch,
                  ),
                "Thought saved to your workspace.",
              );
              if (ok) setModal(null);
            }}
          >
            {error && (
              <p role="alert" className="oa-error">
                {error}
              </p>
            )}
            <label>
              Category
              <select
                name="kind"
                onChange={(event) => setModal({ ...modal, kind: event.target.value as Kind })}
                defaultValue={
                  modal.kind === "context" ? "question" : modal.kind
                }
              >
                {kinds.map((k) => (
                  <option value={k} key={k}>
                    {labels[k]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              English title
              <input
                name="title"
                defaultValue={modal.title}
                required
                autoFocus
              />
            </label>
            <label>
              Why it matters / desired outcome
              <textarea
                name="description"
                defaultValue={modal.description}
                rows={3}
              />
            </label>
            {["learning", "example"].includes(modal.kind || "") && <fieldset className="oa-topic-picker"><legend>Learning topics</legend>{(state!.topics || []).map((topic) => <label className="oa-check" key={topic.id}><input type="checkbox" name="topicIds" value={topic.id} defaultChecked={modal.topicIds?.includes(topic.id)} />{topic.title}</label>)}{!state!.topics?.length && <p className="oa-muted">Create a topic in Learnings when you want to group this thought.</p>}</fieldset>}
            {["learning","example"].includes(modal.kind || "") && modal.topicPlacementReason && <p className="oa-muted">Suggested placement: {modal.topicPlacementReason} Change the selections above to correct it.</p>}
            {["learning","example"].includes(modal.kind || "") && existing?.status==="suggested" && !!modal.proposedTopics?.length && <fieldset className="oa-topic-picker"><legend>Review proposed new topics</legend><p className="oa-muted">Select a topic to create it with this thought. You can correct its name or leave it unselected.</p>{modal.proposedTopics.map((topic,index)=><div key={index}><label className="oa-check"><input type="checkbox" name="newTopicSelection" value={index} />Create this topic</label><label>Topic name<input name={`newTopicTitle-${index}`} defaultValue={topic.title} maxLength={300} /></label><p className="oa-muted">{topic.description}</p></div>)}</fieldset>}
            {modal.kind === "example" && <><label>What happened<textarea name="event" defaultValue={modal.event} rows={3} /></label><label>Why it mattered<textarea name="meaning" defaultValue={modal.meaning} rows={2} /></label><label>Lesson from this experience<textarea name="lesson" defaultValue={modal.lesson} rows={2} /></label><label>Actual event date (leave blank if unknown)<input type="date" name="eventDate" defaultValue={modal.eventDate} /></label><label className="oa-check"><input type="checkbox" name="reuseEligible" defaultChecked={modal.reuseEligible !== false} />Allow this example in relevant assistance</label></>}
            {["achievement", "happy"].includes(modal.kind || "") && <><label>What happened<textarea name="event" defaultValue={modal.event} rows={3} /></label><label>Why this matters to you<textarea name="meaning" defaultValue={modal.meaning} rows={2} /></label><label>Actual event date (leave blank if unknown)<input type="date" name="eventDate" defaultValue={modal.eventDate} /></label><p className="oa-muted">Keep a real event in your own words. Illustration details do not become part of the original memory.</p></>}
            {["project", "idea"].includes(modal.kind || "") && <><label>Current state<textarea name="currentState" defaultValue={modal.currentState} rows={2} /></label><label>Desired outcome<textarea name="outcome" defaultValue={modal.outcome} rows={2} /></label><label>Why you started<textarea name="motivation" defaultValue={modal.motivation} rows={2} /></label><label>One next task<select name="nextTaskId" defaultValue={modal.nextTaskId || ""}><option value="">No task selected</option>{tasks.filter((task) => task.parentId === modal.id && !task.done).map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label></>}
            {modal.kind === "goal" && <><label>Direction record type<select name="directionType" defaultValue={modal.directionType || "goal"}>{["mission", "goal", "strategy", "challenge", "narrative"].map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}</select></label><label>Current state<textarea name="currentState" defaultValue={modal.currentState} rows={2} /></label><label>Desired outcome<textarea name="outcome" defaultValue={modal.outcome} rows={2} /></label><label>Checkable finish criteria<textarea name="finishCriteria" defaultValue={modal.finishCriteria} rows={2} /></label></>}
            {["goal", "belief"].includes(modal.kind || "") && <label>Known event date (leave blank if unknown)<input type="date" name="eventDate" defaultValue={modal.eventDate} /></label>}
            {modal.kind === "belief" && <><label>Persona statement type<select name="personaType" defaultValue={modal.personaType || "belief"}>{["belief", "value", "framework"].map((value) => <option key={value}>{value}</option>)}</select></label><label>Theme<input name="theme" defaultValue={modal.theme} placeholder="e.g. Creativity or relationships" /></label><fieldset className="oa-topic-picker"><legend>Related Direction records</legend>{confirmed.filter((entry) => entry.kind === "goal").map((entry) => <label className="oa-check" key={entry.id}><input type="checkbox" name="directionIds" value={entry.id} defaultChecked={modal.directionIds?.includes(entry.id)} />{entry.title}</label>)}</fieldset></>}
            {["project", "idea", "goal"].includes(modal.kind || "") && <fieldset className="oa-topic-picker"><legend>Confirmed goals this advances</legend>{confirmed.filter((entry) => entry.kind === "goal" && (entry.directionType || "goal") === "goal" && entry.id !== modal.id).map((entry) => <label className="oa-check" key={entry.id}><input type="checkbox" name="goalIds" value={entry.id} defaultChecked={modal.goalIds?.includes(entry.id)} />{entry.title}</label>)}<p className="oa-muted">Leave unlinked when no chosen goal applies.</p></fieldset>}
            <label>
              Project or idea this belongs to
              <select name="parentId" defaultValue={modal.parentId || ""}>
                <option value="">No parent yet</option>
                {work
                  .filter((w) => w.id !== modal.id)
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.title}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Focus lane
              <select name="lane" defaultValue={modal.lane || "Later"}>
                {["Now", "Next", "Later"].map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            {modal.sourceId && (
              <>
                <label>
                  Original source passage
                  <textarea
                    name="quote"
                    defaultValue={modal.quote}
                    readOnly={!!existing}
                    rows={4}
                  />
                </label>
                {sourceButton(modal.sourceId)}
                <p className="oa-muted">
                  Source quotes are preserved. New sourced thoughts must use a
                  passage that appears in the journal.
                </p>
              </>
            )}
            <div className="oa-actions">
              <button className="oa-primary" disabled={busy}>
                {busy
                  ? "Saving…"
                  : existing?.status === "suggested"
                    ? "Keep reviewed thought"
                    : "Save thought"}
              </button>
              <button type="button" onClick={() => setModal(null)}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      </div>
    );

}
