export const workspaceRoutes = {
  Home: "/home",
  Batch: "/import",
  NewJournal: "/new-journal",
  Review: "/review",
  Library: "/journals",
  Work: "/projects",
  Learnings: "/learnings",
  Examples: "/examples",
  Graph: "/graph",
  Buddy: "/buddy",
  Achievements: "/achievements",
  Morning: "/happy-mornings",
  Direction: "/direction",
  Persona: "/persona",
  Ask: "/ask",
  Insights: "/insights",
  Settings: "/settings",
} as const;

export type WorkspaceView = keyof typeof workspaceRoutes;

export function canonicalView(view: string | null): WorkspaceView {
  if (view === "Journals") return "Library";
  return view && Object.hasOwn(workspaceRoutes, view) ? view as WorkspaceView : "Home";
}

export function workspaceHref(view: string, parameters = new URLSearchParams()) {
  const query = new URLSearchParams(parameters);
  query.delete("view");
  const path = workspaceRoutes[canonicalView(view)];
  return query.size ? `${path}?${query}` : path;
}

export function readWorkspaceLocation(location: { pathname: string; search: string }) {
  const parameters = new URLSearchParams(location.search);
  const match = Object.entries(workspaceRoutes).find(([, path]) => path === location.pathname);
  const view = match ? match[0] as WorkspaceView : canonicalView(parameters.get("view"));
  return {
    view,
    selected: parameters.get("id") || "",
    version: Number(parameters.get("version")) || undefined,
    thread: parameters.get("thread") || "",
    promptedBy: parameters.get("promptedBy") || "",
  };
}
