// Browser-safe organizer contracts and pure helpers shared by the dashboard
// and the preserved TypeScript implementation.
export const kinds = [
  "project",
  "idea",
  "learning",
  "question",
  "example",
  "task",
  "belief",
  "goal",
  "achievement",
  "happy",
  "cue",
] as const;
export type Kind = (typeof kinds)[number];
export type Lane = "Now" | "Next" | "Later";
export type Segment = { text: string; start: number; end?: number; wordStarts?: number[] };
export type CaptureProvenance = { client?: string; chat_id?: string; chat_title?: string; source_urls?: string[] };
export type JournalNote = { id: string; text: string; at: string; updatedAt?: string; provenance?: CaptureProvenance; history?: { text: string; at: string }[] };
export type Source = {
  additionalNotes?: JournalNote[];
  provenance?: CaptureProvenance;
  captureKey?: string;
  id: string;
  title: string;
  type: "journal" | "note";
  origin: "historical" | "current" | "notion";
  text: string;
  createdAt: string;
  digest: string;
  fileName?: string;
  notionPageId?: string;
  notionUrl?: string;
  importIdentity?: string;
  identityWarning?: string;
  importedAt?: string;
  recordedAt?: string;
  notionLastEditedAt?: string;
  notionLastSyncedAt?: string;
  reviewIgnored?: boolean;
  audioFile?: string;
  audioType?: string;
  originalFile?: string;
  transcriptFile?: string;
  batchId?: string;
  threadId?: string;
  promptedBy?: string;
  status:
    | "saved"
    | "transcribing"
    | "analyzing"
    | "ready"
    | "failed"
    | "needs-transcript";
  error?: string;
  segments: Segment[];
  analyzedDigest?: string;
  analysisVersion?: number;
  analyzedAt?: string;
  retranscriptionPending?: boolean;
  retranscribedAt?: string;
  transcriptionModel?: string;
  sourceVersion?: number;
  contextDigest?: string;
  memoryCoverage?: {method:string;error?:string};
  versions?: { text: string; digest: string; segments: Segment[]; at: string; originalFile?: string; version: number }[];
};
export type Item = {
  provenance?: CaptureProvenance;
  captureKey?: string;
  event?: string;
  meaning?: string;
  lesson?: string;
  eventDate?: string;
  reuseEligible?: boolean;
  topicIds?: string[];
  proposedTopics?: {title:string;description:string}[];
  topicPlacementReason?: string;
  id: string;
  kind: Kind | "context";
  proposalKind?: Kind | "context";
  title: string;
  description: string;
  sourceId?: string;
  sourceVersion?: number;
  quote: string;
  status: "suggested" | "confirmed" | "dismissed";
  lane: Lane;
  parentId?: string;
  done: boolean;
  hidden: boolean;
  topic: string;
  currentState?: string;
  outcome?: string;
  motivation?: string;
  nextTaskId?: string;
  directionType?: "mission" | "goal" | "strategy" | "challenge" | "narrative";
  finishCriteria?: string;
  goalIds?: string[];
  personaType?: "belief" | "value" | "framework";
  theme?: string;
  directionIds?: string[];
  createdAt: string;
  start?: number;
  history: (Partial<Omit<Item, "history">> & { title: string; description: string; at: string })[];
};
export type Connection = {
  origin?: "user" | "ai";
  history?: {label:string;reason:string;status:string;at:string}[];
  id: string;
  from: string;
  to: string;
  label: string;
  reason: string;
  fromQuote: string;
  toQuote: string;
  fromVersion?: number;
  toVersion?: number;
  status: "suggested" | "confirmed" | "irrelevant";
  comments: { text: string; at: string }[];
};
export type Thread = {
  id: string;
  title: string;
  status: "reflecting" | "finished";
  createdAt: string;
  error?: string;
  busy?: boolean;
  memoryCoverage?: {method:string;error?:string};
};
export type BatchFile = {
  name: string;
  size: number | null;
  sourceId: string;
  hasAudio: boolean;
};
export type Batch = {
  id: string;
  title: string;
  createdAt: string;
  sourceIds: string[];
  files?: BatchFile[];
};
export type Recreation = { id: string; momentId: string; scenario: string; prompt: string; createdAt: string; status: "generating" | "ready" | "failed"; error?: string; file?: string; mimeType?: string };
export const homeSections = ["attention", "work", "recent", "learnings"] as const;
export type HomeSection = (typeof homeSections)[number];
export type Preferences = {
  sections: HomeSection[];
  title: string;
  theme: "light" | "dark" | "system";
  width: "wide" | "comfortable";
  density: "comfortable" | "compact";
  sidebar: "shown" | "hidden";
};
export const defaultPreferences = (): Preferences => ({
  sections: ["attention", "work"],
  title: "A place for what’s on your mind.",
  theme: "light",
  width: "wide",
  density: "comfortable",
  sidebar: "shown",
});
export type Workspace = {
  todos?: Todo[];
  baseline?: {ready:boolean;markedAt?:string};
  topics?: Topic[];
  version: 1;
  sources: Source[];
  notion?: NotionState;
  items: Item[];
  links: Connection[];
  threads: Thread[];
  batches: Batch[];
  preferences: Preferences;
  revision: number;
  recreations?: Recreation[];
};
export type NotionSelection = { id: string; type: "page" | "data_source" | "database" };
export type NotionState = { selected: NotionSelection[]; syncOnOpen: boolean; busy: boolean; lastAttempt?: string; lastSuccess?: string; error?: string; summary?: { imported: number; updated: number; unchanged: number; excluded: number } };
export type Topic = {id:string;title:string;description:string;createdAt:string};
export type TodoFocus = "creative" | "productive";
export type TodoJournal = { sourceId: string; version: number; quote: string };
export type Todo = {
  id: string; title: string; done: boolean; createdAt: string; completedAt?: string;
  focus?: TodoFocus; journal?: TodoJournal; taskId?: string;
};
export const emptyWorkspace = (): Workspace => ({
  version: 1,
  sources: [],
  items: [],
  links: [],
  threads: [],
  batches: [],
  preferences: defaultPreferences(),
  revision: 0,
});
export const now = () => new Date().toISOString();
export const id = () => crypto.randomUUID();

