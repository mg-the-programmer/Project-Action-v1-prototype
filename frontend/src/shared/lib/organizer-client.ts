import type {
  Workspace,
  Source,
  Item,
  Connection,
  Thread,
  Kind,
  Lane,
} from "@/shared/types/organizer";
import { diagnostic, observeMemoryCoverage, safeApiRoute } from "./diagnostics";
export type { Workspace, Source, Item, Connection, Thread, Kind, Lane };
export type AppState = Workspace & {
  configuration: {
    ai: boolean;
    transcription: boolean;
    notion: boolean;
    images: boolean;
    storage: string;
  };
};
export async function call<T = unknown>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const started = performance.now();
  const requestId = crypto.randomUUID();
  const details = { requestId, method, route: safeApiRoute(path) };
  const polling = method === "GET" && ["/api/workspace", "/api/notion", "/api/baseline", "/api/cloud-backup"].includes(details.route);
  let status: number | undefined;
  let reason: "http_error" | "connection" | "invalid_response" = "connection";
  if (!polling) diagnostic("api.started", details);
  try {
    const response = await fetch("/api/" + path, {
      method,
      headers: body instanceof FormData
        ? { "X-Request-ID": requestId }
        : { "Content-Type": "application/json", "X-Request-ID": requestId },
      body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body),
    });
    status = response.status;
    reason = response.ok ? "invalid_response" : "http_error";
    const result = await response.json().catch(() => {
      if (!response.ok) return null;
      throw new Error("The application returned an unreadable response. Retry refreshing.");
    });
    if (!response.ok) {
      throw new Error(typeof result?.detail === "string" ? result.detail : `Could not complete this request (${response.status}).`);
    }
    const completed = { ...details, status, durationMs: Math.round(performance.now() - started) };
    if (!polling) diagnostic("api.completed", completed);
    observeMemoryCoverage(result, completed);
    return result;
  } catch (error) {
    const level = polling || (status !== undefined && status < 500) ? "warn" : "error";
    diagnostic("api.failed", { ...details, status, reason, durationMs: Math.round(performance.now() - started) }, level);
    throw error;
  }
}
