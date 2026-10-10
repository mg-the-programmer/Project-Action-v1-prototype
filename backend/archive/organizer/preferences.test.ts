import { test, expect } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApplication } from "./server";

test("Home appearance and chosen section order survive application restart", async () => {
  const directory = mkdtempSync(join(tmpdir(), "organizer-preferences-"));
  let application = createApplication(directory);
  const request = (path: string, method = "GET", body?: unknown) => application.fetch(new Request("http://127.0.0.1:3011/api/" + path, {
    method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
  }));
  try {
    const chosen = { sections: ["recent", "work", "attention"], title: "My space", theme: "dark", width: "comfortable", density: "compact", sidebar: "hidden" };
    const response = await request("preferences", "PATCH", chosen);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(chosen);
    application.store.close();
    application = createApplication(directory);
    expect((await (await request("workspace")).json()).preferences).toEqual(chosen);
  } finally {
    application.store.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("Invalid appearance choices and repeated sections leave saved Home preferences intact", async () => {
  const directory = mkdtempSync(join(tmpdir(), "organizer-preferences-"));
  const application = createApplication(directory);
  const request = (path: string, method = "GET", body?: unknown) => application.fetch(new Request("http://127.0.0.1:3011/api/" + path, {
    method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
  }));
  try {
    const original = (await (await request("workspace")).json()).preferences;
    for (const invalid of [{ title: " " }, { title: "x".repeat(121) }, { theme: "purple" }, { width: "enormous" }, { density: "tiny" }, { sidebar: true }, { sections: ["work", "work"] }, { sections: ["unknown"] }, { sections: "work" }, { surprise: "setting" }, null]) {
      const response = await request("preferences", "PATCH", invalid);
      expect(response.status).toBe(400);
      expect((await response.json()).detail).toBeTruthy();
      expect((await (await request("workspace")).json()).preferences).toEqual(original);
    }
    expect((await request("preferences", "PATCH", { sections: [] })).status).toBe(200);
    expect((await (await request("workspace")).json()).preferences.sections).toEqual([]);
  } finally {
    application.store.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
