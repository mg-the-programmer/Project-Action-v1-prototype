"use client";

import { PassageAudio } from "@/shared/components/PassageAudio";
import { call } from "@/shared/lib/organizer-client";
import { labels } from "@/shared/workspace/presentation";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";
import { CaptureOrigin } from "@/shared/components/CaptureOrigin";

export function ReviewView() {
  const { act, busy, empty, filter, go, heading, manual, proposals, selected, setFilter, setModal, setSelected, sourceButton, sourceById, state } = useWorkspaceContext();

    const batch = state!.batches.find((b) => b.id === selected),
      thread = state!.threads.find((t) => t.id === selected);
    const scope = selected
      ? state!.sources
          .filter(
            (s) =>
              batch?.sourceIds.includes(s.id) ||
              (s.threadId === thread?.id && !!thread),
          )
          .map((s) => s.id)
      : null;
    const rows = proposals.filter(
      (i) =>
        (!scope || scope.includes(i.sourceId || "")) &&
        (filter === "all" || i.kind === filter),
    );
    return (
      <>
        {heading(
          "Choose what these thoughts become.",
          "Edit the English wording and placement. Keep the original passage attached.",
          <button
            onClick={() => {
              setSelected("");
              manual("idea");
            }}
          >
            ＋ Add your own thought
          </button>,
        )}
        {thread?.busy && (
          <p className="oa-warning">
            Your finished reflection is being organized. Suggestions will appear
            here.
          </p>
        )}
        <div className="oa-tabs">
          <button
            className={filter === "all" ? "selected" : ""}
            onClick={() => setFilter("all")}
          >
            All suggestions
          </button>
          {[
            "project",
            "idea",
            "learning",
            "question",
            "example",
            "belief",
            "task",
            "context",
          ].map((k) => (
            <button
              key={k}
              className={filter === k ? "selected" : ""}
              onClick={() => setFilter(k)}
            >
              {labels[k]}
            </button>
          ))}
        </div>
        {rows.length
          ? rows.map((i) => (
              <article key={i.id} className="oa-review-card">
                <span className="oa-badge">{labels[i.kind]}</span>
                <h2>{i.title}</h2>
                {i.topicPlacementReason && <p className="oa-muted">Suggested placement: {i.topicPlacementReason}</p>}
                {!!i.topicIds?.length && <p>Existing topics: {i.topicIds.map(id=>state!.topics?.find(topic=>topic.id===id)?.title).filter(Boolean).join(" · ")}</p>}
                {!!i.proposedTopics?.length && <p>Proposed new topics: {i.proposedTopics.map(topic=>topic.title).join(" · ")} — review before saving.</p>}
                <p>{i.description}</p>
                <CaptureOrigin provenance={i.provenance} />
                <blockquote>{i.quote}</blockquote>
                <div className="oa-actions">
                  {sourceButton(i.sourceId)}
                  {sourceById(i.sourceId)?.audioFile && i.start !== undefined && Number.isFinite(i.start) && i.start >= 0 && (
                    <span className="oa-muted">Starts at {Math.floor(i.start / 60)}:{String(Math.floor(i.start % 60)).padStart(2, "0")}</span>
                  )}
                </div>
                {sourceById(i.sourceId)?.audioFile && (
                  <PassageAudio source={sourceById(i.sourceId)!} start={i.start} />
                )}
                <div className="oa-actions">
                  <button className="oa-primary" onClick={() => setModal(i)}>
                    Edit & keep
                  </button>
                  {i.kind !== "context" && i.kind !== "task" && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        void act(
                          () =>
                            call(`items/${i.id}`, "PATCH", {
                              status: "confirmed",
                            }),
                          "Thought kept. It is now in your workspace.",
                        )
                      }
                    >
                      Keep as {labels[i.kind].toLowerCase()}
                    </button>
                  )}
                  <button
                    onClick={() =>
                      void act(
                        () =>
                          call(`items/${i.id}`, "PATCH", {
                            status: "dismissed",
                          }),
                        "Suggestion dismissed. It will stay reviewed after reanalysis.",
                      )
                    }
                  >
                    Dismiss
                  </button>
                </div>
              </article>
            ))
          : empty(
              "Nothing waiting in this view.",
              "Reviewed thoughts stay in their collections. You can add a structure manually from a finished journal.",
            )}
        <section>
          <h2>Organize a source yourself</h2>
          {state!.sources
            .filter(
              (s) =>
                s.text &&
                (!scope || scope.includes(s.id)) &&
                (!s.threadId ||
                  state!.threads.find((t) => t.id === s.threadId)?.status ===
                    "finished"),
            )
            .slice()
            .reverse()
            .map((s) => (
              <div className="oa-source-row" key={s.id}>
                <button className="oa-text" onClick={() => go("Library", s.id)}>
                  {s.title}
                </button>
                <button onClick={() => manual("idea", s)}>
                  Add sourced thought
                </button>
              </div>
            ))}
        </section>
        <details>
          <summary>
            Reviewed suggestions ·{" "}
            {state!.items.filter((i) => i.status === "dismissed").length}{" "}
            dismissed
          </summary>
          {state!.items
            .filter((i) => i.status === "dismissed")
            .map((i) => (
              <p key={i.id}>{i.title} · dismissed</p>
            ))}
        </details>
      </>
    );

}
