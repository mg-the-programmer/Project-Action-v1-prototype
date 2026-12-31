"use client";

import { PassageAudio } from "@/shared/components/PassageAudio";
import { call, type Connection } from "@/shared/lib/organizer-client";
import { passageStart } from "@/shared/types/organizer";
import { labels, date, statusLabel } from "../presentation";
import { useWorkspaceContext } from "../WorkspaceContext";

export function ConnectionCard({ l }: { l: Connection }) {
  const { act, busy, confirmed, go, setError, setIgnore, sourceButton, sourceById, state } = useWorkspaceContext();

    const fromItem = state!.items.find((item) => item.id === l.from), toItem = state!.items.find((item) => item.id === l.to);
    const from = sourceById(l.from) || sourceById(fromItem?.sourceId);
    const toOriginal = sourceById(l.to) || sourceById(toItem?.sourceId);
    const version = l.toVersion || toItem?.sourceVersion;
    const snapshot = toOriginal?.versions?.find((entry) => entry.version === version);
    const to = toOriginal && snapshot ? { ...toOriginal, text: snapshot.text, segments: snapshot.segments } : toOriginal;
    const start = to && l.toQuote ? passageStart(to, l.toQuote) : undefined;
    return (
      <article className="oa-recall" key={l.id}>
        <div className="oa-eyebrow">
          ✦{" "}
          {l.status === "confirmed"
            ? "A connection you kept"
            : "Your buddy · possible connection"}
        </div>
        <h3>
          {to?.title || confirmed.find((i) => i.id === l.to)?.title || l.label}
        </h3>
        <p>{l.reason}</p>
        {l.toQuote && <blockquote>{l.toQuote}</blockquote>}
        {to?.audioFile && (
          <div>
            <p className="oa-muted">
              {start !== undefined
                ? "Listen from this moment"
                : "Listen to the original journal"}
            </p>
            <PassageAudio source={to} start={start} />
          </div>
        )}
        <div className="oa-actions">
          {sourceButton(to?.id || toItem?.id, "Revisit this moment", version)}
          {to && <button disabled={busy} onClick={async () => {
            const thread = state!.threads.find((entry) => entry.id === from?.threadId);
            if (thread?.busy) { setError("Wait for this reflection to finish organizing before adding a follow-up."); return; }
            if (thread?.status === "finished" && !(await act(() => call(`threads/${thread.id}/reopen`, "POST", {}), "Reflection reopened; approved work is kept."))) return;
            go("NewJournal", "", thread?.id || "", undefined, to.id);
          }}>Add a journal from this reminder</button>}
          {l.status !== "confirmed" && (
            <button
              disabled={busy}
              onClick={() =>
                void act(
                  () => call(`links/${l.id}`, "PATCH", { status: "confirmed" }),
                  "Connection kept.",
                )
              }
            >
              Keep connection
            </button>
          )}
          <button className="oa-text" onClick={() => setIgnore(l)}>
            Mark irrelevant
          </button>
        </div>
        <details>
          <summary>What reminded me of this?</summary>
          <p>{l.label}</p>
          {l.fromQuote && <blockquote>{l.fromQuote}</blockquote>}
          {sourceButton(from?.id || fromItem?.id, from ? "Read this journal" : "Inspect the saved statement", l.fromVersion || fromItem?.sourceVersion)}
        </details>
      </article>
    );

}
