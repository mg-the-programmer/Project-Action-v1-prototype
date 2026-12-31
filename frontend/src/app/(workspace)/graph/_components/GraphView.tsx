"use client";

import { useOpenConnection } from "@/shared/workspace/components/ConnectionTree";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";
import { WorkspaceConnections } from "./WorkspaceConnections";

export function GraphView() {
  const { act, busy, captureThread, error, go, heading, selected, state } = useWorkspaceContext();
  const open = useOpenConnection();

  return <>
    {heading("Connection tree", "Start from a goal, a learning topic, or a record. Expand a branch to follow its connections.")}
    <WorkspaceConnections state={state!} selected={selected} focus={(id) => go("Graph", id)}
      busy={busy} error={error} act={act} evidence={(id, version) => go("Library", id, captureThread, version)} open={open} />
  </>;
}
