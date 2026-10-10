"use client";

import { WorkspaceGraph } from "@/app/(workspace)/graph/_components/WorkspaceGraph";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";

export function GraphView() {
  const { act, busy, captureThread, confirmed, error, go, heading, selected, setModal, sourceById, state } = useWorkspaceContext();

    return <>
      {heading("See where your thoughts meet.", "Explore source evidence, membership and reviewed connections across your workspace.")}
      <WorkspaceGraph state={state!} selected={selected} focus={(id) => go("Graph", id)} busy={busy} error={error} act={act} evidence={(id, version) => go("Library", id, captureThread, version)} open={(id) => {
        const source = sourceById(id), item = confirmed.find((entry) => entry.id === id), topic = state!.topics?.find((entry) => entry.id === id);
        if (source) go("Library", id);
        else if (topic) go("Learnings", id);
        else if (item?.kind === "project" || item?.kind === "idea") go("Work", id);
        else if (item?.kind === "belief") go("Persona", id);
        else if (item?.kind === "goal") go("Direction", id);
        else if (item) setModal(item);
      }} />
    </>;

}
