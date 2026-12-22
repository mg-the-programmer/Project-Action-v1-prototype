"use client";

import type { ReactNode } from "react";
import type { Source } from "@/shared/types/organizer";

export type ThoughtId = string;
export type InvestigationStage = "choose" | "reflect" | "memory" | "organize" | "done";
export type InvestigationVariant = "A" | "B" | "C";
export type Thought = { id: ThoughtId; title: string; short: string; quote: string; kind: string; color: string; question: string; options: string[]; topic: string; start?: number; status: string };
export type ThoughtGroup = { id: string; title: string; thoughts: Thought[] };
export type InvestigationMemory = { title: string; quote: string; reason: string; source?: Source; start?: number };
export function formatTime(seconds: number) { const value = Math.max(0, Math.floor(seconds)); return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`; }

export type JournalInvestigationModel = {
  source: Source;
  thoughts: Thought[];
  groups: ThoughtGroup[];
  completedIds: string[];
  memory?: InvestigationMemory;
  openOriginal: (query?: string) => void;
  stage: InvestigationStage;
  thought: Thought;
  selected: ThoughtId;
  reply: string;
  task: string;
  category: string;
  memorySeen: boolean;
  memoryRelevant: boolean | null;
  relevanceReason: string;
  feedbackOpen: boolean;
  outcome: "step" | "idea" | "saved" | null;
  transcriptOpen: boolean;
  voiceAnswer: ReactNode;
  selectThought: (id: ThoughtId) => void;
  setReply: (value: string) => void;
  setTask: (value: string) => void;
  setCategory: (value: string) => void;
  next: () => void;
  back: () => void;
  saveForLater: () => void;
  keepIdea: () => void;
  acceptStep: () => void;
  openMemory: () => void;
  closeMemory: () => void;
  markRelevant: () => void;
  setFeedbackOpen: (open: boolean) => void;
  setRelevanceReason: (reason: string) => void;
  dismissMemory: () => void;
  setTranscriptOpen: (open: boolean) => void;
  restart: () => void;
};

export function SketchIcon({ name, size = 24 }: { name: "spark" | "arrow" | "mic" | "play" | "check" | "leaf" | "thought" | "pause" | "close" | "book"; size?: number }) {
  const paths: Record<string, ReactNode> = {
    spark: <><path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z" /><path d="m20 2 .5 2 2 .5-2 .5-.5 2-.5-2-2-.5 2-.5Z" /></>,
    arrow: <><path d="M3 12c5-1 10 1 17 0M14 5l7 7-7 7" /></>,
    mic: <><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></>,
    play: <path d="m9 5 11 7-11 7Z" />,
    pause: <><path d="M9 5v14M16 5v14" /></>,
    check: <path d="m4 12 5 6L21 5" />,
    leaf: <><path d="M20 3C8 1 1 10 6 17c7 6 15-1 14-14ZM5 21l11-12" /></>,
    thought: <><path d="M5 17c-7-10 6-19 15-10 6 9-3 14-12 11l-5 3Z"/><path d="M7 10h10M8 14h7"/></>,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    book: <><path d="M12 5c-4-3-7-3-10-2v16c4-1 7 0 10 2 3-2 6-3 10-2V3c-3-1-6-1-10 2ZM12 5v16" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

export const stages: { key: InvestigationStage; label: string }[] = [{ key: "choose", label: "Notice" }, { key: "reflect", label: "Untangle" }, { key: "memory", label: "Connect" }, { key: "organize", label: "Choose" }, { key: "done", label: "Leave lighter" }];

export function StageProgress({ model }: { model: JournalInvestigationModel }) {
  const visibleStages = stages.filter((stage) => stage.key !== "memory" || model.memory);
  const index = visibleStages.findIndex((stage) => stage.key === model.stage);
  return <div className="ji-progress" aria-label={`Reflection stage ${index + 1} of ${visibleStages.length}: ${visibleStages[index]?.label}`}><div className="ji-progress-track"><span style={{ width: `${(index + 1) / visibleStages.length * 100}%` }} /></div><span>{visibleStages[index]?.label} <span className="ji-progress-count">{index + 1} / {visibleStages.length}</span></span></div>;
}

export function Transcript({ model }: { model: JournalInvestigationModel }) {
  return <div className="ji-transcript"><button className="ji-link" type="button" onClick={() => model.openOriginal()}><SketchIcon name="book" size={16} /> Open complete journal ↗</button></div>;
}
