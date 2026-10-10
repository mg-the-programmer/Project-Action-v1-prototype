import { describe, expect, test } from "bun:test";
import { canonicalView, readWorkspaceLocation, workspaceHref } from "../src/shared/workspace/routes";

describe("workspace navigation", () => {
  test("saved journal links retain source identity and evidence version", () => {
    const saved = new URLSearchParams("view=Journals&id=source%2Fone&version=3");
    expect(workspaceHref(canonicalView(saved.get("view")), saved)).toBe("/journals?id=source%2Fone&version=3");
    expect(saved.get("view")).toBe("Journals");
    expect(readWorkspaceLocation({ pathname: "/journals", search: "?id=source%2Fone&version=3" })).toEqual({
      view: "Library", selected: "source/one", version: 3, thread: "", promptedBy: "",
    });
  });

  test("reflection deep links retain the thread and prompt on reload or history navigation", () => {
    const href = workspaceHref("NewJournal", new URLSearchParams({ thread: "thread-1", promptedBy: "link-2" }));
    const url = new URL(href, "http://localhost");
    expect(readWorkspaceLocation(url)).toEqual({
      view: "NewJournal", selected: "", version: undefined, thread: "thread-1", promptedBy: "link-2",
    });
  });

  test("the page path controls the active page even with a stale legacy query", () => {
    expect(readWorkspaceLocation({ pathname: "/review", search: "?view=Home&id=batch-1" }).view).toBe("Review");
    expect(readWorkspaceLocation({ pathname: "/", search: "?view=Work&id=project-1" }).view).toBe("Work");
  });

  test.each(["unknown", "__proto__", "constructor", "https://example.com", "//example.com"])("unknown view %s resolves to the local home page", (view) => {
    expect(workspaceHref(view)).toBe("/home");
  });
});
