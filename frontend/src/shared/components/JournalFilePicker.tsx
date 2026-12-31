"use client";

import { useEffect, useRef, useState } from "react";
import { formatFileSize } from "@/shared/workspace/presentation";
import styles from "./journal-file-picker.module.css";

type SelectedFile = { file: File; id: number };

export function JournalFilePicker({ label, describedBy, disabled, required, showDetails, onCountChange }: {
  label: string;
  describedBy: string;
  disabled: boolean;
  required?: boolean;
  showDetails?: boolean;
  onCountChange?: (count: number) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [selectedFiles, setSelectedFiles] = useState<SelectedFile[]>([]);

  useEffect(() => {
    const form = fileInput.current?.form;
    function resetSelection() {
      setSelectedFiles([]);
      onCountChange?.(0);
    }
    form?.addEventListener("reset", resetSelection);
    return () => form?.removeEventListener("reset", resetSelection);
  }, [onCountChange]);

  function updateSelection(files: SelectedFile[]) {
    setSelectedFiles(files);
    onCountChange?.(files.length);
  }

  function removeFile(id: number, button: HTMLButtonElement) {
    const input = fileInput.current;
    if (!input) return;

    const remaining = selectedFiles.filter((entry) => entry.id !== id);
    const transfer = new DataTransfer();
    for (const { file } of remaining) transfer.items.add(file);
    input.files = transfer.files;
    updateSelection(remaining);

    const row = button.closest("li");
    const neighbor = row?.nextElementSibling ?? row?.previousElementSibling;
    const nextFocus = neighbor?.querySelector("button") ?? input;
    nextFocus.focus();
  }

  return (
    <>
      <label>
        {label}
        <input
          ref={fileInput}
          type="file"
          name="files"
          multiple
          required={required}
          disabled={disabled}
          onChange={(event) =>
            updateSelection(Array.from(event.currentTarget.files ?? [], (file, id) => ({ file, id })))
          }
          accept=".txt,.md,.json,.m4a,.mp3,.mp4,.wav,.webm,.ogg,.flac"
          aria-describedby={describedBy}
        />
      </label>
      {selectedFiles.length > 0 && (
        <ul className={styles.selectedFiles} role="list" aria-label="Selected journal files">
          {selectedFiles.map(({ file, id }) => (
            <li key={id}>
              <div className={styles.fileRow}>
                <div className={styles.fileName}>
                  <span>{file.name}</span>
                  {showDetails && <small className="oa-muted">{formatFileSize(file.size)}</small>}
                </div>
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={`Remove ${file.name}`}
                  onClick={(event) => removeFile(id, event.currentTarget)}
                >
                  Remove
                </button>
              </div>
              {showDetails && /\.(m4a|mp3|mp4|wav|webm|ogg|flac)$/i.test(file.name) && (
                <LocalAudioPreview file={file} />
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function LocalAudioPreview({ file }: { file: File }) {
  const [url, setUrl] = useState<string>();

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return <audio aria-label={`Preview ${file.name}`} controls preload="none" src={url} />;
}
