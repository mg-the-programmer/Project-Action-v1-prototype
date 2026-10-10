import { useEffect, useState, useSyncExternalStore } from "react";
import { call, type AppState } from "@/shared/lib/organizer-client";
import { createWorkspaceClient } from "./workspace-client";

/** Load the shared workspace; individual view modules retain their own drafts. */
export function useWorkspace() {
  const [client] = useState(() => createWorkspaceClient(() => call<AppState>("workspace")));
  const snapshot = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot);
  const [error, setError] = useState("");

  useEffect(() => client.connect(), [client]);

  return { state: snapshot.workspace, loading: snapshot.loading, busy: snapshot.busy,
    refreshError: snapshot.refreshError, error, setError, refresh: client.refresh, mutate: client.mutate };
}
