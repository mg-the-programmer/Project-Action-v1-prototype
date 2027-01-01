"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { call, type Item, type Source, type Kind, type Thread, type Connection } from "@/shared/lib/organizer-client";
import { type Preferences } from "@/shared/types/organizer";
import { useWorkspace } from "@/shared/workspace/use-workspace";
import { SourceRow } from "./components/SourceRow";
import { ConnectionCard } from "./components/ConnectionCard";
import { ItemCard } from "./components/ItemCard";
import { heading } from "./components/heading";
import { empty } from "./components/empty";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { canonicalView, readWorkspaceLocation, workspaceHref } from "./routes";

export function useWorkspaceController() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const params = new URLSearchParams(location.search);
  const initial = readWorkspaceLocation(location);
  const [view, setView] = useState<string>(initial.view);
  const [selected, setSelected] = useState(params.get("id") || "");
  const { state, loading, error, setError, refresh, mutate, busy, refreshError } = useWorkspace();
  const [message, setMessage] = useState(""),
    [menu, setMenu] = useState(false);
  const [filter, setFilter] = useState(
      initial.view === "Review" ? "all" : "project",
    ),
    [query, setQuery] = useState(""),
    [modal, setModal] = useState<Partial<Item> | null>(null),
    [ignore, setIgnore] = useState<Connection | null>(null);
  const [sourceModal, setSourceModal] = useState<Source | null>(null);
  const [readerVersion, setReaderVersion] = useState(Number(params.get("version")) || undefined);
  const [modalVersion, setModalVersion] = useState<number>();
  const [captureThread, setCaptureThread] = useState(
    params.get("thread") || "",
  );
  const [promptedBy, setPromptedBy] = useState(params.get("promptedBy") || "");
  const [recording, setRecording] = useState(false),
    [recorded, setRecorded] = useState<File | null>(null);
  const [recordedUrl, setRecordedUrl] = useState("");
  const [customization, setCustomization] = useState<Preferences | null>(null);
  const recorder = useRef<MediaRecorder | null>(null),
    media = useRef<MediaStream | null>(null);
  const captureForm = useRef<HTMLFormElement>(null);
  const recordingSession = useRef(0);
  const customizationDialog = useRef<HTMLElement>(null);
  function clearCapture() {
    recordingSession.current++;
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
    media.current?.getTracks().forEach((track) => track.stop());
    recorder.current = null;
    media.current = null;
    setRecording(false);
    setRecorded(null);
  }
  useEffect(() => {
    void call("notion/open", "POST", {}).catch((failure) => setError(failure.message));
    if (!customization) return;
    const previous = document.activeElement as HTMLElement | null;
    customizationDialog.current?.querySelector<HTMLInputElement>("input")?.focus();
    return () => previous?.focus();
  }, [!!customization]);
  useEffect(() => () => {
    recordingSession.current++;
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
    media.current?.getTracks().forEach((track) => track.stop());
  }, []);
  useEffect(() => {
    const onPop = () => {
      clearCapture();
      setMenu(false);
      setQuery("");
      setError("");
      setMessage("");
      const route = readWorkspaceLocation(location);
      setView(route.view);
      setSelected(route.selected);
      setReaderVersion(route.version);
      setCaptureThread(route.thread);
      setPromptedBy(route.promptedBy);
      if (route.view === "Review") setFilter("all");
      if (route.view === "Work") setFilter("project");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    const route = readWorkspaceLocation({ pathname, search });
    setView(route.view);
    setSelected(route.selected);
    setReaderVersion(route.version);
    setCaptureThread(route.thread);
    setPromptedBy(route.promptedBy);
  }, [pathname, search]);
  useEffect(() => {
    if (!recorded) {
      setRecordedUrl("");
      return;
    }
    const url = URL.createObjectURL(recorded);
    setRecordedUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [recorded]);
  function go(page: string, item = "", thread = "", version?: number, prompt = "") {
    if (page !== "NewJournal" || thread !== captureThread) clearCapture();
    setView(canonicalView(page));
    setSelected(item);
    setReaderVersion(version);
    setQuery("");
    if (page === "Review") setFilter("all");
    if (page === "Work") setFilter("project");
    setMenu(false);
    setError("");
    setMessage("");
    const url = new URL(location.href);
    url.search = "";
    if (item) url.searchParams.set("id", item);
    if (version) url.searchParams.set("version", String(version));
    if (page === "NewJournal") {
      setCaptureThread(thread);
      setPromptedBy(prompt);
      if (thread) url.searchParams.set("thread", thread);
      if (prompt) url.searchParams.set("promptedBy", prompt);
    }
    router.push(workspaceHref(page, url.searchParams));
  }
  async function act(work: () => Promise<unknown>, success = "Saved.") {
    setError("");
    const result = await mutate(work);
    if (!result.saved) {
      setError(result.error);
      return false;
    }
    setMessage(typeof result.value === "string" ? result.value : success);
    return true;
  }
  const confirmed =
    state?.items.filter((i) => i.status === "confirmed" && !i.hidden) || [];
  const ignoredReviewSources = new Set(state?.sources.filter((source) => source.reviewIgnored).map((source) => source.id));
  const proposals = state?.items.filter((i) => i.status === "suggested" && !ignoredReviewSources.has(i.sourceId ?? "")) || [];
  const work = confirmed.filter((i) => ["project", "idea"].includes(i.kind));
  const tasks = confirmed.filter((i) => i.kind === "task");
  const sourceById = (id?: string) => state?.sources.find((s) => s.id === id);
  function momentSource(item?: Item) {
    const source = sourceById(item?.sourceId);
    const snapshot = source?.versions?.find((entry) => entry.version === item?.sourceVersion);
    return source && snapshot ? { ...source, text: snapshot.text, segments: snapshot.segments } : source;
  }
  const sourceButton = (id?: string, label = "Read original source", version?: number) =>
    id ? (
      <button
        className="oa-text"
        onClick={() => {
          const item = state?.items.find((entry) => entry.id === id);
          const s = sourceById(id) || sourceById(item?.sourceId);
          if (s) { setSourceModal(s); setModalVersion(version || item?.sourceVersion); }
          else if (item) setModal(item);
        }}
      >
        {label} ↗
      </button>
    ) : null;
  const manual = (kind: Kind = "idea", source?: Source, parentId?: string) =>
    setModal({
      kind,
      title: "",
      description: "",
      quote: source?.text.slice(0, 500) || "",
      sourceId: source?.id,
      parentId,
      topic: "",
      lane: "Later",
    });
  async function startRecording() {
    const session = ++recordingSession.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (session !== recordingSession.current) { stream.getTracks().forEach((track) => track.stop()); return false; }
      media.current = stream;
      const r = new MediaRecorder(stream);
      recorder.current = r;
      const chunks: BlobPart[] = [];
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (session !== recordingSession.current) return;
        const mime = r.mimeType || "audio/webm";
        setRecorded(
          new File(
            chunks,
            "Voice journal." + (mime.includes("mp4") ? "mp4" : "webm"),
            { type: mime },
          ),
        );
        setRecording(false);
        recorder.current = null;
        media.current = null;
      };
      r.start();
      setRecording(true);
      setError("");
      return true;
    } catch {
      if (session !== recordingSession.current) return false;
      media.current?.getTracks().forEach((track) => track.stop());
      media.current = null;
      recorder.current = null;
      setRecording(false);
      setError(
        "Microphone access is unavailable. You can upload a recording or write your journal.",
      );
      return false;
    }
  }
  async function capture(e: FormEvent<HTMLFormElement>, mode: string, threadId = captureThread) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    form.set("mode", mode);
    if (mode === "current" && promptedBy) form.set("promptedBy", promptedBy);
    form.delete("files");
    const input = e.currentTarget.elements.namedItem("files");
    const files = input instanceof HTMLInputElement ? input.files : null;
    for (const file of files || []) form.append("files", file);
    if (recorded && mode === "current") form.append("files", recorded);
    const chosenFiles = form.getAll("files") as File[];
    if (String(form.get("text") || "").trim() && (chosenFiles.length > 1 || chosenFiles.some((file) => !/\.(mp3|wav|m4a|ogg|webm|mp4|aac|flac)$/i.test(file.name)))) {
      setError("Use written text on its own, or as the transcript for one audio recording. Import other files separately.");
      return;
    }
    if (
      !form.getAll("files").length &&
      !String(form.get("text") || "").trim()
    ) {
      setError("Upload a journal, record one, or write your reflection first.");
      return;
    }
    if (mode === "current" && recorded && files?.length) {
      setError(
        "Choose your uploaded journal or your new recording. Clear one before saving.",
      );
      return;
    }
    const ok = await act(async () => {
      if (mode === "current") {
        let thread = threadId;
        if (!thread) {
          const created = await call<Thread>("threads", "POST", {
            title: String(form.get("title") || "New reflection"),
          });
          thread = created.id;
          setCaptureThread(thread);
        }
        form.set("threadId", thread);
        const url = new URL(location.href);
        url.searchParams.set("thread", thread);
        history.replaceState(null, "", url);
      }
      const result = await call<{
        duplicates: number;
        sources: Source[];
        batchId?: string;
      }>("upload", "POST", form);
      if (mode === "historical" && result.batchId) setSelected(result.batchId);
      if (mode === "current" && result.duplicates === 1 && result.sources.length === 1) {
        const prior = result.sources[0];
        if (prior?.threadId) {
          setCaptureThread(prior.threadId);
          const url = new URL(location.href);
          url.searchParams.set("thread", prior.threadId);
          history.replaceState(null, "", url);
        } else if (prior) go("Library", prior.id);
      }
      return result.duplicates
        ? `${result.sources.length - result.duplicates} new sources saved. ${result.duplicates} existing sources recognized; their originals and decisions are kept.`
        : "Sources saved. Processing will continue here.";
    }, "Sources saved. Processing will continue here.");
    if (ok) {
      captureForm.current?.reset();
      setRecorded(null);
      if (mode === "current") { setPromptedBy(""); const url = new URL(location.href); url.searchParams.delete("promptedBy"); history.replaceState(null, "", url); }
    }
  }


  function sourceRow(s: Source) {
    return <SourceRow key={s.id} s={s} />;
  }
  function connectionCard(l: Connection) {
    return <ConnectionCard key={l.id} l={l} />;
  }
  function itemCard(i: Item) {
    return <ItemCard key={i.id} i={i} />;
  }
  return {
    mutate, refreshError,
    act, busy, capture, captureForm, captureThread, clearCapture, confirmed, connectionCard, customization, customizationDialog, empty, error, filter, go, heading, ignore, itemCard, loading, manual, menu, message, modal, modalVersion, momentSource, promptedBy, proposals, query, readerVersion, recorded, recordedUrl, recorder, recording, refresh, selected, setCaptureThread, setCustomization, setError, setFilter, setIgnore, setMenu, setMessage, setModal, setModalVersion, setPromptedBy, setQuery, setRecorded, setSelected, setSourceModal, sourceButton, sourceById, sourceModal, sourceRow, startRecording, state, tasks, view, work
  };
}
