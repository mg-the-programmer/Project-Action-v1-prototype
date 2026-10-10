import { WorkspaceEntry } from "@/shared/workspace/components/WorkspaceEntry";

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return <WorkspaceEntry>{children}</WorkspaceEntry>;
}
