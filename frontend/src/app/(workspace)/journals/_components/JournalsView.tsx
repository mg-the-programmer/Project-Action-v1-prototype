"use client";

import { call, type Source } from "@/shared/lib/organizer-client";
import { SourceEvidence } from "@/shared/components/SourceEvidence";
import { date, statusLabel } from "@/shared/workspace/presentation";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";

export function JournalsView() {
  const { act, busy, captureThread, confirmed, empty, go, heading, itemCard, query, readerVersion, selected, setIgnore, setModal, setQuery, setSourceModal, sourceById, sourceRow, state } = useWorkspaceContext();

    const source = sourceById(selected);
    const links = source
      ? state!.links.filter(
          (l) =>
            ([l.from,l.to].some(endpoint=>endpoint===source.id || state!.items.some(item=>item.id===endpoint && item.sourceId===source.id))) &&
            l.status !== "irrelevant",
        )
      : [];
    return source ? (
      <>
        {heading(
          source.title,
          `${source.type === "note" ? "Note" : "Journal"} · ${date(source.createdAt)}`,
          <button onClick={() => go("Library")}>← All journals & notes</button>,
        )}
        <div className="oa-reader-layout">
          <article>
            <span className="oa-badge">{statusLabel(source.status)}</span>
            <SourceEvidence key={source.id} source={source} version={readerVersion} chooseVersion={(version) => go("Library", source.id, captureThread, version)} canClip={!source.threadId || state!.threads.find((thread) => thread.id === source.threadId)?.status === "finished"} clip={(quote) => setModal({ kind: "example", sourceId: source.id, sourceVersion: source.sourceVersion || 1, quote, title: "", description: "", lane: "Later", reuseEligible: true })} />
            {source.error && (
              <div className="oa-warning">
                {source.error}
                <button
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () => call(`sources/${source.id}/retry`, "POST", {}),
                      "Retry queued.",
                    )
                  }
                >
                  Retry processing
                </button>
              </div>
            )}
            <details>
              <summary>{source.type === "note" ? "Correct local title" : "Correct title or add transcript"}</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void act(
                    () =>
                      call(`sources/${source.id}`, "PATCH", {
                        title: f.get("title"),
                        ...(source.type === "note" ? {} : { text: f.get("text") }),
                      }),
                    "Source updated.",
                  ).then((ok) => {
                    if (ok) setSourceModal(null);
                  });
                }}
              >
                <label>
                  Title
                  <input
                    key={source.id + "title"}
                    name="title"
                    defaultValue={source.title}
                  />
                </label>
                {source.type !== "note" && <label>
                  Original transcript
                  <textarea
                    key={source.id + "text"}
                    name="text"
                    rows={8}
                    defaultValue={source.text}
                  />
                </label>}
                <p className="oa-muted">
                  Text supporting confirmed knowledge is preserved. Use a
                  follow-up to record a changed view.
                </p>
                <button disabled={busy}>Save correction</button>
              </form>
            </details>
            <div className="oa-actions">
              <button onClick={() => go("Graph", source.id)}>
                Explore connections
              </button>
              {source.threadId && (
                <button
                  onClick={() => {
                    go("NewJournal", "", source.threadId!);
                  }}
                >
                  Open reflection thread
                </button>
              )}
            </div>
          </article>
          <aside className="oa-context">
            <h2>References</h2>
            {links.map((l) => {
              const fromHere=l.from===source.id || state!.items.some(item=>item.id===l.from && item.sourceId===source.id);
              const otherId = fromHere ? l.to : l.from;
              const other = sourceById(otherId);
              const thought = state!.items.find((item) => item.id === otherId);
              const owner = thought?.kind === "belief" ? "Persona" : thought?.kind === "goal" ? "Direction" : thought?.kind === "example" ? "Examples" : thought?.kind === "learning" ? "Learnings" : "Work";
              return (
                <article className="oa-reference" key={l.id}>
                  <span className="oa-badge">{l.status}</span>
                  <button
                    className="oa-title-button"
                    onClick={() =>
                      other ? go("Library", other.id) : thought && ["project", "idea"].includes(thought.kind) ? go("Work", thought.id) : thought ? setModal(thought) : go(owner, otherId)
                    }
                  >
                    {other?.title || thought?.title || l.label}
                  </button>
                  <p>{l.reason}</p>
                  {(fromHere ? l.toQuote : l.fromQuote) && (
                    <blockquote>
                      {fromHere ? l.toQuote : l.fromQuote}
                    </blockquote>
                  )}
                  <button className="oa-text" onClick={() => setIgnore(l)}>
                    Mark irrelevant
                  </button>
                </article>
              );
            })}
            {!links.length && <p>No connections kept or suggested yet.</p>}
            <h3>Recall cues from this source</h3>{confirmed.filter((item) => item.kind === "cue" && item.sourceId === source.id).map(itemCard)}
            {!confirmed.some((item) => item.kind === "cue" && item.sourceId === source.id) && <p className="oa-muted">No recall cues kept from this source yet.</p>}
            <h3>Thoughts from this source</h3>
            {confirmed.filter((i) => i.kind !== "cue" && i.sourceId === source.id).map(itemCard)}
          </aside>
        </div>
      </>
    ) : (
      <>
        {heading(
          "Every thought has a home.",
          "Open the original journal or note, then follow its references.",
        )}
        <label>
          Find a journal or note
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search titles and original words"
          />
        </label>
        {state!.sources
          .filter((s) =>
            (s.title + " " + s.text)
              .toLowerCase()
              .includes(query.toLowerCase()),
          )
          .slice()
          .reverse()
          .map(sourceRow)}
        {!state!.sources.length &&
          empty(
            "Your library is empty.",
            "Original uploads and transcripts will stay here after you restart the app.",
            <button onClick={() => go("Batch")}>
              Import old journals & notes
            </button>,
          )}
      </>
    );

}
