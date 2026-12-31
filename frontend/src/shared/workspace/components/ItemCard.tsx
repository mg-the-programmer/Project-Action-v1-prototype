"use client";

import { PassageAudio } from "@/shared/components/PassageAudio";
import { call, type Item } from "@/shared/lib/organizer-client";
import { passageStart } from "@/shared/types/organizer";
import { labels, date, statusLabel } from "../presentation";
import { useWorkspaceContext } from "../WorkspaceContext";
import { CaptureOrigin } from "@/shared/components/CaptureOrigin";

export function ItemCard({ i }: { i: Item }) {
  const { act, setModal, sourceButton, sourceById, state } = useWorkspaceContext();

    const originalSource = sourceById(i.sourceId);
    const snapshot = originalSource?.versions?.find((version) => version.version === i.sourceVersion);
    const evidence = originalSource && snapshot ? { ...originalSource, text: snapshot.text, segments: snapshot.segments } : originalSource;
    const cueStart = evidence && i.quote ? passageStart(evidence, i.quote) : undefined;
    return (
      <article className="oa-record" key={i.id}>
        <span className="oa-eyebrow">
          {labels[i.kind]}
          {i.topic ? " · " + i.topic : ""}
        </span>
        <h3>{i.title}</h3>
        <p>{i.description}</p>
        <CaptureOrigin provenance={i.provenance} />
        {i.kind === "example" && <><p><strong>Experience:</strong> {i.event || "No additional event details saved."}</p>{i.meaning && <p><strong>Meaning:</strong> {i.meaning}</p>}{i.lesson && <p><strong>Lesson:</strong> {i.lesson}</p>}<p className="oa-muted">Event date: {i.eventDate || "unknown"} · Saved {date(i.createdAt)} · {i.reuseEligible === false ? "Excluded from assistance" : "Eligible for relevant assistance"}</p></>}
        {!!i.topicIds?.length && <p className="oa-muted">Topics: {i.topicIds.map((id) => state!.topics?.find((topic) => topic.id === id)?.title).filter(Boolean).join(" · ")}</p>}
        {i.kind === "goal" && <><p className="oa-muted">Direction · {i.directionType || "goal"}</p>{i.currentState && <p><strong>Current state:</strong> {i.currentState}</p>}{i.outcome && <p><strong>Desired outcome:</strong> {i.outcome}</p>}{i.finishCriteria && <p><strong>Finished when:</strong> {i.finishCriteria}</p>}</>}
        {i.kind === "belief" && <p className="oa-muted">{i.personaType || "belief"} · {i.theme || "No theme chosen"} · Event date {i.eventDate || "unknown"}</p>}
        {!!i.directionIds?.length && <p>Related Direction: {i.directionIds.map((id) => state!.items.find((entry) => entry.id === id)?.title).filter(Boolean).join(" · ")}</p>}
        {evidence?.audioFile && <><p className="oa-muted">{cueStart === undefined ? "No verified passage offset; play the complete source." : "Replay this passage."}</p><PassageAudio source={evidence} start={cueStart} /></>}
        <div className="oa-actions">
          {sourceButton(i.sourceId, "Read original source", i.sourceVersion)}
          <button className="oa-text" onClick={() => setModal(i)}>
            Edit
          </button>
          {i.kind === "example" && (
            <button
              className="oa-text"
              onClick={() =>
                void act(
                  () => call(`items/${i.id}`, "PATCH", { hidden: true }),
                  "Example hidden from collections and confirmed knowledge context.",
                )
              }
            >
              Hide example
            </button>
          )}
        </div>
        {i.quote && (
          <details>
            <summary>Original passage</summary>
            <blockquote>{i.quote}</blockquote>
          </details>
        )}
        {i.history.length > 0 && (
          <details>
            <summary>Earlier wording · {i.history.length}</summary>
            {i.history.map((h, n) => (
              <div key={n}>
                <p>
                  {date(h.at)} · {h.title}
                </p>
                <p>{h.description}</p>
                {h.currentState && <p>Current state: {h.currentState}</p>}{h.outcome && <p>Outcome: {h.outcome}</p>}{h.finishCriteria && <p>Finished when: {h.finishCriteria}</p>}{h.motivation && <p>Motivation: {h.motivation}</p>}{h.theme && <p>Theme: {h.theme}</p>}{h.eventDate && <p>Event date: {h.eventDate}</p>}{h.directionType && <p>Direction type: {h.directionType}</p>}{h.personaType && <p>Persona type: {h.personaType}</p>}
                {h.sourceId && sourceButton(h.sourceId, "Inspect earlier evidence", h.sourceVersion)}
              </div>
            ))}
          </details>
        )}
      </article>
    );

}
