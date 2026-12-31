"use client";

import { PassageAudio } from "@/shared/components/PassageAudio";
import { passageStart } from "@/shared/types/organizer";
import { date } from "@/shared/workspace/presentation";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";

export function AchievementsView() {
  const { confirmed, empty, go, heading, manual, momentSource, proposals, setFilter, setModal, sourceButton } = useWorkspaceContext();

    const rows = confirmed.filter((i) => i.kind === "achievement");
    return (
      <>
        {heading(
          "Your wall of fame.",
          "Keep the moments that remind you what you have already done.",
          <button onClick={() => manual("achievement")}>
            ＋ Add achievement
          </button>,
        )}
        {proposals.some((item) => item.kind === "achievement") && <div className="oa-warning">{proposals.filter((item) => item.kind === "achievement").length} suggested achievements await your review.<button onClick={() => { go("Review"); setFilter("achievement"); }}>Review suggested achievements</button></div>}
        <div className="oa-fame-wall">
          {rows.map((i) => (
            <article key={i.id}>
              <span className="oa-fame-star">☆</span>
              <p className="oa-eyebrow">A moment worth keeping</p>
              <p className="oa-muted">{i.sourceId ? "Confirmed with source evidence" : "Your direct saved achievement"}</p>
              <h2>{i.title}</h2>
              <p>{i.description}</p>
              {i.event && <p><strong>What happened:</strong> {i.event}</p>}{i.meaning && <p><strong>Why it matters:</strong> {i.meaning}</p>}
              <p className="oa-muted">Actual event date: {i.eventDate || "unknown"}<br />Saved {date(i.createdAt)}</p>
              <blockquote>{i.quote}</blockquote>
              {momentSource(i)?.audioFile && <PassageAudio source={momentSource(i)!} start={passageStart(momentSource(i)!, i.quote)} />}
              <div className="oa-actions">
                {sourceButton(i.sourceId, "Relive this moment", i.sourceVersion)}
                <button className="oa-text" onClick={() => setModal(i)}>
                  Edit
                </button>
              </div>
            </article>
          ))}
        </div>
        {!rows.length &&
          empty(
            "Make space for a real achievement.",
            "Confirm an achievement found in a journal, or add one in your own words. Your wall starts with your history.",
          )}
      </>
    );

}
