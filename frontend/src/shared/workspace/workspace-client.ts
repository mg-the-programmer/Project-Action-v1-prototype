/** Owns visible snapshots; callers cannot accidentally publish an older read. */
export function createWorkspaceClient<T extends { revision: number }>(read: () => Promise<T>) {
  let snapshot: { workspace?: T; loading: boolean; refreshError: string; busy: boolean } = {
    loading: true, refreshError: "", busy: false,
  };
  let request = 0;
  let readsPending = 0;
  const listeners = new Set<() => void>();
  function publish(change: Partial<typeof snapshot>) {
    snapshot = { ...snapshot, ...change };
    for (const listener of listeners) listener();
  }
  async function load() {
    const sequence = ++request;
    readsPending++;
    try {
      const workspace = await read();
      if (sequence === request) {
        if (workspace.revision < (snapshot.workspace?.revision ?? -1)) {
          throw new Error("The workspace response is older than the visible snapshot.");
        }
        publish({ workspace, loading: false, refreshError: "" });
      }
      return snapshot.workspace;
    } catch (error) {
      if (sequence === request) publish({ loading: false, refreshError: "Could not refresh your workspace." });
      throw error;
    } finally {
      readsPending--;
    }
  }
  async function refresh() {
    return snapshot.busy ? snapshot.workspace : load();
  }
  function connect() {
    void refresh().catch(() => {});
    const timer = setInterval(() => {
      if (!readsPending) void refresh().catch(() => {});
    }, 2500);
    return () => { clearInterval(timer); request++; };
  }
  async function mutate<R>(work: () => Promise<R>): Promise<
    { saved: true; value: R; refreshed: boolean } | { saved: false; error: string }
  > {
    if (snapshot.busy) return { saved: false, error: "Wait for this change to finish saving." };
    request++; // Reads begun before the owner decision cannot publish afterward.
    publish({ busy: true });
    try {
      let value: R;
      try {
        value = await work();
      } catch (error) {
        return { saved: false, error: error instanceof Error ? error.message : "Could not save this change." };
      }
      try {
        await load();
        return { saved: true, value, refreshed: true };
      } catch {
        publish({ refreshError: "Your change was saved, but the workspace could not refresh. Retry refreshing to see it." });
        return { saved: true, value, refreshed: false };
      }
    } finally {
      publish({ busy: false });
    }
  }
  return {
    connect,
    refresh,
    mutate,
    getSnapshot: () => snapshot,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
  };
}
