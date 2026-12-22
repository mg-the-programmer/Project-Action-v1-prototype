"use client";

import { useSearchParams } from "next/navigation";
import { NewJournalView } from "./NewJournalView";
import { JournalInvestigationWorkspace } from "./JournalInvestigationWorkspace.prototype";

export function NewJournalPrototypeEntry() {
  const params = useSearchParams();
  const isPreview = process.env.NODE_ENV !== "production" && (params.get("prototype") === "investigation" || ["A", "B", "C"].includes(params.get("variant") || ""));
  if (isPreview) return <JournalInvestigationWorkspace />;
  return <>{process.env.NODE_ENV !== "production" && <a className="ji-preview-entry" href="/new-journal?prototype=investigation&variant=A">✳ Try the conversational journal preview <span>→</span></a>}<NewJournalView /></>;
}