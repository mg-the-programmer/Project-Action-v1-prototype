import { NextResponse, type NextRequest } from "next/server";
import { canonicalView, workspaceHref } from "./shared/workspace/routes";

// Resolve short links and older bookmarks before the workspace layout renders.
export function proxy(request: NextRequest) {
  const parameters = request.nextUrl.searchParams;
  const view = request.nextUrl.pathname === "/new" ? "NewJournal" : canonicalView(parameters.get("view"));
  const destination = workspaceHref(view, parameters);
  return NextResponse.redirect(new URL(destination, request.url));
}

export const config = { matcher: ["/", "/new"] };
