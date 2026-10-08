const pageIdentifier = /(?:^|[^a-f0-9])([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}|[a-f0-9]{32})(?=$|[^a-f0-9])/i;

export function markdownIdentity(fileName: string, text: string, digest: string) {
  const frontmatter = text.match(/^\uFEFF?---\s*\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1] || "";
  const metadata = frontmatter.match(/^(?:notion_page_id|page_id|notion_url|source_url):\s*([^\n]+)$/im)?.[1];
  const filePageId = fileName.match(pageIdentifier)?.[1]?.replace(/-/g, "").toLowerCase();
  const metadataPageId = metadata?.match(pageIdentifier)?.[1]?.replace(/-/g, "").toLowerCase();
  const conflict = filePageId && metadataPageId && filePageId !== metadataPageId;
  const notionPageId = conflict ? undefined : filePageId || metadataPageId;
  const recordedAt = knownSourceDate(frontmatter.match(/^(?:recorded_at|created_time):\s*([^\n]+)$/im)?.[1]);
  return {
    notionPageId,
    notionUrl: notionPageId ? `https://www.notion.so/${notionPageId}` : undefined,
    importIdentity: notionPageId ? `notion:${notionPageId}` : `markdown:${digest}`,
    identityWarning: conflict ? "The filename and export metadata contain conflicting Notion page IDs. This note keeps a separate import identity until the export is corrected." : notionPageId ? undefined : "This export has no Notion page ID. Identical content is reused; changed exports remain separate notes until their page identity is supplied.",
    recordedAt,
  };
}

export function knownSourceDate(value: unknown): string | undefined {
  if (typeof value !== "string") return;
  const date = value.trim().replace(/^['"]|['"]$/g, "");
  if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(date)) return;
  const parsed = new Date(date);
  if (!Number.isFinite(parsed.getTime()) || new Date(date.slice(0, 10)).toISOString().slice(0, 10) !== date.slice(0, 10)) return;
  return date;
}

export function markdownTitle(fileName: string, text: string) {
  return (text.match(/^#\s+(.+)$/m)?.[1] || fileName.replace(/\s*[a-f0-9-]{32,36}(?=\.md$)/i, "").replace(/\.md$/i, "")).slice(0, 300);
}
