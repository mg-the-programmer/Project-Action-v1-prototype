"use client";

import { useRef, useState } from "react";
import { passageStart } from "@/shared/types/organizer";
import type { Source } from "@/shared/lib/organizer-client";

export function SourceEvidence({ source, version, chooseVersion, clip, canClip = false }: { source: Source; version?: number; chooseVersion: (version: number) => void; clip?: (quote: string) => void; canClip?: boolean }) {
  const [quote, setQuote] = useState("");
  const original = useRef<HTMLDivElement>(null);
  const currentVersion = source.sourceVersion || 1;
  const snapshot = version && version !== currentVersion ? source.versions?.find((entry) => entry.version === version) : undefined;
  const unavailable = !!version && version !== currentVersion && !snapshot;
  const text = unavailable ? "This source version is unavailable." : snapshot?.text ?? source.text;
  const selectedVersion = snapshot?.version || currentVersion;
  const start = quote && !snapshot ? passageStart(source, quote) : undefined;
  function selection() {
    const selected = window.getSelection();
    if (selected?.rangeCount && original.current?.contains(selected.getRangeAt(0).commonAncestorContainer)) setQuote(selected.toString());
  }
  return <>
    <p className="oa-muted">Actual journal date: {source.recordedAt ? new Date(source.recordedAt).toLocaleDateString() : "unknown"} · Saved {new Date(source.createdAt).toLocaleString()}{source.importedAt ? ` · Imported ${new Date(source.importedAt).toLocaleString()}` : ""}</p>
    {source.notionUrl && <a className="oa-button" href={source.notionUrl} target="_blank" rel="noreferrer">Open original Notion page ↗</a>}
    {source.importIdentity && <p className="oa-muted">Import identity: {source.importIdentity}</p>}
    {source.identityWarning && <p className="oa-warning">{source.identityWarning}</p>}
    {!!source.versions?.length && <label>Source version<select value={version || currentVersion} onChange={(event) => { setQuote(""); chooseVersion(Number(event.target.value)); }}>
      <option value={currentVersion}>Current version {currentVersion}</option>
      {source.versions.slice().reverse().map((entry) => <option key={entry.version} value={entry.version}>Earlier version {entry.version} · retained {new Date(entry.at).toLocaleString()}</option>)}
    </select></label>}
    {snapshot && <p className="oa-warning">Earlier preserved evidence, version {snapshot.version}. New clips use the current source.</p>}
    {source.audioFile && <><p className="oa-muted">Complete original recording</p><audio key={source.id} controls src={`/api/sources/${source.id}/audio`} /></>}
    <div ref={original} className="oa-original" tabIndex={0} aria-label="Original source text" onPointerUp={selection} onKeyUp={selection}>{text || "No transcript yet. Your original recording remains available."}</div>
    <div className="oa-actions">{(snapshot?.originalFile || (!snapshot && source.originalFile)) && <a className="oa-button" href={`/api/sources/${source.id}/original?version=${selectedVersion}`} target="_blank" rel="noreferrer">Open preserved original file</a>}{source.transcriptFile && <a className="oa-button" href={`/api/sources/${source.id}/transcript`} target="_blank" rel="noreferrer">Open supplied transcript file</a>}</div>
    {clip && !snapshot && !unavailable && <div className="oa-clip"><p className="oa-muted">Select the exact words in the source, then keep them as a personal example.</p>{quote && <blockquote>{quote}</blockquote>}
      {quote && source.audioFile && <p className="oa-muted">{start === undefined ? "This passage has no verified audio offset. Full recording remains available." : `Supported passage begins at ${Math.floor(start)} seconds; recall starts with preceding context.`}</p>}
      {quote && source.audioFile && start !== undefined && <audio controls src={`/api/sources/${source.id}/audio#t=${Math.max(0, start - 5)}`} />}
      <button disabled={!canClip || !quote.trim()} onClick={() => clip(quote)}>Save selected passage as an example</button>{!canClip && <p className="oa-muted">Finish this reflection before organizing a passage.</p>}
    </div>}
  </>;
}
