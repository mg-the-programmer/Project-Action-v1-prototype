import { redirect } from "next/navigation";
import { canonicalView, workspaceHref } from "@/shared/workspace/routes";

// Saved links from the earlier query-based navigation keep their evidence context.
export default async function Page({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const values = await searchParams;
  const parameters = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (typeof value === "string") parameters.set(key, value);
    else if (value) for (const entry of value) parameters.append(key, entry);
  }
  redirect(workspaceHref(canonicalView(parameters.get("view")), parameters));
}
