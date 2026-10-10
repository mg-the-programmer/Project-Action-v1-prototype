import type {
  Workspace,
  Source,
  Item,
  Connection,
  Thread,
  Kind,
  Lane,
} from "@/shared/types/organizer";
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
  const response = await fetch("/api/" + path, {
    method,
    headers:
      body instanceof FormData
        ? undefined
        : { "Content-Type": "application/json" },
    body:
      body instanceof FormData
        ? body
        : body === undefined
          ? undefined
          : JSON.stringify(body),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(
      result?.detail || `Could not complete this request (${response.status}).`,
    );
  }
  return response.json();
}
