"use client";

import { useEffect, useRef, useState } from "react";
import { call } from "@/shared/lib/organizer-client";
import type { Source } from "@/shared/types/organizer";
import { labels } from "@/shared/workspace/presentation";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";
import { ReviewQueue, type RecordingGroup } from "./ReviewQueue";
import { needsReviewEdit, ReviewSuggestion } from "./ReviewSuggestion";
import styles from "./review.module.css";

export function ReviewView() {
  const { act, busy, filter, go, manual, modal, proposals, selected, setFilter, state } = useWorkspaceContext();
  const [selection, setSelection] = useState({ scope: selected, id: "", index: 0 });
  const [checked, setChecked] = useState<Set<string> | null>(null);
  const [queueOpen, setQueueOpen] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const focusPickedSuggestion = useRef(false);
  const previousId = useRef<string | undefined>(undefined);

  const workspace = state!;
  const batch = workspace.batches.find((entry) => entry.id === selected);
  const thread = workspace.threads.find((entry) => entry.id === selected);
  const scope = selected
    ? new Set(workspace.sources
        .filter((source) => batch?.sourceIds.includes(source.id) || (thread && source.threadId === thread.id))
        .map((source) => source.id))
    : null;
  const inScope = (sourceId?: string) => !scope || (sourceId !== undefined && scope.has(sourceId));
  const pending = proposals.filter((item) => inScope(item.sourceId));
  const sourceById = new Map(workspace.sources.map((source) => [source.id, source]));
  const categoryCounts = new Map<string, number>();
  const groups = new Map<Source | undefined, RecordingGroup>();
  for (const suggestion of pending) {
    categoryCounts.set(suggestion.kind, (categoryCounts.get(suggestion.kind) || 0) + 1);
    if (filter !== "all" && suggestion.kind !== filter) continue;
    const source = sourceById.get(suggestion.sourceId ?? "");
    const group = groups.get(source);
    if (group) group.items.push(suggestion);
    else groups.set(source, { source, items: [suggestion] });
  }
  const recordingGroups = [...workspace.sources, undefined].flatMap((source) => {
    const group = groups.get(source);
    return group ? [group] : [];
  });
  const rows = recordingGroups.flatMap((group) => group.items);
  const selectedIndex = selection.scope === selected ? rows.findIndex((item) => item.id === selection.id) : -1;
  const index = selectedIndex >= 0 ? selectedIndex : Math.min(selection.scope === selected ? selection.index : 0, rows.length - 1);
  const item = rows[index];
  const currentSource = sourceById.get(item?.sourceId ?? "");

  // Keep the current position when a decision removes an item from the queue.
  if (selection.scope !== selected) {
    setChecked(null);
    setSelection({ scope: selected, id: item?.id ?? "", index: 0 });
  } else if (item && (selection.id !== item.id || selection.index !== index)) {
    setSelection({ scope: selected, id: item.id, index });
  }

  useEffect(() => {
    if (modal) return;
    const focus = document.activeElement;
    if (focusPickedSuggestion.current || (previousId.current && previousId.current !== item?.id &&
      (focus === document.body || cardRef.current?.contains(focus)))) {
      titleRef.current?.focus();
    }
    focusPickedSuggestion.current = false;
    previousId.current = item?.id;
  }, [item?.id, modal]);

  const dismissed = workspace.items.filter((entry) => entry.status === "dismissed" && inScope(entry.sourceId));
  const ignored = workspace.sources.filter((source) => source.reviewIgnored && inScope(source.id));
  const checkedItems = checked ? rows.filter((entry) => checked.has(entry.id)) : [];
  const checkedCount = checkedItems.length;
  const requiresEdit = checkedItems.some(needsReviewEdit);
  const pickerOpen = queueOpen || checked !== null;

  function openSuggestion(id: string, moveFocus = false) {
    focusPickedSuggestion.current = moveFocus;
    setSelection({ scope: selected, id, index: rows.findIndex((entry) => entry.id === id) });
    if (checked === null) setQueueOpen(false);
  }

  function changeFilter(category: string) {
    setSelection({ scope: selected, id: "", index: 0 });
    if (checked) setChecked(new Set());
    setFilter(category);
  }

  function checkItems(ids: string[], isChecked: boolean) {
    setChecked((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (isChecked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  async function decideChecked(status: "confirmed" | "dismissed") {
    const saved = await act(
      () => call("items/review", "POST", { itemIds: checkedItems.map((entry) => entry.id), status }),
      `${checkedCount} ${checkedCount === 1 ? "suggestion" : "suggestions"} ${status === "confirmed" ? "accepted" : "dismissed"}.`,
    );
    if (saved) setChecked(new Set());
  }

  async function setIgnored(source: Source, ignore: boolean) {
    const label = source.audioFile ? "Recording" : "Source";
    const saved = await act(
      () => call(`sources/${source.id}/review`, "PATCH", { ignored: ignore }),
      ignore ? `${label} moved to Ignored recordings and notes.` : `${label} restored to the review inbox.`,
    );
    if (saved && ignore && checked) {
      checkItems(rows.filter((entry) => entry.sourceId === source.id).map((entry) => entry.id), false);
    }
  }

  return (
    <div className={styles.inbox}>
      <header className={styles.header}>
        <div>
          <h1>Review inbox</h1>
          <p>{pending.length} {pending.length === 1 ? "suggestion" : "suggestions"} to review</p>
        </div>
        <button disabled={busy} onClick={() => manual("idea")}>Add your own thought</button>
      </header>

      {selected && (
        <div className={styles.scope}>
          <span>{thread?.title || batch?.title || "Selected sources"}</span>
          <button className="oa-text" onClick={() => go("Review")}>Show full inbox</button>
        </div>
      )}
      {thread?.busy && (
        <div role="status" className="oa-warning">
          Suggestions will appear here when your reflection finishes processing.
        </div>
      )}

      <div className={styles.board}>
        <button type="button" className={styles.pickerToggle}
          aria-controls="review-queue" aria-expanded={pickerOpen} disabled={checked !== null}
          onClick={() => setQueueOpen(!queueOpen)}>
          {pickerOpen ? "Hide suggestion picker" : "Find a suggestion"}
        </button>
        <aside id="review-queue" className={`${styles.queue} ${pickerOpen ? "" : styles.queueClosed}`} aria-label="Pending suggestions">
          <div className={styles.queueControls}>
            <div className={styles.filter}>
              <label htmlFor="review-category">Category</label>
              <select id="review-category" value={filter} disabled={busy} onChange={(event) => changeFilter(event.currentTarget.value)}>
                <option value="all">All suggestions ({pending.length})</option>
                {filter !== "all" && !categoryCounts.has(filter) && (
                  <option value={filter}>{labels[filter]} (0)</option>
                )}
                {Array.from(categoryCounts, ([kind, count]) => (
                  <option key={kind} value={kind}>{labels[kind]} ({count})</option>
                ))}
              </select>
            </div>
            {(item || checked) && (
              <button className={styles.selectMode} aria-pressed={!!checked} disabled={busy}
                onClick={() => setChecked(checked ? null : new Set())}>
                Multi-select
              </button>
            )}
          </div>

          {item && (
            <ReviewQueue
              groups={recordingGroups}
              currentId={item.id}
              busy={busy}
              checked={checked}
              onOpen={openSuggestion}
              onCheck={checkItems}
            />
          )}
          {checked && item && (
            <div className={styles.batchActions}>
              <p role="status">{checkedCount} selected</p>
              <div>
                <button className="oa-primary" disabled={busy || !checkedCount || requiresEdit} onClick={() => void decideChecked("confirmed")}>
                  Accept selected
                </button>
                <button disabled={busy || !checkedCount} onClick={() => void decideChecked("dismissed")}>
                  Dismiss selected
                </button>
              </div>
              {requiresEdit && <p>Open tasks and suggestions that need context to edit and accept them individually.</p>}
              {!requiresEdit && checkedItems.some((entry) => entry.proposedTopics?.length) && (
                <p>To add a proposed topic, open its suggestion and choose Edit &amp; accept.</p>
              )}
            </div>
          )}
        </aside>

        {item ? (
          <article className={styles.card} ref={cardRef} aria-labelledby="review-suggestion-title">
            <nav className={styles.suggestionNavigation} aria-label="Browse suggestions">
              <button type="button" disabled={busy || index === 0} onClick={() => openSuggestion(rows[index - 1].id)}>
                Previous
              </button>
              <span aria-live="polite">{index + 1} of {rows.length}</span>
              <button type="button" disabled={busy || index === rows.length - 1} onClick={() => openSuggestion(rows[index + 1].id)}>
                Next
              </button>
            </nav>
            {currentSource && (
              <header className={styles.recordingHeader}>
                <strong>{currentSource.title}</strong>
                <button disabled={busy} onClick={() => void setIgnored(currentSource, true)}>
                  {currentSource.audioFile ? "Ignore recording" : "Ignore source"}
                </button>
              </header>
            )}
            <ReviewSuggestion key={item.id} item={item} titleRef={titleRef} multiSelecting={checked !== null} />
          </article>
        ) : (
          <section className={styles.empty}>
            <h2 tabIndex={-1} ref={titleRef}>{pending.length ? "No suggestions in this category" : "You’re all caught up"}</h2>
            {pending.length > 0 ? (
              <button onClick={() => changeFilter("all")}>Show all suggestions</button>
            ) : <p>New suggestions will appear here when they’re ready to review.</p>}
          </section>
        )}
      </div>

      {ignored.length > 0 && (
        <details className={styles.secondary}>
          <summary>Ignored recordings and notes ({ignored.length})</summary>
          {ignored.map((source) => (
            <div className="oa-source-row" key={source.id}>
              <button className="oa-text" onClick={() => go("Library", source.id)}>{source.title}</button>
              <button disabled={busy} aria-label={`Restore ${source.title} to inbox`} onClick={() => void setIgnored(source, false)}>
                Restore to inbox
              </button>
            </div>
          ))}
        </details>
      )}
      <details className={styles.secondary}>
        <summary>Add a thought from a source</summary>
        {workspace.sources
          .filter((source) => source.text && inScope(source.id) && (!source.threadId ||
            workspace.threads.some((entry) => entry.id === source.threadId && entry.status === "finished")))
          .reverse()
          .map((source) => (
            <div className="oa-source-row" key={source.id}>
              <button className="oa-text" onClick={() => go("Library", source.id)}>{source.title}</button>
              <button disabled={busy} onClick={() => manual("idea", source)}>Add sourced thought</button>
            </div>
          ))}
      </details>
      <details className={styles.secondary}>
        <summary>Dismissed suggestions ({dismissed.length})</summary>
        {dismissed.length > 0 ? (
          <ul>{dismissed.map((entry) => <li key={entry.id}>{entry.title}</li>)}</ul>
        ) : <p>No dismissed suggestions yet.</p>}
      </details>
    </div>
  );
}
