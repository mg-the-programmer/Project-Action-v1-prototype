import type { Workspace } from "@/shared/types/organizer";

type TreeConnection = { labels: Set<string>; reason?: string };

export function indexConnections(state: Workspace, suggestions = true) {
  const items = state.items.filter((item) => item.status === "confirmed" && !item.hidden);
  const records = [
    ...state.sources.map((source) => ({ id: source.id, title: source.title, kind: source.type, description: source.text })),
    ...items.map(({ id, title, kind, description }) => ({ id, title, kind, description })),
    ...(state.topics ?? []).map((topic) => ({ ...topic, kind: "topic" })),
  ];
  const byId = new Map(records.map((record) => [record.id, record]));
  const neighbors = new Map<string, Map<string, TreeConnection>>();
  const goals = items.filter((item) => item.kind === "goal" && (item.directionType ?? "goal") === "goal");

  function connect(from: string, to: string | undefined, outgoing: string, incoming = outgoing, reason?: string) {
    if (!to || from === to || !byId.has(from) || !byId.has(to)) return;
    for (const [start, end, label] of [[from, to, outgoing], [to, from, incoming]]) {
      const adjacent = neighbors.get(start) ?? new Map<string, TreeConnection>();
      const connection = adjacent.get(end) ?? { labels: new Set<string>() };
      connection.labels.add(label);
      if (reason) connection.reason = reason;
      adjacent.set(end, connection);
      neighbors.set(start, adjacent);
    }
  }

  for (const link of state.links) {
    if (link.status === "confirmed") {
      const reason = link.reason === "Connected by you." ? undefined : link.reason;
      connect(link.from, link.to, link.label, link.label, reason);
    }
    if (suggestions && link.status === "suggested") connect(link.from, link.to, `${link.label} (suggested)`);
  }
  for (const item of items) {
    connect(item.id, item.sourceId, "Source evidence", "Drawn from this source");
    connect(item.id, item.parentId, "Belongs to", "Contains");
    for (const id of item.topicIds ?? []) connect(item.id, id, "Learning topic", "Topic member");
    for (const id of item.goalIds ?? []) connect(item.id, id, "Advances goal", "Advanced by");
    for (const id of item.directionIds ?? []) connect(item.id, id, "Related Direction");
  }

  return { records, byId, neighbors, goals };
}
