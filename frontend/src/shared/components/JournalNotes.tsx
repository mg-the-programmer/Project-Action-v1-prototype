"use client";

import { useRef, useState } from "react";
import { call, type Source } from "@/shared/lib/organizer-client";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";
import { date } from "@/shared/workspace/presentation";
import { CaptureOrigin } from "./CaptureOrigin";

export function JournalNotes({ source }: { source: Source }) {
  const { act, busy } = useWorkspaceContext();
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const capture = useRef<{ key: string; text: string } | null>(null);
  const notes = source.additionalNotes || [];

  return <section className="jp-panel jp-notes" aria-label="Additional notes">
    <div className="jp-panel-heading"><h2>Additional notes</h2><span className="jp-count">{notes.length}</span></div>
    <p className="jp-panel-description">A new thought, a correction, or something to come back to. Your original words stay preserved.</p>
    <form onSubmit={(event) => {
      event.preventDefault();
      const text = draft.trim();
      if (!text || busy) return;
      if (!capture.current || capture.current.text !== text) capture.current = { key: crypto.randomUUID(), text };
      const key = capture.current.key;
      void act(() => call(`sources/${source.id}/notes`, "POST", { text, captureKey: key }), "Note saved.").then((ok) => {
        if (ok) { setDraft(""); capture.current = null; }
      });
    }}>
      <label>Your note<textarea value={draft} onChange={(event) => setDraft(event.target.value)} rows={3} maxLength={20000} disabled={busy} placeholder="What would you add to this reflection?" /></label>
      <div className="jp-note-footer"><small>Saved to this journal</small><button className="oa-primary" disabled={busy || !draft.trim()}>＋ Add note</button></div>
    </form>
    {notes.map((note) => <article className="jp-saved-note" key={note.id}>
      <div><small>{note.provenance?.client === "codex" ? "From Codex" : "Your note"} · {date(note.at)}</small>{editing !== note.id && <button className="oa-text" disabled={busy} onClick={() => { setEditing(note.id); setEditText(note.text); }}>Edit note</button>}</div>
      {editing === note.id ? <form onSubmit={(event) => {
        event.preventDefault();
        if (!editText.trim() || busy) return;
        void act(() => call(`sources/${source.id}/notes/${note.id}`, "PATCH", { text: editText.trim() }), "Note updated.").then((ok) => { if (ok) setEditing(null); });
      }}><label>Edit your note<textarea autoFocus value={editText} onChange={(event) => setEditText(event.target.value)} rows={3} maxLength={20000} disabled={busy} /></label><button disabled={busy || !editText.trim()}>Save note</button><button type="button" disabled={busy} onClick={() => setEditing(null)}>Cancel</button></form> : <p>{note.text}</p>}
      <CaptureOrigin provenance={note.provenance} />
    </article>)}
  </section>;
}
