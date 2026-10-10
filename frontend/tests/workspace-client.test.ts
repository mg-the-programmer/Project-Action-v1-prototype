import { expect, test } from "bun:test";
import { createWorkspaceClient } from "../src/shared/workspace/workspace-client";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

test("an older response delivered last cannot replace the visible workspace", async () => {
  const first = deferred<{ revision: number; title: string }>();
  const second = deferred<{ revision: number; title: string }>();
  const reads = [first, second];
  const workspace = createWorkspaceClient(() => reads.shift()!.promise);
  const oldRead = workspace.refresh();
  const newRead = workspace.refresh();
  second.resolve({ revision: 7, title: "Saved project" });
  await newRead;
  first.resolve({ revision: 6, title: "Earlier project" });
  await oldRead;
  expect(workspace.getSnapshot().workspace).toEqual({ revision: 7, title: "Saved project" });
});

test("a successful save remains saved when the following refresh fails; retry only reads", async () => {
  let reads = 0, writes = 0;
  const workspace = createWorkspaceClient(async () => {
    reads++;
    if (reads === 2) throw new Error("Connection unavailable");
    return { revision: reads === 1 ? 1 : 2 };
  });
  await workspace.refresh();
  const result = await workspace.mutate(async () => { writes++; return "Project saved."; });
  expect(result).toEqual({ saved: true, value: "Project saved.", refreshed: false });
  expect(workspace.getSnapshot().workspace?.revision).toBe(1);
  expect(workspace.getSnapshot().refreshError).toContain("saved");
  await workspace.refresh();
  expect(workspace.getSnapshot().workspace?.revision).toBe(2);
  expect(workspace.getSnapshot().refreshError).toBe("");
  expect(writes).toBe(1);
});

test("polling cannot displace the read that follows an owner save", async () => {
  const savedRead = deferred<{ revision: number }>();
  let reads = 0;
  const workspace = createWorkspaceClient(async () => {
    reads++;
    return reads === 2 ? savedRead.promise : { revision: 1 };
  });
  await workspace.refresh();
  const saving = workspace.mutate(async () => "Saved.");
  await Promise.resolve();
  await Promise.resolve();
  await workspace.refresh();
  savedRead.resolve({ revision: 2 });
  await saving;
  expect(workspace.getSnapshot().workspace?.revision).toBe(2);
  expect(reads).toBe(2);
});

test("leaving the workspace invalidates its in-flight polling read", async () => {
  const pending = deferred<{ revision: number }>();
  const workspace = createWorkspaceClient(() => pending.promise);
  const disconnect = workspace.connect();
  disconnect();
  pending.resolve({ revision: 5 });
  await Promise.resolve();
  await Promise.resolve();
  expect(workspace.getSnapshot().workspace).toBeUndefined();
});

test("polling lets a slow read finish instead of repeatedly superseding it", async () => {
  const pending = deferred<{ revision: number }>();
  let reads = 0;
  const workspace = createWorkspaceClient(() => { reads++; return pending.promise; });
  const disconnect = workspace.connect();
  try {
    await new Promise((resolve) => setTimeout(resolve, 2600));
    expect(reads).toBe(1);
    pending.resolve({ revision: 8 });
    await Promise.resolve();
    await Promise.resolve();
    expect(workspace.getSnapshot().workspace?.revision).toBe(8);
  } finally { disconnect(); }
});

test("reconnecting accepts its fresh read and ignores the previous connection", async () => {
  const first = deferred<{ revision: number }>();
  const second = deferred<{ revision: number }>();
  const reads = [first, second];
  const workspace = createWorkspaceClient(() => reads.shift()!.promise);
  workspace.connect()();
  const disconnect = workspace.connect();
  try {
    second.resolve({ revision: 2 });
    await Promise.resolve();
    await Promise.resolve();
    first.resolve({ revision: 1 });
    await Promise.resolve();
    await Promise.resolve();
    expect(workspace.getSnapshot().workspace?.revision).toBe(2);
  } finally { disconnect(); }
});

test("a failed write preserves the visible workspace and unlocks another attempt", async () => {
  let reads = 0;
  const workspace = createWorkspaceClient(async () => { reads++; return { revision: reads }; });
  await workspace.refresh();
  const failed = await workspace.mutate(async () => { throw new Error("Choose a valid parent."); });
  expect(failed).toEqual({ saved: false, error: "Choose a valid parent." });
  expect(workspace.getSnapshot().workspace?.revision).toBe(1);
  expect(workspace.getSnapshot().busy).toBe(false);
  expect(reads).toBe(1);
  expect(await workspace.mutate(async () => "Saved.")).toEqual({ saved: true, value: "Saved.", refreshed: true });
});

test("a lower revision returned after a save is a refresh failure, preserving the newer view", async () => {
  let reads = 0;
  const workspace = createWorkspaceClient(async () => ({ revision: ++reads === 1 ? 4 : 3 }));
  await workspace.refresh();
  expect(await workspace.mutate(async () => "Saved.")).toEqual({ saved: true, value: "Saved.", refreshed: false });
  expect(workspace.getSnapshot().workspace?.revision).toBe(4);
});
