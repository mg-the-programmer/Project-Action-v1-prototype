import type { CaptureProvenance } from "@/shared/types/organizer";

export function CaptureOrigin({ provenance }: { provenance?: CaptureProvenance }) {
  if (!provenance) return null;
  const links = (provenance.source_urls || []).filter((url) => /^https?:\/\//i.test(url));
  return <details><summary>Chat & research sources</summary>
    <p className="oa-muted">{provenance.client === "codex" ? "Saved from Codex" : "Saved from a chat"}{provenance.chat_title ? ` · ${provenance.chat_title}` : ""}</p>
    {links.length > 0 && <ul>{links.map((url) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{url}</a></li>)}</ul>}
  </details>;
}