export function evidenceExists(text: string, quote: string) {
  // Whitespace normalization permits transcription formatting; words and case remain original.
  return (
    !!quote.trim() &&
    text.replace(/\s+/gu, " ").includes(quote.replace(/\s+/gu, " ").trim())
  );
}
export function passageTiming(
  source: Pick<Source, "text" | "segments">,
  quote: string,
): { start: number; end?: number } | undefined {
  if (!evidenceExists(source.text, quote)) return;
  const text = source.text.replace(/\s+/gu, " ");
  const normalizedQuote = quote.replace(/\s+/gu, " ").trim();
  const begin = text.indexOf(normalizedQuote);
  const final = begin + normalizedQuote.length - 1;
  let start: number | undefined;
  let cursor = 0;
  for (const segment of source.segments) {
    const passage = segment.text.replace(/\s+/gu, " ").trim();
    if (!passage || !Number.isFinite(segment.start) || segment.start < 0) continue;
    const offset = text.indexOf(passage, cursor);
    if (offset < 0) continue;
    cursor = offset + passage.length;
    if (start === undefined && offset <= begin && begin < cursor) {
      const wordIndex = passage.slice(0, begin - offset).split(" ").length - 1;
      start = segment.wordStarts?.[wordIndex] ?? segment.start;
    } else if (start === undefined && begin < offset && offset <= final) {
      start = segment.start;
    }
    if (start !== undefined && offset <= final && final < cursor) {
      const finalWord = passage.slice(0, final - offset + 1).split(" ").length - 1;
      const end = segment.wordStarts?.[finalWord + 1] ?? segment.end;
      return { start, end: end !== undefined && Number.isFinite(end) && end > start ? end : undefined };
    }
    if (offset > final) break;
  }
  return start === undefined ? undefined : { start };
}

export function passageStart(source: Pick<Source, "text" | "segments">, quote: string) {
  return passageTiming(source, quote)?.start;
}

export function words(text: string) {
  const stop = new Set(
    "this that with from have just want about would could should been they them then what when where there your does some into also more only very myself really think like know".split(
      " ",
    ),
  );
  return new Set(
    (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(
      (w) => w.length > 3 && !stop.has(w),
    ),
  );
}
export function findRelated(state: Workspace, current: Source[], limit = 8) {
  const currentIds = new Set(current.map((s) => s.id));
  const currentWords = words(current.map((s) => s.text).join(" "));
  return state.sources
    .filter(
      (s) =>
        s.text &&
        !currentIds.has(s.id) &&
        (!s.threadId || !current.some((c) => c.threadId === s.threadId)),
    )
    .map((source) => ({
      source,
      score: [...words(source.title + " " + source.text)].filter((w) =>
        currentWords.has(w),
      ).length,
    }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.source.createdAt.localeCompare(a.source.createdAt),
    )
    .slice(0, limit)
    .map((r) => r.source);
}
