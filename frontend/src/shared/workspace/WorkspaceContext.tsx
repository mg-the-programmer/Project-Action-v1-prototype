"use client";

import { createContext, useContext } from "react";
import type { useWorkspaceController } from "./use-workspace-controller";

type WorkspaceController = ReturnType<typeof useWorkspaceController>;
export const WorkspaceContext = createContext<WorkspaceController | null>(null);

export function useWorkspaceContext() {
  const workspace = useContext(WorkspaceContext);
  if (!workspace) throw new Error("Workspace pages must render inside the workspace layout.");
  return workspace;
}
