"use client";

import { passageStart } from "@/shared/types/organizer";
import { MemoryRecreations } from "@/app/(workspace)/happy-mornings/_components/MemoryRecreations";
import { date, audio } from "@/shared/workspace/presentation";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";

export function HappyMorningsView() {
  const { confirmed, empty, go, heading, manual, momentSource, proposals, selected, setFilter, setModal, sourceButton, state } = useWorkspaceContext();

    const rows = confirmed.filter((i) => i.kind === "happy");
    const moment = rows.find((i) => i.id === selected) || rows[0];
    const source = momentSource(moment);
    const start = source && moment?.quote ? passageStart(source, moment.quote) : undefined;
    return (
      <>
        {heading(
          "A gentle place to start.",
          "Spend a moment with something that made you happy.",
          <button onClick={() => manual("happy")}>＋ Add happy moment</button>,
        )}
        {proposals.some((item) => item.kind === "happy") && <div className="oa-warning">{proposals.filter((item) => item.kind === "happy").length} suggested happy moments await your review.<button onClick={() => { go("Review"); setFilter("happy"); }}>Review suggested happy moments</button></div>}
        {moment ? (
          <article className="oa-morning">
            <label>Happy memory<select value={moment.id} onChange={(event) => go("Morning", event.target.value)}>{rows.map((row) => <option key={row.id} value={row.id}>{row.title}</option>)}</select></label>
            <span className="oa-morning-sun">☀</span>
            <h2>{moment.title}</h2>
            <p className="oa-muted">{moment.sourceId ? "Confirmed with source evidence" : "Your direct saved memory"} · Actual event date: {moment.eventDate || "unknown"} · Saved {date(moment.createdAt)}</p>
            <blockquote>{moment.quote || moment.description}</blockquote>
            {moment.description && <p>{moment.description}</p>}
            {moment.event && <p><strong>What happened:</strong> {moment.event}</p>}{moment.meaning && <p><strong>Why it mattered:</strong> {moment.meaning}</p>}
            {source?.audioFile && (
              <>
              <p className="oa-muted">{start === undefined ? "No verified moment offset is available. Play the complete original recording." : "Recall playback with preceding context. Open the source for the complete recording."}</p>
              <audio
                controls
                src={audio(source, start)}
              />
              </>
            )}
            <div className="oa-actions">
              {sourceButton(moment.sourceId, "Return to the whole journal", moment.sourceVersion)}
              <button
                onClick={() =>
                  go("Morning",
                    rows[
                      (rows.findIndex((r) => r.id === moment.id) + 1) %
                        rows.length
                    ].id,
                  )
                }
              >
                Another moment
              </button>
              <button className="oa-text" onClick={() => setModal(moment)}>
                Edit this memory
              </button>
            </div>
            <p className="oa-muted">
              Your original words are kept. No imagined scene is presented as a
              photograph of your life.
            </p>
            <MemoryRecreations key={moment.id} moment={moment} records={(state!.recreations || []).filter((record) => record.momentId === moment.id)} configured={state!.configuration.images} />
          </article>
        ) : (
          empty(
            "Choose a memory you want to revisit.",
            "Only happy moments you add or confirm appear here. Your journals are never labeled happy automatically.",
          )
        )}
      </>
    );

}
