import { expect, test } from "bun:test";
import { NextRequest } from "next/server";
import { proxy } from "../src/proxy";

test("the server redirects saved evidence links before rendering the workspace", () => {
  const response = proxy(new NextRequest("http://localhost:3000/?view=Journals&id=source%2Fone&version=3"));
  expect(response.status).toBe(307);
  expect(response.headers.get("location")).toBe("http://localhost:3000/journals?id=source%2Fone&version=3");
});

test("an unknown view cannot redirect a bookmark to a different host", () => {
  const response = proxy(new NextRequest("http://localhost:3000/?view=https%3A%2F%2Fexample.com&thread=thread-1"));
  expect(response.status).toBe(307);
  expect(response.headers.get("location")).toBe("http://localhost:3000/home?thread=thread-1");
});
