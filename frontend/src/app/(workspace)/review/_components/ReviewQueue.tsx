import type { Item, Source } from "@/shared/types/organizer";
import { labels } from "@/shared/workspace/presentation";
import styles from "./review.module.css";

export type RecordingGroup = { source?: Source; items: Item[] };

type QueueProps = {
  groups: RecordingGroup[];
  currentId: string;
  busy: boolean;
  checked: ReadonlySet<string> | null;
  onOpen: (id: string, moveFocus?: boolean) => void;
  onCheck: (ids: string[], checked: boolean) => void;
};

export function ReviewQueue({ groups, currentId, busy, checked, onOpen, onCheck }: QueueProps) {
  return (
    <>
      <div className={checked ? styles.selectionQueue : styles.queueList}>
        {groups.map(({ source, items }) => {
          const title = source?.title || "Other suggestions";
          const active = items.some((item) => item.id === currentId);
          const numChecked = checked ? items.filter((item) => checked.has(item.id)).length : 0;
          return (
            <details className={styles.recordingGroup} key={source?.id ?? ""} open={active}>
              <summary>
                <strong>{title}</strong>
                <span>{items.length}</span>
              </summary>
              {checked && items.length > 1 && (
                <label className={styles.groupCheck}>
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={numChecked === items.length}
                    ref={(input) => {
                      if (input) input.indeterminate = numChecked > 0 && numChecked < items.length;
                    }}
                    onChange={(event) => onCheck(items.map((item) => item.id), event.currentTarget.checked)}
                    aria-label={`Select all shown for ${title}`}
                  />
                  Select group
                </label>
              )}
              <ul>
                {items.map((item) => (
                  <li className={styles.queueRow} key={item.id}>
                    {checked && (
                      <label className={styles.rowCheck}>
                        <input
                          type="checkbox"
                          aria-label={`Select ${item.title}`}
                          checked={checked.has(item.id)}
                          disabled={busy}
                          onChange={(event) => onCheck([item.id], event.currentTarget.checked)}
                        />
                      </label>
                    )}
                    <button
                      aria-current={item.id === currentId ? "true" : undefined}
                      disabled={busy}
                      onClick={() => onOpen(item.id)}
                    >
                      <strong>{item.title}</strong>
                      <span>{labels[item.kind]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
      {!checked && (
        <div className={styles.mobilePicker}>
          <label htmlFor="review-queue-picker">Suggestion</label>
          <select id="review-queue-picker" value={currentId} disabled={busy} onChange={(event) => onOpen(event.currentTarget.value, true)}>
            {groups.map(({ source, items }) => (
              <optgroup key={source?.id ?? ""} label={source?.title || "Other suggestions"}>
                {items.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
      )}
    </>
  );
}
