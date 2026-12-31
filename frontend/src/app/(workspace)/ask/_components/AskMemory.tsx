"use client";

import { PassageAudio } from "@/shared/components/PassageAudio";
import { useEffect, useState } from "react";
import { call } from "@/shared/lib/organizer-client";

type Citation = { id: string; itemId?: string; sourceId?: string; title: string; quote: string; audio?: string; startSeconds?: number };
type Answer = { answer: string; noPersonalExample: boolean; citations: Citation[]; context: { coverage: { saved: number; usable: number; method: string; error?: string }; direction: { id: string; title: string }[] }; error?: string };
export function AskMemory({ revision, open }: { revision: number; open: (citation: Citation) => void }) {
  const [question, setQuestion] = useState(""), [answer, setAnswer] = useState<Answer | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [stale, setStale] = useState(false);
  useEffect(() => { setAnswer(null); setStale(true); }, [revision]);
  async function ask() {
    setBusy(true); setError(""); setAnswer(null); setStale(false);
    try { setAnswer(await call<Answer>("ask", "POST", { question })); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Could not retrieve personal context. Try again."); }
    finally { setBusy(false); }
  }
  function exportContext() {
    if (!answer) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(answer.context, null, 2)], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = "project-action-personal-context.json"; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <>
    <form onSubmit={(event) => { event.preventDefault(); void ask(); }}>
      <label>Your question<textarea required maxLength={8000} rows={3} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="What have I learned about starting a creative project?" /></label>
      <button disabled={busy} className="oa-primary">{busy ? "Finding relevant memories…" : "Ask with my memories"}</button>
    </form>
    {error && <p role="alert" className="oa-error">{error}</p>}
    {!answer && stale && question && <p className="oa-muted">Your workspace changed. Ask again to use its current memories and eligibility choices.</p>}
    {answer && <section className="oa-answer"><h2>From your saved knowledge</h2><p className="oa-original">{answer.answer}</p>
      {answer.noPersonalExample && <p className="oa-muted">No suitable confirmed personal example was found.</p>}
      {(answer.error || answer.context.coverage.error) && <p role="status" className="oa-warning">{answer.error || answer.context.coverage.error}</p>}
      <p className="oa-muted">{answer.context.coverage.usable} usable sources of {answer.context.coverage.saved} saved · Retrieval: {answer.context.coverage.method}</p>
      <div className="oa-section-heading"><h3>Supporting memories and sources</h3><button onClick={exportContext}>Export this personal context</button></div>
      <p className="oa-muted">The context export uses the same eligibility choices as this answer. It contains personal information you can choose to share with another assistant.</p>
      {answer.citations.map((citation) => <article key={citation.id} className="oa-record"><h3>{citation.title}</h3><p className="oa-muted">{citation.sourceId ? "Source-backed evidence" : "Your direct saved entry"}</p><blockquote>{citation.quote}</blockquote><button onClick={() => open(citation)}>Inspect original context</button>{citation.audio && citation.sourceId && <PassageAudio source={{ id: citation.sourceId }} start={citation.startSeconds} />}</article>)}
      {!answer.citations.length && <p>No related saved evidence is available for this question.</p>}
      {!!answer.context.direction.length && <details><summary>Confirmed Direction included as context</summary>{answer.context.direction.map((entry) => <p key={entry.id}>{entry.title}</p>)}</details>}
    </section>}
  </>;
}
