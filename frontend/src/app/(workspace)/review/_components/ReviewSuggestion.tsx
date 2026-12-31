"use client";

import { useState, type Ref } from "react";
import { CaptureOrigin } from "@/shared/components/CaptureOrigin";
import { PassageAudio } from "@/shared/components/PassageAudio";
import { call, type Item } from "@/shared/lib/organizer-client";
import { labels } from "@/shared/workspace/presentation";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";
import styles from "./review.module.css";

const passagePreviewLength = 300;

export function needsReviewEdit(item: Item) {
  return item.kind === "context" || item.kind === "task";
}

type Props = { item: Item; titleRef: Ref<HTMLHeadingElement>; multiSelecting: boolean };

export function ReviewSuggestion({ item, titleRef, multiSelecting }: Props) {
  const { act, busy, error, setModal, sourceButton, sourceById, state } = useWorkspaceContext();
  const [showFullQuote, setShowFullQuote] = useState(false);
  const [decisionFailed, setDecisionFailed] = useState(false);
  const source = sourceById(item.sourceId);
  const existingTopics = (state?.topics || []).filter((topic) => item.topicIds?.includes(topic.id));
  const newTopics = item.proposedTopics || [];
  const needsEdit = needsReviewEdit(item);
  const primaryEdit = needsEdit || newTopics.length > 0;
  const quote = item.quote || "";
  const longQuote = quote.length > passagePreviewLength;
  const start = item.start;
  const hasStart = start !== undefined && Number.isFinite(start) && start >= 0;

  async function decide(status: "confirmed" | "dismissed") {
    setDecisionFailed(false);
    const saved = await act(
      () => call(`items/${item.id}`, "PATCH", { status }),
      status === "confirmed" ? "Suggestion accepted." : "Suggestion dismissed.",
    );
    setDecisionFailed(!saved);
  }

  return (
    <>
      <div className={styles.reading}>
        <div className={styles.kind}>{labels[item.kind]}</div>
        <h2 id="review-suggestion-title" ref={titleRef} tabIndex={-1}>{item.title}</h2>
        {item.description && <p className={styles.description}>{item.description}</p>}

        {(quote || source) && (
          <div className={styles.evidence}>
            <h3>{quote ? "Original passage" : "Source"}</h3>
            {quote && (
              <blockquote id="review-passage">
                {longQuote && !showFullQuote ? `${quote.slice(0, passagePreviewLength).trimEnd()}…` : quote}
              </blockquote>
            )}
            {(longQuote || source) && (
              <div className={styles.sourceActions}>
                {longQuote && (
                  <button className="oa-text" aria-controls="review-passage" aria-expanded={showFullQuote}
                    onClick={() => setShowFullQuote(!showFullQuote)}>
                    {showFullQuote ? "Show shorter passage" : "Read full passage"}
                  </button>
                )}
                {source && sourceButton(source.id, source.title, item.sourceVersion)}
              </div>
            )}
            {source?.audioFile && (
              <PassageAudio
                source={source}
                start={start}
                caption={hasStart ? `Recording at ${Math.floor(start / 60)}:${String(Math.floor(start % 60)).padStart(2, "0")}` : "Original recording"}
                aria-label={`Original recording for ${source.title}`}
              />
            )}
          </div>
        )}

        {(existingTopics.length > 0 || newTopics.length > 0 || item.topicPlacementReason) && (
          <details className={styles.disclosure}>
            <summary>Suggested topics{newTopics.length > 0 ? ` · ${newTopics.length} new` : ""}</summary>
            {existingTopics.length > 0 && <p>Existing topics: {existingTopics.map((topic) => topic.title).join(", ")}</p>}
            {newTopics.length > 0 && <p>New topics: {newTopics.map((topic) => topic.title).join(", ")}</p>}
            {item.topicPlacementReason && <p>{item.topicPlacementReason}</p>}
          </details>
        )}
        <CaptureOrigin provenance={item.provenance} />
      </div>

      <footer className={multiSelecting ? styles.editOnly : styles.decision}>
        {decisionFailed && error && <p className="oa-warning">{error}</p>}
        {needsEdit && <p>{item.kind === "task" ? "Choose a project or idea before accepting this task." : "Choose a category and add context before accepting."}</p>}
        <div className={styles.actions}>
          {!multiSelecting && !needsEdit && (
            <button className={primaryEdit ? undefined : "oa-primary"} disabled={busy} onClick={() => void decide("confirmed")}>
              {newTopics.length ? "Accept thought only" : "Accept"}
            </button>
          )}
          <button className={primaryEdit ? "oa-primary" : undefined} disabled={busy} onClick={() => setModal(item)}>
            Edit &amp; accept
          </button>
          {!multiSelecting && (
            <button className={styles.dismiss} disabled={busy} onClick={() => void decide("dismissed")}>Dismiss</button>
          )}
        </div>
      </footer>
    </>
  );
}
