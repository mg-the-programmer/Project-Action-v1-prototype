"use client";

import { call, type Source } from "@/shared/lib/organizer-client";
import { SourceEvidence } from "@/shared/components/SourceEvidence";
import { JournalNotes } from "@/shared/components/JournalNotes";
import { date, statusLabel } from "@/shared/workspace/presentation";
import { ConnectionTreePanel } from "@/shared/workspace/components/ConnectionTree";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";
import { ReferenceAudio } from "./ReferenceAudio";

export function JournalsView() {
  const { act, busy, captureThread, confirmed, empty, go, heading, itemCard, query, readerVersion, selected, setIgnore, setModal, setQuery, setSourceModal, sourceById, sourceRow, state } = useWorkspaceContext();

    const source = sourceById(selected);
    const audioJournals = state!.sources.filter((s) => s.type === "journal" && s.audioFile);
    const pendingRetranscriptions = audioJournals.filter((s) => s.retranscriptionPending && ["saved", "transcribing", "analyzing"].includes(s.status));
    const processing = audioJournals.some((s) => ["saved", "transcribing", "analyzing"].includes(s.status));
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
        <ConnectionTreePanel scope="library" rootId={source.id} />
        <div className="oa-reader-layout">
          <article>
            <span className="oa-badge">{statusLabel(source.status)}</span>
            <SourceEvidence key={`evidence:${source.id}`} source={source} version={readerVersion} chooseVersion={(version) => go("Library", source.id, captureThread, version)} canClip={!source.threadId || state!.threads.find((thread) => thread.id === source.threadId)?.status === "finished"} clip={(quote) => setModal({ kind: "example", sourceId: source.id, sourceVersion: source.sourceVersion || 1, quote, title: "", description: "", lane: "Later", reuseEligible: true })} />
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
            <JournalNotes key={`notes:${source.id}`} source={source} />
          </article>
          <aside className="oa-context">
            <h2>References</h2>
            {links.map((l) => {
              const fromHere=l.from===source.id || state!.items.some(item=>item.id===l.from && item.sourceId===source.id);
              const otherId = fromHere ? l.to : l.from;
              const other = sourceById(otherId);
              const thought = state!.items.find((item) => item.id === otherId);
              const referenceSource = other || sourceById(thought?.sourceId);
              const quote = fromHere ? l.toQuote : l.fromQuote;
              const version = (fromHere ? l.toVersion : l.fromVersion) ?? thought?.sourceVersion;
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
                  <ReferenceAudio source={referenceSource} quote={quote} version={version} />
                  {quote && <blockquote>{quote}</blockquote>}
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
        <ConnectionTreePanel scope="library" />
        {!!audioJournals.length && <div className="oa-panel">
          <div className="oa-actions"><button disabled={busy || processing || !state!.configuration.transcription} onClick={() => void act(async () => {
            const result = await call<{ queued: number; skipped: number; alreadyRunning: boolean }>("journals/retranscribe", "POST", {});
            return result.alreadyRunning ? "Journal re-transcription is already running." : `${result.queued} journals queued for re-transcription.${result.skipped ? ` ${result.skipped} busy journals were skipped.` : ""}`;
          }, "Re-transcription queued.")}>{pendingRetranscriptions.length ? "Re-transcribing journals…" : "Re-transcribe all journals"}</button></div>
          <p className="oa-muted">Transcribe all {audioJournals.length} recorded journals again with ElevenLabs Scribe v2. Uses your ElevenLabs credits. Original recordings and earlier transcripts stay available.</p>
          {!!pendingRetranscriptions.length && <p role="status">{pendingRetranscriptions.length} journals waiting or being re-transcribed. Each journal shows its progress below.</p>}
        </div>}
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
