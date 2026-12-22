"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Source } from "@/shared/types/organizer";
import { SketchIcon } from "./investigation-prototype.shared";

// Keep the complete source in its own reader; extracted thoughts are never its replacement.
export function JournalOriginal({ source, initialQuery, close, explore }: { source: Source; initialQuery: string; close: () => void; explore: (quote: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(initialQuery);
  const [page, setPage] = useState(0);
  const [selection, setSelection] = useState("");
  const content = useRef<HTMLDivElement>(null);
  const passages = useMemo(() => {
    // Slice on sentence/whitespace boundaries, retaining every original character in order.
    const chunks: { text: string; start: number; end: number; index: number }[] = [];
    let cursor = 0;
    while (cursor < source.text.length) {
      let end = Math.min(cursor + 1050, source.text.length);
      if (end < source.text.length) {
        const sentence = source.text.lastIndexOf(". ", end);
        const space = source.text.lastIndexOf(" ", end);
        if (sentence > cursor + 450) end = sentence + 2;
        else if (space > cursor) end = space + 1;
      }
      chunks.push({ text: source.text.slice(cursor, end), start: cursor, end, index: chunks.length }); cursor = end;
    }
    return chunks;
  }, [source.text]);
  // Search the complete text before choosing a page, including phrases across page boundaries.
  const pattern = query.trim().split(/\s+/u).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+");
  const matching = useMemo(() => {
    if (!pattern) return passages;
    const pages = new Map<number, typeof passages[number]>();
    for (const match of source.text.matchAll(new RegExp(pattern, "giu"))) {
      const passage = passages.find((entry) => entry.start <= match.index && entry.end > match.index);
      if (!passage) continue;
      const end = Math.max(pages.get(passage.index)?.end || passage.end, match.index + match[0].length);
      pages.set(passage.index, { ...passage, end, text: source.text.slice(passage.start, end) });
    }
    return [...pages.values()];
  }, [pattern, passages, source.text]);
  const currentPage = Math.min(page, Math.max(0, matching.length - 1));
  const current = matching[currentPage];
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.showModal();
    search.current?.focus({ preventScroll: true });
    return () => { document.body.style.overflow = previousOverflow; previous?.focus({ preventScroll: true }); };
  }, []);
  function selectedWords() {
    const range = window.getSelection();
    if (range?.rangeCount && content.current?.contains(range.getRangeAt(0).commonAncestorContainer)) setSelection(range.toString());
  }
  function highlight(text: string) {
    if (!pattern) return text;
    const parts = []; let cursor = 0;
    for (const match of text.matchAll(new RegExp(pattern, "giu"))) { parts.push(text.slice(cursor, match.index), <mark key={match.index}>{match[0]}</mark>); cursor = match.index + match[0].length; }
    parts.push(text.slice(cursor)); return parts;
  }
  return <dialog ref={dialog} className="ji-original-dialog" aria-labelledby="ji-reader-title" onCancel={(event) => { event.preventDefault(); close(); }} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div className="ji-reader-shell">
      <header><div><span className="ji-eyebrow">COMPLETE ORIGINAL · UNEDITED</span><h2 id="ji-reader-title">{source.title}</h2></div><button type="button" className="ji-button" onClick={close} aria-label="Close original journal"><SketchIcon name="close" size={19}/></button></header>
      {source.audioFile && <div className="ji-reader-audio"><label htmlFor="ji-original-audio">Your original recording</label><audio id="ji-original-audio" controls preload="metadata" src={`/api/sources/${source.id}/audio`}/></div>}
      <label className="ji-reader-search">Find in the complete journal<input ref={search} type="search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); setSelection(""); }} placeholder="Search English or Tamil words…"/></label>
      <div className="ji-reader-pagination"><button className="ji-link" type="button" disabled={currentPage === 0} onClick={() => { setPage(currentPage - 1); setSelection(""); }}>← Previous</button><span role="status">{query.trim() ? `${matching.length} matching passages` : `${passages.length} passages`} · {current ? `${currentPage + 1} / ${matching.length}` : "0"}</span><button className="ji-link" type="button" disabled={currentPage >= matching.length - 1} onClick={() => { setPage(currentPage + 1); setSelection(""); }}>Next →</button></div>
      <div className="ji-reader-text" ref={content} tabIndex={0} onPointerUp={selectedWords} onKeyUp={selectedWords} key={`${current?.index}:${query}`}>
        {current ? <><span className="ji-eyebrow">PASSAGE {current.index + 1} OF {passages.length}</span><p>{highlight(current.text)}</p></> : <p>No passages match. Try another word or clear the search.</p>}
      </div>
      <footer><p>{selection ? "Use the words you selected." : "You can explore any passage, including thoughts that haven't been categorized."}</p><button type="button" className="ji-button ji-button-primary" disabled={!current} onClick={() => { if (current) explore(selection.trim() && source.text.includes(selection.trim()) ? selection.trim() : current.text); }}>Explore {selection ? "selected words" : "this passage"}<SketchIcon name="arrow" size={17}/></button></footer>
    </div>
  </dialog>;
}
