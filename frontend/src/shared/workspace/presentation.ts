import type { Source } from "@/shared/types/organizer";

export const labels: Record<string, string> = {
  project: "Projects",
  idea: "Ideas",
  learning: "Learnings",
  question: "Open questions",
  example: "Examples",
  task: "Tasks",
  belief: "Persona",
  goal: "Direction",
  achievement: "Achievements",
  happy: "Happy moments",
  cue: "Recall cues",
  context: "Needs context",
};

export const date = (d: string) =>
  new Date(d).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

export const statusLabel = (s: string) =>
  ({
    saved: "Queued",
    transcribing: "Transcribing",
    analyzing: "Finding context",
    ready: "Ready",
    failed: "Needs attention",
    "needs-transcript": "Needs transcript",
  })[s] || s;

export const audio = (source: Pick<Source, "id">, start?: number) =>
  `/api/sources/${source.id}/audio${start !== undefined && Number.isFinite(start) && start >= 0 ? "#t=" + start : ""}`;

const fileSizeNumber = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

export function formatFileSize(bytes: number) {
  if (bytes >= 1024 ** 2) return `${fileSizeNumber.format(bytes / 1024 ** 2)} MiB`;
  if (bytes >= 1024) return `${fileSizeNumber.format(bytes / 1024)} KiB`;
  return `${fileSizeNumber.format(bytes)} B`;
}
