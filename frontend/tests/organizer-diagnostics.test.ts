import { afterEach, expect, spyOn, test } from "bun:test";
import { call } from "../src/shared/lib/organizer-client";

const spies: Array<{ mockRestore(): void }> = [];
afterEach(() => { for (const spy of spies.splice(0)) spy.mockRestore(); });
function capture() {
  const info = spyOn(console, "info").mockImplementation(() => {});
  const warn = spyOn(console, "warn").mockImplementation(() => {});
  const error = spyOn(console, "error").mockImplementation(() => {});
  spies.push(info, warn, error);
  return { info, warn, error };
}

test("failed requests log a shared ID and safe operation metadata", async () => {
  const logs = capture();
  const fetcher = spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ detail: "PRIVATE_BODY" }), { status: 500 }));
  spies.push(fetcher);
  await expect(call("sources/private-title?key=secret", "PATCH", { text: "PRIVATE_JOURNAL" })).rejects.toThrow("PRIVATE_BODY");
  const failure = logs.error.mock.calls[0][1];
  expect(failure).toMatchObject({ event: "api.failed", route: "/api/sources/:id", method: "PATCH", status: 500, reason: "http_error" });
  const options = fetcher.mock.calls[0][1];
  expect(new Headers(options?.headers).get("X-Request-ID")).toBe(failure.requestId);
  expect(JSON.stringify([...logs.info.mock.calls, ...logs.error.mock.calls])).not.toMatch(/private-title|secret|PRIVATE_/);
});

test("network and malformed response failures retain their distinct cause", async () => {
  const logs = capture();
  const fetcher = spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("secret connection URL"));
  spies.push(fetcher);
  await expect(call("workspace")).rejects.toThrow();
  expect(logs.warn.mock.calls[0][1]).toMatchObject({ event: "api.failed", reason: "connection" });
  fetcher.mockResolvedValue(new Response(null, { status: 500 }));
  await expect(call("workspace")).rejects.toThrow("(500)");
  expect(logs.warn.mock.calls[1][1]).toMatchObject({ event: "api.failed", reason: "http_error", status: 500 });
  fetcher.mockResolvedValue(new Response("PRIVATE_NOT_JSON", { status: 200 }));
  await expect(call("workspace")).rejects.toThrow("unreadable response");
  expect(logs.warn.mock.calls[2][1]).toMatchObject({ event: "api.failed", reason: "invalid_response", status: 200 });
  expect(logs.error).not.toHaveBeenCalled();
  expect(JSON.stringify(logs.warn.mock.calls)).not.toMatch(/secret|PRIVATE_/);
});

test("healthy polling is quiet and saved memory degradation is reported once", async () => {
  const logs = capture();
  const fetcher = spyOn(globalThis, "fetch");
  spies.push(fetcher);
  fetcher.mockResolvedValue(new Response(JSON.stringify({ sources: [], threads: [] })));
  await call("workspace");
  expect(logs.info).not.toHaveBeenCalled();
  expect(logs.warn).not.toHaveBeenCalled();
  for (let i = 0; i < 2; i++) {
    fetcher.mockResolvedValue(new Response(JSON.stringify({ sources: [{ text: "PRIVATE_JOURNAL", memoryCoverage: { method: "word matches", error: "PRIVATE_ERROR" } }] })));
    await call("workspace");
  }
  expect(logs.warn.mock.calls.length).toBe(1);
  expect(logs.warn.mock.calls[0][1]).toMatchObject({ event: "memory.degraded", affectedCount: 1 });
  expect(JSON.stringify(logs.warn.mock.calls)).not.toContain("PRIVATE_");
  fetcher.mockResolvedValue(new Response(JSON.stringify({ sources: [], threads: [] })));
  await call("workspace");
  expect(logs.info.mock.calls[0][1].event).toBe("memory.coverage_cleared");
});

test("multipart uploads carry the diagnostic ID without overriding the boundary", async () => {
  capture();
  const fetcher = spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}"));
  spies.push(fetcher);
  await call("upload", "POST", new FormData());
  const headers = new Headers(fetcher.mock.calls[0][1]?.headers);
  expect(headers.get("X-Request-ID")).toBeTruthy();
  expect(headers.has("Content-Type")).toBe(false);
});
