"use client";

import { AskMemory } from "./AskMemory";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";

export function AskView() {
  const { state, heading, go, captureThread, setModal } = useWorkspaceContext();
  return <>{heading("Ask about your thoughts.", "Answers draw on relevant eligible memories, with their original context.")}<AskMemory revision={state!.revision} open={(citation) => {
    const item = state!.items.find((entry) => entry.id === (citation.itemId || citation.id));
    if (citation.sourceId) go("Library", citation.sourceId, captureThread, item?.sourceVersion);
    else if (item) setModal(item);
  }} /></>;
}
