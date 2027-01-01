// Only fixed operation metadata enters the console. Bodies and error messages
// can contain personal journals or provider credentials.
const singleRoutes = new Set([
  "workspace", "threads", "notion", "upload", "todos", "todos/plan", "capture/sources", "sources/search", "journals/retranscribe", "items", "items/review", "topics",
  "context", "ask", "baseline", "links", "preferences", "export", "backup",
  "restore", "import-existing", "notion/sync", "notion/open", "cloud-backup",
  "cloud-backup/snapshots", "cloud-backup/restore",
]);

export function safeApiRoute(path: string): string {
  const route = path.split(/[?#]/, 1)[0];
  if (singleRoutes.has(route)) return "/api/" + route;
  if (/^sources\/[^/]+\/notes(?:\/[^/]+)?$/.test(route)) return "/api/sources/:id/notes" + (route.split("/").length === 4 ? "/:id" : "");
  if (/^(sources\/[^/]+(?:\/(?:retry|review|audio|original|transcript|today-plan|reflection-sketch))?|threads\/[^/]+\/(?:finish|reopen)|moments\/[^/]+\/recreate|recreations\/[^/]+\/image|(?:topics|items|links|todos)\/[^/]+)$/.test(route)) {
    const parts = route.split("/");
    parts[1] = ":id";
    return "/api/" + parts.join("/");
  }
  return "/api/unknown";
}

type Diagnostic = {
  requestId: string;
  method: string;
  route: string;
  status?: number;
  durationMs?: number;
  reason?: "http_error" | "connection" | "invalid_response";
  affectedCount?: number;
};

export function diagnostic(event: string, details: Diagnostic, level: "info" | "warn" | "error" = "info") {
  console[level]("[Project Action]", { time: new Date().toISOString(), event, ...details });
}

let lastDegradedCount = 0;
export function observeMemoryCoverage(value: unknown, details: Diagnostic) {
  if (!value || typeof value !== "object") return;
  const payload = value as { sources?: unknown[]; threads?: unknown[]; memoryCoverage?: unknown };
  if (!Array.isArray(payload.sources) && !Array.isArray(payload.threads) && !payload.memoryCoverage) return;
  const records = [...(Array.isArray(payload.sources) ? payload.sources : []), ...(Array.isArray(payload.threads) ? payload.threads : []), payload];
  const affectedCount = records.filter((record) => {
    if (!record || typeof record !== "object") return false;
    const coverage = (record as { memoryCoverage?: { error?: unknown } }).memoryCoverage;
    return typeof coverage?.error === "string" && Boolean(coverage.error);
  }).length;
  if (affectedCount && affectedCount !== lastDegradedCount) diagnostic("memory.degraded", { ...details, affectedCount }, "warn");
  if (!affectedCount && lastDegradedCount) diagnostic("memory.coverage_cleared", details);
  lastDegradedCount = affectedCount;
}
