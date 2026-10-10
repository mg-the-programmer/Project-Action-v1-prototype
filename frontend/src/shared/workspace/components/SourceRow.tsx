"use client";

import { call, type Source } from "@/shared/lib/organizer-client";
import { passageStart } from "@/shared/types/organizer";
import { labels, date, statusLabel, audio } from "../presentation";
import { useWorkspaceContext } from "../WorkspaceContext";

export function SourceRow({ s }: { s: Source }) {
  const { act, busy, go } = useWorkspaceContext();

    return (
      <article key={s.id} className="oa-source-row">
        <button className="oa-text" onClick={() => go("Library", s.id)}>
          <strong>{s.title}</strong>
          <small>
            {s.type === "note" ? "Note" : "Journal"} · {date(s.createdAt)}
          </small>
        </button>
        <span className={"oa-badge " + (s.status === "failed" ? "warn" : "")}>
          {statusLabel(s.status)}
        </span>
        {s.status === "failed" && (
          <button
            disabled={busy}
            onClick={() =>
              void act(
                () => call(`sources/${s.id}/retry`, "POST", {}),
                "Retry queued.",
              )
            }
          >
            Retry
          </button>
        )}
      </article>
    );

}
