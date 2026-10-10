"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";

const WorkspaceShell = dynamic(() => import("./WorkspaceShell"), {
  ssr: false,
  loading: () => <main className="p-10" role="status">Opening your knowledge base…</main>,
});

export function WorkspaceEntry({ children }: { children: ReactNode }) {
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
