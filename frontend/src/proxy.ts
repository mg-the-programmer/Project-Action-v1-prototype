import { NextResponse, type NextRequest } from "next/server";
import { canonicalView, workspaceHref } from "./shared/workspace/routes";

// Resolve older bookmarks before the browser-only workspace layout renders.
export function proxy(request: NextRequest) {
  const parameters = request.nextUrl.searchParams;
  const destination = workspaceHref(canonicalView(parameters.get("view")), parameters);
  return NextResponse.redirect(new URL(destination, request.url));
}

export const config = { matcher: "/" };
