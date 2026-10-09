import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  call,
  type AppState,
  type Item,
  type Source,
  type Kind,
  type Thread,
  type Connection,
} from "./organizer-api";
import { defaultPreferences, homeSections, kinds, passageStart, type HomeSection, type Preferences } from "../../organizer/model";
import { LegacyDashboard } from "./App";
import { WorkspaceBackup } from "./WorkspaceBackup";
import { MemoryRecreations } from "./MemoryRecreations";
import { SourceEvidence } from "./SourceEvidence";
import { AskMemory } from "./AskMemory";
import { WorkspaceGraph } from "./WorkspaceGraph";
import { NotionSettings } from "./NotionSettings";
import "./Organizer.css";

const labels: Record<string, string> = {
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
const navigation = [
  ["Home", "⌂", "Home"],
  ["Batch", "↑", "Import old journals & notes"],
  ["NewJournal", "＋", "New journal"],
  ["Review", "✓", "Review inbox"],
  ["Library", "▤", "Journals & notes"],
  ["Work", "□", "Projects & ideas"],
  ["Learnings", "◇", "Learnings"],
  ["Examples", "◈", "Examples"],
  ["Graph", "⋈", "Graph & connections"],
  ["Buddy", "✦", "Your buddy"],
  ["Achievements", "☆", "Wall of fame"],
  ["Morning", "☀", "Happy mornings"],
  ["Direction", "↗", "Direction"],
  ["Persona", "○", "Persona"],
  ["Ask", "?", "Ask"],
  ["Insights", "▥", "Insights"],
  ["Settings", "⚙", "Settings"],
];
const date = (d: string) =>
  new Date(d).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
const statusLabel = (s: string) =>
  ({
    saved: "Queued",
    transcribing: "Transcribing",
    analyzing: "Finding context",
    ready: "Ready",
    failed: "Needs attention",
    "needs-transcript": "Needs transcript",
  })[s] || s;
const audio = (source: Source, start?: number) =>
  `/api/sources/${source.id}/audio${start !== undefined ? "#t=" + Math.max(0, start - 5) : ""}`;

export default function Organizer() {
  const params = new URLSearchParams(location.search);
  const [view, setView] = useState(params.get("view") || "Home");
  const [selected, setSelected] = useState(params.get("id") || "");
  const [state, setState] = useState<AppState>();
  const [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [menu, setMenu] = useState(false);
  const [filter, setFilter] = useState(
      params.get("view") === "Review" ? "all" : "project",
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
  const [homeProject, setHomeProject] = useState("");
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

  async function refresh() {
    const s = await call<AppState>("workspace");
    setState(s);
    setLoading(false);
    return s;
  }
  useEffect(() => {
    refresh().catch((e) => {
      setError(e.message);
      setLoading(false);
    });
    const timer = setInterval(() => void refresh().catch(() => {}), 2500);
    return () => {
      clearInterval(timer);
      recordingSession.current++;
      if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
      media.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(() => {
    const onPop = () => {
      clearCapture();
      setMenu(false);
      setQuery("");
      setError("");
      setMessage("");
      const p = new URLSearchParams(location.search);
      setView(p.get("view") || "Home");
      setSelected(p.get("id") || "");
      setReaderVersion(Number(p.get("version")) || undefined);
      setCaptureThread(p.get("thread") || "");
      setPromptedBy(p.get("promptedBy") || "");
      if (p.get("view") === "Review") setFilter("all");
      if (p.get("view") === "Work") setFilter("project");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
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
    setView(page);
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
    url.searchParams.set("view", page);
    if (item) url.searchParams.set("id", item);
    if (version) url.searchParams.set("version", String(version));
    if (page === "NewJournal") {
      setCaptureThread(thread);
      setPromptedBy(prompt);
      if (thread) url.searchParams.set("thread", thread);
      if (prompt) url.searchParams.set("promptedBy", prompt);
    }
    history.pushState(null, "", url);
    window.scrollTo(0, 0);
  }
  async function act(work: () => Promise<unknown>, success = "Saved.") {
    setBusy(true);
    setError("");
    try {
      const result = await work();
      await refresh();
      setMessage(typeof result === "string" ? result : success);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save this change.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  const confirmed =
    state?.items.filter((i) => i.status === "confirmed" && !i.hidden) || [];
  const proposals = state?.items.filter((i) => i.status === "suggested") || [];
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
      if (session !== recordingSession.current) { stream.getTracks().forEach((track) => track.stop()); return; }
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
    } catch {
      if (session !== recordingSession.current) return;
      media.current?.getTracks().forEach((track) => track.stop());
      media.current = null;
      recorder.current = null;
      setRecording(false);
      setError(
        "Microphone access is unavailable. You can upload a recording or write your journal.",
      );
    }
  }
  async function capture(e: FormEvent<HTMLFormElement>, mode: string) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    form.set("mode", mode);
    if (mode === "current" && promptedBy) form.set("promptedBy", promptedBy);
    form.delete("files");
    const files = (
      e.currentTarget.elements.namedItem("files") as HTMLInputElement
    ).files;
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
        let thread = captureThread;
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
      if (mode === "current" && result.duplicates === result.sources.length) {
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
  function heading(title: string, subtitle: string, action?: React.ReactNode) {
    return (
      <header className="oa-heading">
        <div>
          <p className="oa-eyebrow">
            Project Action · your thoughts, connected
          </p>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        {action}
      </header>
    );
  }
  function empty(title: string, text: string, children?: React.ReactNode) {
    return (
      <section className="oa-empty">
        <h2>{title}</h2>
        <p>{text}</p>
        {children && <div className="oa-actions">{children}</div>}
      </section>
    );
  }
  function sourceRow(s: Source) {
    return (
      <article key={s.id} className="oa-source-row">
        <button className="oa-text" onClick={() => go("Library", s.id)}>
          <strong>{s.title}</strong>
          <small>
            {s.type === "note" ? "Note" : "Journal"} · {date(s.createdAt)}
          </small>
        </button>
        <span className={"oa-badge " + (s.status === "failed" ? "warn" : "")}>
          {statusLabel(s.status)}
        </span>
        {s.status === "failed" && (
          <button
            disabled={busy}
            onClick={() =>
              void act(
                () => call(`sources/${s.id}/retry`, "POST", {}),
                "Retry queued.",
              )
            }
          >
            Retry
          </button>
        )}
      </article>
    );
  }

  function home() {
    const sections = state!.preferences.sections;
    const attention = state!.sources.filter((source) => ["failed", "needs-transcript"].includes(source.status)).length;
    const processing = state!.sources.filter((source) => ["saved", "transcribing", "analyzing"].includes(source.status)).length;
    const chosen = work.find((item) => item.id === homeProject) || work[0];
    const sectionContent: Record<HomeSection, React.ReactNode> = {
      attention: <section className="oa-home-section" aria-label="Review and processing overview">
        <div className="oa-summary">
          <button onClick={() => go("Review")}><b>{proposals.length}</b><span>thoughts to review</span></button>
          <button onClick={() => go("Buddy")}><b>{state!.links.filter((link) => link.status === "suggested").length}</b><span>connections to consider</span></button>
          <button onClick={() => go("Batch")}><b>{attention}</b><span>sources need attention · {processing} processing</span></button>
          <button onClick={() => go("Library")}><b>{state!.sources.length}</b><span>journals & notes saved</span></button>
        </div>
      </section>,
      work: <section className="oa-home-section">
        <div className="oa-section-heading">
          <div><h2>Your focus</h2><p className="oa-muted">{work.length} projects & ideas · showing up to 2 per lane</p></div>
          <button className="oa-text" onClick={() => manual("project")}>＋ Add project or idea</button>
        </div>
        <div className="oa-lanes">
          {(["Now", "Next", "Later"] as const).map((lane) => {
            const inLane = work.filter((item) => item.lane === lane);
            return <section key={lane}>
              <h3>{lane}<small>{inLane.length} total</small></h3>
              {inLane.slice(0, 2).map((item) => {
                const next = tasks.find((task) => task.id === item.nextTaskId && task.parentId === item.id && !task.done) || tasks.find((task) => task.parentId === item.id && !task.done);
                return <article className="oa-work-card" key={item.id}>
                  <div className="oa-home-card-top"><span className="oa-eyebrow">{item.kind}</span>
                    <select disabled={busy} aria-label={`Priority for ${item.title}`} value={item.lane} onChange={(event) => void act(() => call(`items/${item.id}`, "PATCH", { lane: event.target.value }))}>
                      {["Now", "Next", "Later"].map((value) => <option key={value}>{value}</option>)}
                    </select>
                  </div>
                  <button className="oa-title-button" title={item.title} onClick={() => go("Work", item.id)}>{item.title}</button>
                  <p title={next?.title}>{next ? next.title : "Choose the next step when you are ready."}</p>
                </article>;
              })}
              {!inLane.length && <p className="oa-muted">Room to choose your focus.</p>}
              {inLane.length > 2 && <button className="oa-text" onClick={() => go("Work")}>See all {inLane.length} in Projects & ideas →</button>}
            </section>;
          })}
        </div>
        {!!work.length && <details className="oa-home-context">
          <summary>Inspect a project or idea here</summary>
          <label>Project or idea<select value={chosen?.id || ""} onChange={(event) => setHomeProject(event.target.value)}>
            {work.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select></label>
          {chosen && <div>
            <h3>{chosen.title}</h3><p>{chosen.motivation || chosen.description || "No starting context saved yet."}</p>
            {chosen.currentState && <p><strong>Current state:</strong> {chosen.currentState}</p>}{chosen.outcome && <p><strong>Desired outcome:</strong> {chosen.outcome}</p>}
            {chosen.quote && <blockquote>{chosen.quote}</blockquote>}
            {sourceButton(chosen.sourceId, "Read starting source")}
            <div className="oa-home-task-list">
              {tasks.filter((task) => task.parentId === chosen.id && !task.done).slice(0, 3).map((task) => <label className="oa-check" key={task.id}>
                <input type="checkbox" disabled={busy} checked={task.done} onChange={(event) => void act(() => call(`items/${task.id}`, "PATCH", { done: event.target.checked }))} />{task.title}
              </label>)}
              <p className="oa-muted">{tasks.filter((task) => task.parentId === chosen.id && !task.done).length} open tasks · showing up to 3</p>
            </div>
            <h3>Related examples</h3>
            {confirmed.filter((item) => item.kind === "example" && (
              item.parentId === chosen.id || state!.links.some((link) => link.status === "confirmed" &&
                ((link.from === chosen.id && link.to === item.id) || (link.to === chosen.id && link.from === item.id)))
            )).slice(0, 3).map((item) => <article className="oa-record" key={item.id}><h3>{item.title}</h3><p>{item.description}</p>{sourceButton(item.sourceId)}</article>)}
            <p className="oa-muted">Showing up to 3 explicitly connected examples.</p>
            <button className="oa-text" onClick={() => go("Work", chosen.id)}>Open project or idea →</button>
          </div>}
        </details>}
      </section>,
      recent: <section className="oa-home-section"><div className="oa-section-heading"><h2>Recent journals & notes</h2><button className="oa-text" onClick={() => go("Library")}>See all {state!.sources.length}</button></div>
        <p className="oa-muted">Showing up to 3 most recently saved sources.</p>
        {state!.sources.slice(-3).reverse().map(sourceRow)}
        {!state!.sources.length && <p>Import old journals or write a new one to start your library.</p>}
      </section>,
      learnings: <section className="oa-home-section"><div className="oa-section-heading"><h2>Learnings to return to</h2><button className="oa-text" onClick={() => go("Learnings")}>See all</button></div>
        <p className="oa-muted">{confirmed.filter((item) => item.kind === "learning").length} learnings · showing up to 3</p>
        {confirmed.filter((item) => item.kind === "learning").slice(-3).map((item) => <div className="oa-record" key={item.id}><h3>{item.title}</h3><p>{item.description}</p>{sourceButton(item.sourceId)}</div>)}
        {!confirmed.some((item) => item.kind === "learning") && <p>Keep a takeaway from a journal, or write one in Learnings.</p>}
      </section>,
    };
    return <div className="oa-home">
      {heading(state!.preferences.title, "See what needs a decision, then choose where to focus.",
        <div className="oa-heading-actions"><button onClick={() => setCustomization({ ...state!.preferences })}>Customize Home</button><button className="oa-primary" onClick={() => go("NewJournal")}>Add a journal</button></div>)}
      {!state!.sources.length && !work.length && <div className="oa-home-start"><p>Your workspace starts with your own thoughts.</p><button className="oa-text" onClick={() => go("Batch")}>Import earlier journals & notes →</button></div>}
      {sections.map((section) => <div key={section}>{sectionContent[section]}</div>)}
      {!sections.length && <p>All Home sections are hidden. Choose sections in Customize Home.</p>}
    </div>;
  }
  function customizeDialog() {
    if (!customization) return null;
    const names: Record<HomeSection, string> = { attention: "Review & processing overview", work: "Now / Next / Later", recent: "Recent journals & notes", learnings: "Recent learnings" };
    function move(section: HomeSection, delta: number) {
      const order = [...customization!.sections];
      const position = order.indexOf(section), target = position + delta;
      [order[position], order[target]] = [order[target], order[position]];
      setCustomization({ ...customization!, sections: order });
    }
    return <div className="oa-modal-backdrop">
      <section ref={customizationDialog} className="oa-modal" role="dialog" aria-modal="true" aria-label="Customize Home" onKeyDown={(event) => {
        if (event.key === "Escape" && !busy) setCustomization(null);
        if (event.key === "Tab") {
          const controls = customizationDialog.current?.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), select:not(:disabled)");
          if (!controls?.length) return;
          const first = controls[0], last = controls[controls.length - 1];
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
      }}>
        <div className="oa-section-heading"><h2>Make room for what matters.</h2><button aria-label="Close customization" disabled={busy} onClick={() => setCustomization(null)}>×</button></div>
        <form onSubmit={async (event) => { event.preventDefault(); if (await act(() => call("preferences", "PATCH", customization), "Workspace appearance saved.")) setCustomization(null); }}>
          <label>Home title<input autoFocus required maxLength={120} value={customization.title} onChange={(event) => setCustomization({ ...customization, title: event.target.value })} /></label>
          <div className="oa-two-col">
            {(["theme", "width", "density", "sidebar"] as const).map((setting) => <label key={setting}>{({ theme: "Theme", width: "Page width", density: "Row density", sidebar: "Sidebar" })[setting]}
              <select value={customization[setting]} onChange={(event) => setCustomization({ ...customization, [setting]: event.target.value })}>
                {({ theme: ["light", "dark", "system"], width: ["wide", "comfortable"], density: ["comfortable", "compact"], sidebar: ["shown", "hidden"] })[setting].map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
              </select>
            </label>)}
          </div>
          <h3>Home sections</h3><p className="oa-muted">Choose sections, then move visible sections into your preferred order.</p>
          {[...customization.sections, ...homeSections.filter((section) => !customization.sections.includes(section))].map((section) => {
            const position = customization.sections.indexOf(section);
            return <div className="oa-section-choice" key={section}><label className="oa-check"><input type="checkbox" checked={position >= 0} onChange={(event) => setCustomization({ ...customization, sections: event.target.checked ? [...customization.sections, section] : customization.sections.filter((value) => value !== section) })} />{names[section]}</label>
              {position >= 0 && <div><button type="button" disabled={position === 0} aria-label={`Move ${names[section]} up`} onClick={() => move(section, -1)}>↑</button><button type="button" disabled={position === customization.sections.length - 1} aria-label={`Move ${names[section]} down`} onClick={() => move(section, 1)}>↓</button></div>}
            </div>;
          })}
          {error && <p role="alert" className="oa-error">{error}</p>}
          <div className="oa-actions"><button className="oa-primary" disabled={busy}>Save appearance</button><button type="button" disabled={busy} onClick={() => setCustomization(defaultPreferences())}>Reset to defaults</button><button type="button" disabled={busy} onClick={() => setCustomization(null)}>Cancel</button></div>
        </form>
      </section>
    </div>;
  }
  function batch() {
    const historical = state!.sources.filter((source) => source.origin !== "current");
    const indexed = historical.filter((source) => source.status === "ready").length;
    const failed = historical.filter((source) => ["failed", "needs-transcript"].includes(source.status)).length;
    const processing = historical.filter((source) => ["saved", "transcribing", "analyzing"].includes(source.status)).length;
    const historicalReview = proposals.filter((item) => historical.some((source) => source.id === item.sourceId)).length;
    const b =
      state!.batches.find((b) => b.id === selected) || state!.batches.at(-1);
    const sources = b
      ? state!.sources.filter((s) => b.sourceIds.includes(s.id))
      : [];
    const reviewCount = proposals.filter((i) =>
      sources.some((s) => s.id === i.sourceId),
    ).length;
    return (
      <>
        {heading(
          "Bring your earlier thoughts together.",
          "Import → process → review → organize. The originals stay with you.",
        )}
        <ol className="oa-steps">
          <li className="active">1 · Import</li>
          <li>2 · Review structure</li>
          <li>3 · Connected knowledge</li>
        </ol>
        <section className="oa-baseline"><div className="oa-section-heading"><h2>Historical context coverage</h2><span className="oa-badge">{state!.baseline?.ready ? "Marked ready by you" : "Building your context"}</span></div><p>{historical.length} saved sources · {indexed} indexed · {failed} need attention · {processing} processing · {historicalReview} suggestions awaiting review</p><p className="oa-muted">{historical.length ? "Readiness is your choice; failed or unreviewed material means coverage is still partial." : "Your baseline is empty. You can start a new journal now and add older context later."}</p><div className="oa-actions"><button disabled={busy} onClick={() => void act(() => call("baseline", "PATCH", { ready: !state!.baseline?.ready }), state!.baseline?.ready ? "Baseline reopened for more context." : "Baseline readiness saved. Coverage remains visible.")}>{state!.baseline?.ready ? "Keep building this baseline" : "Mark available context ready"}</button><button className="oa-text" onClick={() => go("NewJournal")}>Start a new journal →</button></div></section>
        <div className="oa-two-col">
          <form
            ref={captureForm}
            className="oa-panel"
            onSubmit={(e) =>
              void capture(e, "historical").catch((e) => setError(e.message))
            }
          >
            <h2>Old journals & notes</h2>
            <p>
              Choose audio, transcripts or Markdown exports from Notion.
              Identical files are recognized.
            </p>
            <label>
              Batch name
              <input
                name="title"
                placeholder="e.g. Creative reflections · last year"
              />
            </label>
            <label>
              Choose multiple files
              <input
                type="file"
                name="files"
                multiple
                accept=".txt,.md,.json,.m4a,.mp3,.mp4,.wav,.webm,.ogg,.flac"
                required
              />
            </label>
            <p className="oa-muted">
              Up to 30 files · 50 MB per file · 55 MB per upload
            </p>
            <button className="oa-primary" disabled={busy}>
              {busy ? "Saving…" : "Import and analyze"}
            </button>
          </form>
          <aside className="oa-context">
            <h2>A place for each thought.</h2>
            <p>
              Projects · Ideas · Learnings · Open questions · Examples ·
              Connections
            </p>
            <p>
              AI proposes a structure. You decide what belongs, what needs
              context, and which relationships matter.
            </p>
            <button
              onClick={() =>
                void act(
                  () => call("import-existing", "POST", {}),
                  "Existing knowledge imported. Review the new suggestions.",
                )
              }
              disabled={busy}
            >
              Bring in existing knowledge
            </button>
            <p className="oa-muted">
              Reads your existing configured Supabase journal and note entries.
            </p>
          </aside>
        </div>
        {state!.batches.length > 0 && (
          <section className="oa-batch-status">
            <div className="oa-section-heading">
              <h2>Batch progress</h2>
              <select
                aria-label="Select import batch"
                value={b?.id}
                onChange={(e) => setSelected(e.target.value)}
              >
                {state!.batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title} · {date(b.createdAt)}
                  </option>
                ))}
              </select>
            </div>
            <p>
              {sources.filter((s) => s.status === "ready").length} ready ·{" "}
              {sources.filter((s) => s.status === "failed").length} need
              attention · {reviewCount} suggestions awaiting review
            </p>
            {sources.map(sourceRow)}
            <div className="oa-actions">
              <button
                className="oa-primary"
                onClick={() => {
                  setFilter("all");
                  go("Review", b!.id);
                }}
              >
                Review this batch
              </button>
              <button onClick={() => go("Work")}>See organized thoughts</button>
              <button onClick={() => go("NewJournal")}>
                Reflect on a new journal →
              </button>
            </div>
          </section>
        )}
      </>
    );
  }
  function connectionCard(l: Connection) {
    const fromItem = state!.items.find((item) => item.id === l.from), toItem = state!.items.find((item) => item.id === l.to);
    const from = sourceById(l.from) || sourceById(fromItem?.sourceId);
    const toOriginal = sourceById(l.to) || sourceById(toItem?.sourceId);
    const version = l.toVersion || toItem?.sourceVersion;
    const snapshot = toOriginal?.versions?.find((entry) => entry.version === version);
    const to = toOriginal && snapshot ? { ...toOriginal, text: snapshot.text, segments: snapshot.segments } : toOriginal;
    return (
      <article className="oa-recall" key={l.id}>
        <div className="oa-eyebrow">
          ✦{" "}
          {l.status === "confirmed"
            ? "A connection you kept"
            : "Your buddy · possible connection"}
        </div>
        <h3>
          {to?.title || confirmed.find((i) => i.id === l.to)?.title || l.label}
        </h3>
        <p>{l.reason}</p>
        {l.toQuote && <blockquote>{l.toQuote}</blockquote>}
        {to?.audioFile && (
          <div>
            <p className="oa-muted">
              {passageStart(to, l.toQuote) !== undefined
                ? "Listen around this moment"
                : "Listen to the original journal"}
            </p>
            <audio controls src={audio(to, passageStart(to, l.toQuote))} />
          </div>
        )}
        <div className="oa-actions">
          {sourceButton(to?.id || toItem?.id, "Revisit this moment", version)}
          {to && <button disabled={busy} onClick={async () => {
            const thread = state!.threads.find((entry) => entry.id === from?.threadId);
            if (thread?.busy) { setError("Wait for this reflection to finish organizing before adding a follow-up."); return; }
            if (thread?.status === "finished" && !(await act(() => call(`threads/${thread.id}/reopen`, "POST", {}), "Reflection reopened; approved work is kept."))) return;
            go("NewJournal", "", thread?.id || "", undefined, to.id);
          }}>Add a journal from this reminder</button>}
          {l.status !== "confirmed" && (
            <button
              disabled={busy}
              onClick={() =>
                void act(
                  () => call(`links/${l.id}`, "PATCH", { status: "confirmed" }),
                  "Connection kept.",
                )
              }
            >
              Keep connection
            </button>
          )}
          <button className="oa-text" onClick={() => setIgnore(l)}>
            Mark irrelevant
          </button>
        </div>
        <details>
          <summary>What reminded me of this?</summary>
          <p>{l.label}</p>
          {l.fromQuote && <blockquote>{l.fromQuote}</blockquote>}
          {sourceButton(from?.id || fromItem?.id, from ? "Read this journal" : "Inspect the saved statement", l.fromVersion || fromItem?.sourceVersion)}
        </details>
      </article>
    );
  }
  function newJournal() {
    const thread = state!.threads.find((t) => t.id === captureThread);
    const sources = state!.sources.filter((s) => s.threadId === captureThread);
    const links = state!.links.filter(
      (l) => sources.some((s) => s.id === l.from) && l.status !== "irrelevant",
    );
    const processing = sources.some((s) =>
      ["saved", "transcribing", "analyzing"].includes(s.status),
    );
    return (
      <>
        {heading(
          "Think it through, with your past beside you.",
          "Capture the thought → hear from your buddy → add a follow-up → finish & organize.",
        )}
        <div className="oa-thread-picker">
          <label>
            Reflection
            <select
              value={captureThread}
              onChange={(e) => {
                clearCapture();
                setCaptureThread(e.target.value);
                setPromptedBy("");
                const url = new URL(location.href);
                if (e.target.value)
                  url.searchParams.set("thread", e.target.value);
                else url.searchParams.delete("thread");
                url.searchParams.delete("promptedBy");
                history.replaceState(null, "", url);
              }}
            >
              <option value="">Start a new reflection</option>
              {state!.threads.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} · {t.status}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="oa-reflection-layout">
          <section>
            {sources.map((s, index) => (
              <article className="oa-current-source" key={s.id}>
                <p className="oa-eyebrow">Reflection journal {index + 1}</p>
                {sourceRow(s)}
                {s.promptedBy && <p className="oa-muted">Prompted by: {sourceButton(s.promptedBy, sourceById(s.promptedBy)?.title || "Earlier moment")}</p>}
                {s.audioFile && <audio controls src={audio(s)} />}
                <p className="oa-preserve-text">
                  {s.text ||
                    "Your original recording is saved. Waiting for its transcript."}
                </p>
                {s.error && (
                  <div className="oa-warning">
                    {s.error}
                    <button
                      className="oa-text"
                      onClick={() => go("Library", s.id)}
                    >
                      Add or correct transcript
                    </button>
                  </div>
                )}
              </article>
            ))}
            {(!thread || thread.status === "reflecting") && (
              <form
                ref={captureForm}
                className="oa-panel"
                onSubmit={(e) =>
                  void capture(e, "current").catch((e) => setError(e.message))
                }
              >
                <h2>
                  {sources.length
                    ? "Add your next thought."
                    : "What’s on your mind?"}
                </h2>
                <label>
                  Journal title
                  <input name="title" placeholder="Give this moment a name" />
                </label>
                <label>Earlier moment that prompted this journal<select value={promptedBy} onChange={(event) => { setPromptedBy(event.target.value); const url = new URL(location.href); if (event.target.value) url.searchParams.set("promptedBy", event.target.value); else url.searchParams.delete("promptedBy"); history.replaceState(null, "", url); }}><option value="">No particular moment</option>{state!.sources.filter((source) => source.origin !== "current" || source.threadId === captureThread || state!.threads.find((entry) => entry.id === source.threadId)?.status === "finished").map((source) => <option key={source.id} value={source.id}>{source.title}</option>)}</select></label>
                {promptedBy && sourceButton(promptedBy, "Revisit the prompting journal")}
                <label>
                  Upload a journal
                  <input
                    type="file"
                    name="files"
                    accept=".txt,.md,.json,.m4a,.mp3,.mp4,.wav,.webm,.ogg,.flac"
                  />
                </label>
                <p className="oa-muted">
                  Or write a reflection. Text entered with an audio file is used
                  as its transcript. Text entered without a file becomes a
                  written journal.
                </p>
                <label>
                  Your words
                  <textarea
                    name="text"
                    rows={7}
                    placeholder="Write in your own language. Keep the thought as it is."
                  />
                </label>
                <div className="oa-actions">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      recording
                        ? recorder.current?.stop()
                        : void startRecording()
                    }
                  >
                    {recording ? "Stop recording" : "Record journal"}
                  </button>
                  {recorded && (
                    <>
                      <span className="oa-badge">
                        Recording ready to upload
                      </span>
                      <button type="button" onClick={() => setRecorded(null)}>
                        Clear recording
                      </button>
                    </>
                  )}
                </div>
                {recorded && <audio controls src={recordedUrl} />}
                <button className="oa-primary" disabled={busy || recording}>
                  {busy
                    ? "Saving…"
                    : sources.length
                      ? "Save follow-up & find context"
                      : "Save journal & find context"}
                </button>
              </form>
            )}
            {thread && sources.length > 0 && (
              <div className="oa-finish">
                <p>No tasks are created while you are reflecting.</p>
                {thread.error && (
                  <div className="oa-warning">{thread.error}</div>
                )}
                <div className="oa-actions">
                  {thread.status === "reflecting" || thread.error ? (
                    <>
                      <button
                        className="oa-primary"
                        disabled={busy || processing || !!thread.busy}
                        onClick={() =>
                          void act(
                            () =>
                              call(`threads/${thread.id}/finish`, "POST", {}),
                            "Reflection finished. Organizing your thoughts…",
                          )
                        }
                      >
                        {thread.busy
                          ? "Organizing…"
                          : "Finish reflection & organize"}
                      </button>
                      <button
                        disabled={busy || processing || !!thread.busy}
                        onClick={() =>
                          void act(
                            () =>
                              call(`threads/${thread.id}/finish`, "POST", {
                                manual: true,
                              }),
                            "Reflection finished. Add your own structure from the review screen.",
                          )
                        }
                      >
                        Finish with manual review
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        className="oa-primary"
                        disabled={thread.busy}
                        onClick={() => go("Review", thread.id)}
                      >
                        {thread.busy
                          ? "Organizing…"
                          : "Review organized suggestions →"}
                      </button>
                      <button
                        disabled={busy || thread.busy}
                        onClick={() =>
                          void act(
                            () =>
                              call(`threads/${thread.id}/reopen`, "POST", {}),
                            "Reflection reopened. Existing reviewed work is preserved.",
                          )
                        }
                      >
                        Add another thought
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </section>
          <aside className="oa-context">
            <div className="oa-eyebrow">✦ Your buddy</div>
            <h2>Hey, this brought something back.</h2>
            {(thread?.memoryCoverage?.error || sources.find(source=>source.memoryCoverage?.error)?.memoryCoverage?.error) && <p className="oa-warning" role="status">{thread?.memoryCoverage?.error || sources.find(source=>source.memoryCoverage?.error)?.memoryCoverage?.error}</p>}
            {processing ? (
              <p>
                Looking through earlier journals and your confirmed knowledge…
              </p>
            ) : links.length ? (
              links.map(connectionCard)
            ) : (
              <p>
                {sources.length
                  ? "No related moment has been suggested yet. Keep reflecting; a connection does not need to be forced."
                  : "Save a journal to look for earlier moments. Your reflections and original recordings will appear together here."}
              </p>
            )}
            <p className="oa-muted">
              Connections are suggestions. You decide whether they still fit
              your thinking.
            </p>
          </aside>
        </div>
      </>
    );
  }
  function review() {
    const batch = state!.batches.find((b) => b.id === selected),
      thread = state!.threads.find((t) => t.id === selected);
    const scope = selected
      ? state!.sources
          .filter(
            (s) =>
              batch?.sourceIds.includes(s.id) ||
              (s.threadId === thread?.id && !!thread),
          )
          .map((s) => s.id)
      : null;
    const rows = proposals.filter(
      (i) =>
        (!scope || scope.includes(i.sourceId || "")) &&
        (filter === "all" || i.kind === filter),
    );
    return (
      <>
        {heading(
          "Choose what these thoughts become.",
          "Edit the English wording and placement. Keep the original passage attached.",
          <button
            onClick={() => {
              setSelected("");
              manual("idea");
            }}
          >
            ＋ Add your own thought
          </button>,
        )}
        {thread?.busy && (
          <p className="oa-warning">
            Your finished reflection is being organized. Suggestions will appear
            here.
          </p>
        )}
        <div className="oa-tabs">
          <button
            className={filter === "all" ? "selected" : ""}
            onClick={() => setFilter("all")}
          >
            All suggestions
          </button>
          {[
            "project",
            "idea",
            "learning",
            "question",
            "example",
            "task",
            "context",
          ].map((k) => (
            <button
              key={k}
              className={filter === k ? "selected" : ""}
              onClick={() => setFilter(k)}
            >
              {labels[k]}
            </button>
          ))}
        </div>
        {rows.length
          ? rows.map((i) => (
              <article key={i.id} className="oa-review-card">
                <span className="oa-badge">{labels[i.kind]}</span>
                <h2>{i.title}</h2>
                {i.topicPlacementReason && <p className="oa-muted">Suggested placement: {i.topicPlacementReason}</p>}
                {!!i.topicIds?.length && <p>Existing topics: {i.topicIds.map(id=>state!.topics?.find(topic=>topic.id===id)?.title).filter(Boolean).join(" · ")}</p>}
                {!!i.proposedTopics?.length && <p>Proposed new topics: {i.proposedTopics.map(topic=>topic.title).join(" · ")} — review before saving.</p>}
                <p>{i.description}</p>
                <blockquote>{i.quote}</blockquote>
                {sourceButton(i.sourceId)}
                {sourceById(i.sourceId)?.audioFile && (
                  <audio
                    controls
                    src={audio(sourceById(i.sourceId)!, i.start)}
                  />
                )}
                <div className="oa-actions">
                  <button className="oa-primary" onClick={() => setModal(i)}>
                    Edit & keep
                  </button>
                  {i.kind !== "context" && i.kind !== "task" && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        void act(
                          () =>
                            call(`items/${i.id}`, "PATCH", {
                              status: "confirmed",
                            }),
                          "Thought kept. It is now in your workspace.",
                        )
                      }
                    >
                      Keep as {labels[i.kind].toLowerCase()}
                    </button>
                  )}
                  <button
                    onClick={() =>
                      void act(
                        () =>
                          call(`items/${i.id}`, "PATCH", {
                            status: "dismissed",
                          }),
                        "Suggestion dismissed. It will stay reviewed after reanalysis.",
                      )
                    }
                  >
                    Dismiss
                  </button>
                </div>
              </article>
            ))
          : empty(
              "Nothing waiting in this view.",
              "Reviewed thoughts stay in their collections. You can add a structure manually from a finished journal.",
            )}
        <section>
          <h2>Organize a source yourself</h2>
          {state!.sources
            .filter(
              (s) =>
                s.text &&
                (!scope || scope.includes(s.id)) &&
                (!s.threadId ||
                  state!.threads.find((t) => t.id === s.threadId)?.status ===
                    "finished"),
            )
            .slice()
            .reverse()
            .map((s) => (
              <div className="oa-source-row" key={s.id}>
                <button className="oa-text" onClick={() => go("Library", s.id)}>
                  {s.title}
                </button>
                <button onClick={() => manual("idea", s)}>
                  Add sourced thought
                </button>
              </div>
            ))}
        </section>
        <details>
          <summary>
            Reviewed suggestions ·{" "}
            {state!.items.filter((i) => i.status === "dismissed").length}{" "}
            dismissed
          </summary>
          {state!.items
            .filter((i) => i.status === "dismissed")
            .map((i) => (
              <p key={i.id}>{i.title} · dismissed</p>
            ))}
        </details>
      </>
    );
  }
  function itemCard(i: Item) {
    const originalSource = sourceById(i.sourceId);
    const snapshot = originalSource?.versions?.find((version) => version.version === i.sourceVersion);
    const evidence = originalSource && snapshot ? { ...originalSource, text: snapshot.text, segments: snapshot.segments } : originalSource;
    const cueStart = evidence && i.quote ? passageStart(evidence, i.quote) : undefined;
    return (
      <article className="oa-record" key={i.id}>
        <span className="oa-eyebrow">
          {labels[i.kind]}
          {i.topic ? " · " + i.topic : ""}
        </span>
        <h3>{i.title}</h3>
        <p>{i.description}</p>
        {i.kind === "example" && <><p><strong>Experience:</strong> {i.event || "No additional event details saved."}</p>{i.meaning && <p><strong>Meaning:</strong> {i.meaning}</p>}{i.lesson && <p><strong>Lesson:</strong> {i.lesson}</p>}<p className="oa-muted">Event date: {i.eventDate || "unknown"} · Saved {date(i.createdAt)} · {i.reuseEligible === false ? "Excluded from assistance" : "Eligible for relevant assistance"}</p></>}
        {!!i.topicIds?.length && <p className="oa-muted">Topics: {i.topicIds.map((id) => state!.topics?.find((topic) => topic.id === id)?.title).filter(Boolean).join(" · ")}</p>}
        {i.kind === "goal" && <><p className="oa-muted">Direction · {i.directionType || "goal"}</p>{i.currentState && <p><strong>Current state:</strong> {i.currentState}</p>}{i.outcome && <p><strong>Desired outcome:</strong> {i.outcome}</p>}{i.finishCriteria && <p><strong>Finished when:</strong> {i.finishCriteria}</p>}</>}
        {i.kind === "belief" && <p className="oa-muted">{i.personaType || "belief"} · {i.theme || "No theme chosen"} · Event date {i.eventDate || "unknown"}</p>}
        {!!i.directionIds?.length && <p>Related Direction: {i.directionIds.map((id) => state!.items.find((entry) => entry.id === id)?.title).filter(Boolean).join(" · ")}</p>}
        {evidence?.audioFile && <><p className="oa-muted">{cueStart === undefined ? "No verified passage offset; play the complete source." : "Replay this passage with preceding context."}</p><audio controls src={audio(evidence, cueStart)} /></>}
        <div className="oa-actions">
          {sourceButton(i.sourceId, "Read original source", i.sourceVersion)}
          <button className="oa-text" onClick={() => setModal(i)}>
            Edit
          </button>
          {i.kind === "example" && (
            <button
              className="oa-text"
              onClick={() =>
                void act(
                  () => call(`items/${i.id}`, "PATCH", { hidden: true }),
                  "Example hidden from collections and confirmed knowledge context.",
                )
              }
            >
              Hide example
            </button>
          )}
        </div>
        {i.quote && (
          <details>
            <summary>Original passage</summary>
            <blockquote>{i.quote}</blockquote>
          </details>
        )}
        {i.history.length > 0 && (
          <details>
            <summary>Earlier wording · {i.history.length}</summary>
            {i.history.map((h, n) => (
              <div key={n}>
                <p>
                  {date(h.at)} · {h.title}
                </p>
                <p>{h.description}</p>
                {h.currentState && <p>Current state: {h.currentState}</p>}{h.outcome && <p>Outcome: {h.outcome}</p>}{h.finishCriteria && <p>Finished when: {h.finishCriteria}</p>}{h.motivation && <p>Motivation: {h.motivation}</p>}{h.theme && <p>Theme: {h.theme}</p>}{h.eventDate && <p>Event date: {h.eventDate}</p>}{h.directionType && <p>Direction type: {h.directionType}</p>}{h.personaType && <p>Persona type: {h.personaType}</p>}
                {h.sourceId && sourceButton(h.sourceId, "Inspect earlier evidence", h.sourceVersion)}
              </div>
            ))}
          </details>
        )}
      </article>
    );
  }
  function workView() {
    const w = work.find((i) => i.id === selected);
    return (
      <>
        {heading(
          w?.title || "Ideas have room. Projects have a direction.",
          w?.description ||
            "Keep possibilities separate from outcomes you have chosen.",
          <button onClick={() => (w ? setModal(w) : manual("project"))}>
            {w ? "Edit project or idea" : "＋ Add project or idea"}
          </button>,
        )}
        {w ? (
          <>
            <div className="oa-project-meta">
              <span className="oa-badge">{w.kind}</span>
              <label>
                Focus lane
                <select
                  value={w.lane}
                  onChange={(e) =>
                    void act(() =>
                      call(`items/${w.id}`, "PATCH", { lane: e.target.value }),
                    )
                  }
                >
                  {["Now", "Next", "Later"].map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </label>
              {w.kind === "idea" && (
                <button
                  onClick={() =>
                    void act(
                      () => call(`items/${w.id}`, "PATCH", { kind: "project" }),
                      "You chose to pursue this idea as a project.",
                    )
                  }
                >
                  Choose to pursue as project
                </button>
              )}
            </div>
            <section className="oa-work-progress"><h2>Progress toward the outcome</h2><p><strong>Current state:</strong> {w.currentState || "Not recorded yet."}</p><p><strong>Desired outcome:</strong> {w.outcome || "Not recorded yet."}</p><p><strong>Motivation:</strong> {w.motivation || w.description || "Not recorded yet."}</p><label>One next task<select disabled={busy} value={w.nextTaskId || ""} onChange={(event) => void act(() => call(`items/${w.id}`, "PATCH", { nextTaskId: event.target.value }))}><option value="">No task selected</option>{tasks.filter((task) => task.parentId === w.id && !task.done).map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label></section>
            <section><h2>Goals this work advances</h2>{w.goalIds?.length ? w.goalIds.map((id) => { const goal = confirmed.find((entry) => entry.id === id); return goal ? <button key={id} className="oa-text" onClick={() => go("Direction", id)}>{goal.title} →</button> : null; }) : <p className="oa-muted">No goal link chosen. Exploration can remain unaligned.</p>}</section>
            <section>
              <div className="oa-section-heading">
                <h2>Next steps</h2>
                <button
                  className="oa-text"
                  onClick={() => manual("task", undefined, w.id)}
                >
                  ＋ Add task
                </button>
              </div>
              {tasks
                .filter((t) => t.parentId === w.id)
                .map((t) => (
                  <div key={t.id} className="oa-task">
                    <label className="oa-check">
                      <input
                        type="checkbox"
                        checked={t.done}
                        onChange={(e) =>
                          void act(() =>
                            call(`items/${t.id}`, "PATCH", {
                              done: e.target.checked,
                            }),
                          )
                        }
                      />
                      <span className={t.done ? "done" : ""}>{t.title}</span>
                    </label>
                    <button className="oa-text" onClick={() => setModal(t)}>
                      Edit
                    </button>
                    {sourceButton(t.sourceId, "Source")}
                  </div>
                ))}
              {!tasks.some((t) => t.parentId === w.id) && (
                <p className="oa-muted">
                  Choose one concrete next step for this outcome.
                </p>
              )}
            </section>
            <section>
              <h2>Why this started</h2>
              {w.quote && <blockquote>{w.quote}</blockquote>}
              {sourceButton(w.sourceId)}
              {!w.sourceId && (
                <p>{w.description || "You added this directly."}</p>
              )}
            </section>
            <section>
              <h2>Examples, learnings & connections</h2>
              {confirmed
                .filter(
                  (i) =>
                    (i.parentId === w.id && i.kind !== "task") ||
                    (i.id !== w.id &&
                      i.sourceId === w.sourceId &&
                      !!w.sourceId &&
                      ["learning", "example", "question"].includes(i.kind)),
                )
                .map(itemCard)}
              <button onClick={() => manual("learning", undefined, w.id)}>
                Add a learning or example
              </button>
            </section>
            <button className="oa-text" onClick={() => go("Work")}>
              ← All projects & ideas
            </button>
          </>
        ) : (
          <>
            <div className="oa-tabs">
              {["project", "idea", "question", "example", "learning"].map(
                (k) => (
                  <button
                    key={k}
                    className={filter === k ? "selected" : ""}
                    onClick={() => setFilter(k)}
                  >
                    {labels[k]} · {confirmed.filter((i) => i.kind === k).length}
                  </button>
                ),
              )}
            </div>
            {confirmed
              .filter(
                (i) =>
                  i.kind === filter &&
                  i.title.toLowerCase().includes(query.toLowerCase()),
              )
              .map((i) =>
                ["project", "idea"].includes(i.kind) ? (
                  <button
                    className="oa-work-list"
                    key={i.id}
                    onClick={() => go("Work", i.id)}
                  >
                    <strong>{i.title}</strong>
                    <span>
                      {i.lane} ·{" "}
                      {
                        tasks.filter((t) => t.parentId === i.id && !t.done)
                          .length
                      }{" "}
                      open tasks
                    </span>
                  </button>
                ) : (
                  itemCard(i)
                ),
              )}
            {!confirmed.some((i) => i.kind === filter) &&
              empty(
                "Your chosen thoughts will appear here.",
                "Review a journal suggestion or add a thought in your own words.",
                <button onClick={() => manual(filter as Kind)}>
                  Add {labels[filter]?.toLowerCase()}
                </button>,
              )}
          </>
        )}
      </>
    );
  }
  function library() {
    const source = sourceById(selected);
    const links = source
      ? state!.links.filter(
          (l) =>
            ([l.from,l.to].some(endpoint=>endpoint===source.id || state!.items.some(item=>item.id===endpoint && item.sourceId===source.id))) &&
            l.status !== "irrelevant",
        )
      : [];
    return source ? (
      <>
        {heading(
          source.title,
          `${source.type === "note" ? "Note" : "Journal"} · ${date(source.createdAt)}`,
          <button onClick={() => go("Library")}>← All journals & notes</button>,
        )}
        <div className="oa-reader-layout">
          <article>
            <span className="oa-badge">{statusLabel(source.status)}</span>
            <SourceEvidence key={source.id} source={source} version={readerVersion} chooseVersion={(version) => go("Library", source.id, captureThread, version)} canClip={!source.threadId || state!.threads.find((thread) => thread.id === source.threadId)?.status === "finished"} clip={(quote) => setModal({ kind: "example", sourceId: source.id, sourceVersion: source.sourceVersion || 1, quote, title: "", description: "", lane: "Later", reuseEligible: true })} />
            {source.error && (
              <div className="oa-warning">
                {source.error}
                <button
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () => call(`sources/${source.id}/retry`, "POST", {}),
                      "Retry queued.",
                    )
                  }
                >
                  Retry processing
                </button>
              </div>
            )}
            <details>
              <summary>{source.type === "note" ? "Correct local title" : "Correct title or add transcript"}</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void act(
                    () =>
                      call(`sources/${source.id}`, "PATCH", {
                        title: f.get("title"),
                        ...(source.type === "note" ? {} : { text: f.get("text") }),
                      }),
                    "Source updated.",
                  ).then((ok) => {
                    if (ok) setSourceModal(null);
                  });
                }}
              >
                <label>
                  Title
                  <input
                    key={source.id + "title"}
                    name="title"
                    defaultValue={source.title}
                  />
                </label>
                {source.type !== "note" && <label>
                  Original transcript
                  <textarea
                    key={source.id + "text"}
                    name="text"
                    rows={8}
                    defaultValue={source.text}
                  />
                </label>}
                <p className="oa-muted">
                  Text supporting confirmed knowledge is preserved. Use a
                  follow-up to record a changed view.
                </p>
                <button disabled={busy}>Save correction</button>
              </form>
            </details>
            <div className="oa-actions">
              <button onClick={() => go("Graph", source.id)}>
                Explore connections
              </button>
              {source.threadId && (
                <button
                  onClick={() => {
                    go("NewJournal", "", source.threadId!);
                  }}
                >
                  Open reflection thread
                </button>
              )}
            </div>
          </article>
          <aside className="oa-context">
            <h2>References</h2>
            {links.map((l) => {
              const fromHere=l.from===source.id || state!.items.some(item=>item.id===l.from && item.sourceId===source.id);
              const otherId = fromHere ? l.to : l.from;
              const other = sourceById(otherId);
              const thought = state!.items.find((item) => item.id === otherId);
              const owner = thought?.kind === "belief" ? "Persona" : thought?.kind === "goal" ? "Direction" : thought?.kind === "example" ? "Examples" : thought?.kind === "learning" ? "Learnings" : "Work";
              return (
                <article className="oa-reference" key={l.id}>
                  <span className="oa-badge">{l.status}</span>
                  <button
                    className="oa-title-button"
                    onClick={() =>
                      other ? go("Library", other.id) : thought && ["project", "idea"].includes(thought.kind) ? go("Work", thought.id) : thought ? setModal(thought) : go(owner, otherId)
                    }
                  >
                    {other?.title || thought?.title || l.label}
                  </button>
                  <p>{l.reason}</p>
                  {(fromHere ? l.toQuote : l.fromQuote) && (
                    <blockquote>
                      {fromHere ? l.toQuote : l.fromQuote}
                    </blockquote>
                  )}
                  <button className="oa-text" onClick={() => setIgnore(l)}>
                    Mark irrelevant
                  </button>
                </article>
              );
            })}
            {!links.length && <p>No connections kept or suggested yet.</p>}
            <h3>Recall cues from this source</h3>{confirmed.filter((item) => item.kind === "cue" && item.sourceId === source.id).map(itemCard)}
            {!confirmed.some((item) => item.kind === "cue" && item.sourceId === source.id) && <p className="oa-muted">No recall cues kept from this source yet.</p>}
            <h3>Thoughts from this source</h3>
            {confirmed.filter((i) => i.kind !== "cue" && i.sourceId === source.id).map(itemCard)}
          </aside>
        </div>
      </>
    ) : (
      <>
        {heading(
          "Every thought has a home.",
          "Open the original journal or note, then follow its references.",
        )}
        <label>
          Find a journal or note
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search titles and original words"
          />
        </label>
        {state!.sources
          .filter((s) =>
            (s.title + " " + s.text)
              .toLowerCase()
              .includes(query.toLowerCase()),
          )
          .slice()
          .reverse()
          .map(sourceRow)}
        {!state!.sources.length &&
          empty(
            "Your library is empty.",
            "Original uploads and transcripts will stay here after you restart the app.",
            <button onClick={() => go("Batch")}>
              Import old journals & notes
            </button>,
          )}
      </>
    );
  }
  function learnings() {
    const topics = state!.topics || [];
    const topic = topics.find((entry) => entry.id === selected);
    const examplesOnly = view === "Examples";
    const rows = confirmed.filter((item) => (examplesOnly ? item.kind === "example" : ["learning", "example"].includes(item.kind)) &&
      (!topic || item.topicIds?.includes(topic.id)) &&
      (item.title + " " + item.description + " " + (item.event || "")).toLowerCase().includes(query.toLowerCase()));
    function topicForm(existing?: (typeof topics)[number]) {
      return <form onSubmit={async (event) => {
        event.preventDefault(); const form = event.currentTarget; const fields = new FormData(form);
        const ok = await act(() => call(existing ? `topics/${existing.id}` : "topics", existing ? "PATCH" : "POST", { title: fields.get("title"), description: fields.get("description") }), "Learning topic saved.");
        if (ok && !existing) form.reset();
      }}>
        <label>Topic title<input key={(existing?.id || "new") + "title"} name="title" defaultValue={existing?.title} required maxLength={300} /></label>
        <label>What belongs here<textarea key={(existing?.id || "new") + "description"} name="description" defaultValue={existing?.description} rows={2} /></label>
        {error && <p role="alert" className="oa-error">{error}</p>}<button disabled={busy}>{existing ? "Save topic" : "Create topic"}</button>
      </form>;
    }
    return <>
      {heading(topic?.title || (examplesOnly ? "Experiences worth keeping." : "Learnings, with examples from your life."),
        topic?.description || "Keep your takeaways beside real experiences. One example can belong to several topics.",
        <button onClick={() => { manual(examplesOnly ? "example" : "learning"); if (topic) setModal({ kind: examplesOnly ? "example" : "learning", title: "", description: "", topicIds: [topic.id], reuseEligible: true, lane: "Later" }); }}>＋ Add {examplesOnly ? "example" : "learning"}</button>)}
      <div className="oa-tabs"><button className={!topic ? "selected" : ""} onClick={() => go(view)}>All topics</button>
        {topics.map((entry) => <button className={topic?.id === entry.id ? "selected" : ""} key={entry.id} onClick={() => go(view, entry.id)}>{entry.title}</button>)}
      </div>
      <details><summary>{topic ? "Edit this topic" : "Create a learning topic"}</summary>{topicForm(topic)}</details>
      {topic && <details><summary>Create another topic</summary>{topicForm()}</details>}
      <label>Find {examplesOnly ? "an example" : "a learning or example"}<input value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <div className={examplesOnly ? "" : "oa-two-col"}>
        {!examplesOnly && <section><div className="oa-section-heading"><h2>My learnings</h2><button className="oa-text" onClick={() => setModal({ kind: "learning", title: "", description: "", topicIds: topic ? [topic.id] : [], lane: "Later" })}>＋ Add takeaway</button></div>
          {rows.filter((item) => item.kind === "learning").map(itemCard)}
          {!rows.some((item) => item.kind === "learning") && <p className="oa-muted">Add a takeaway in your own words, or review one from a journal.</p>}
        </section>}
        <section><div className="oa-section-heading"><h2>My examples</h2><button className="oa-text" onClick={() => setModal({ kind: "example", title: "", description: "", topicIds: topic ? [topic.id] : [], reuseEligible: true, lane: "Later" })}>＋ Add real experience</button></div>
          {rows.filter((item) => item.kind === "example").map(itemCard)}
          {!rows.some((item) => item.kind === "example") && <p className="oa-muted">Save a real experience that makes this topic meaningful to you.</p>}
        </section>
      </div>
      <details><summary>Hidden examples · {state!.items.filter((item) => item.kind === "example" && item.hidden).length}</summary>
        {state!.items.filter((item) => item.kind === "example" && item.hidden).map((item) => <div className="oa-source-row" key={item.id}><span>{item.title}<small>Hidden from assistance and collections</small></span>
          <button disabled={busy} onClick={() => void act(() => call(`items/${item.id}`, "PATCH", { hidden: false }), "Example restored. Its separate assistance preference is retained.")}>Restore</button>
        </div>)}
      </details>
    </>;
  }
  function buddy() {
    const links = state!.links.filter((l) => l.status !== "irrelevant");
    return (
      <>
        {heading(
          "A buddy who remembers.",
          "Earlier moments, in your own words. You decide what still fits.",
          <button onClick={() => go("NewJournal")}>Start a reflection</button>,
        )}
        {links.length
          ? links.slice().reverse().map(connectionCard)
          : empty(
              "Give your buddy a little history.",
              "Import old journals, then reflect on a new thought. Related moments will appear with their sources.",
            )}
        <details>
          <summary>
            Reminders marked irrelevant ·{" "}
            {state!.links.filter((l) => l.status === "irrelevant").length}
          </summary>
          {state!.links
            .filter((l) => l.comments.length > 0 || l.status === "irrelevant")
            .map((l) => (
              <article className="oa-record" key={l.id}>
                <h3>{l.label}</h3>
                {l.comments.map((c, n) => (
                  <p key={n}>
                    {date(c.at)} · {c.text}
                  </p>
                ))}
                {sourceButton(l.to)}
                {l.status === "irrelevant" && (
                  <button
                    onClick={() =>
                      void act(
                        () =>
                          call(`links/${l.id}`, "PATCH", {
                            status: "suggested",
                          }),
                        "Reminder restored. Earlier comments are preserved.",
                      )
                    }
                  >
                    Make relevant again
                  </button>
                )}
              </article>
            ))}
        </details>
      </>
    );
  }
  function graph() {
    return <>
      {heading("See where your thoughts meet.", "Explore source evidence, membership and reviewed connections across your workspace.")}
      <WorkspaceGraph state={state!} selected={selected} focus={(id) => go("Graph", id)} busy={busy} error={error} act={act} evidence={(id, version) => go("Library", id, captureThread, version)} open={(id) => {
        const source = sourceById(id), item = confirmed.find((entry) => entry.id === id), topic = state!.topics?.find((entry) => entry.id === id);
        if (source) go("Library", id);
        else if (topic) go("Learnings", id);
        else if (item?.kind === "project" || item?.kind === "idea") go("Work", id);
        else if (item?.kind === "belief") go("Persona", id);
        else if (item?.kind === "goal") go("Direction", id);
        else if (item) setModal(item);
      }} />
    </>;
  }
  function achievements() {
    const rows = confirmed.filter((i) => i.kind === "achievement");
    return (
      <>
        {heading(
          "Your wall of fame.",
          "Keep the moments that remind you what you have already done.",
          <button onClick={() => manual("achievement")}>
            ＋ Add achievement
          </button>,
        )}
        {proposals.some((item) => item.kind === "achievement") && <div className="oa-warning">{proposals.filter((item) => item.kind === "achievement").length} suggested achievements await your review.<button onClick={() => { go("Review"); setFilter("achievement"); }}>Review suggested achievements</button></div>}
        <div className="oa-fame-wall">
          {rows.map((i) => (
            <article key={i.id}>
              <span className="oa-fame-star">☆</span>
              <p className="oa-eyebrow">A moment worth keeping</p>
              <p className="oa-muted">{i.sourceId ? "Confirmed with source evidence" : "Your direct saved achievement"}</p>
              <h2>{i.title}</h2>
              <p>{i.description}</p>
              {i.event && <p><strong>What happened:</strong> {i.event}</p>}{i.meaning && <p><strong>Why it matters:</strong> {i.meaning}</p>}
              <p className="oa-muted">Actual event date: {i.eventDate || "unknown"}<br />Saved {date(i.createdAt)}</p>
              <blockquote>{i.quote}</blockquote>
              {momentSource(i)?.audioFile && <audio controls src={audio(momentSource(i)!, passageStart(momentSource(i)!, i.quote))} />}
              <div className="oa-actions">
                {sourceButton(i.sourceId, "Relive this moment", i.sourceVersion)}
                <button className="oa-text" onClick={() => setModal(i)}>
                  Edit
                </button>
              </div>
            </article>
          ))}
        </div>
        {!rows.length &&
          empty(
            "Make space for a real achievement.",
            "Confirm an achievement found in a journal, or add one in your own words. Your wall starts with your history.",
          )}
      </>
    );
  }
  function morning() {
    const rows = confirmed.filter((i) => i.kind === "happy");
    const moment = rows.find((i) => i.id === selected) || rows[0];
    const source = momentSource(moment);
    const start = source && moment?.quote ? passageStart(source, moment.quote) : undefined;
    return (
      <>
        {heading(
          "A gentle place to start.",
          "Spend a moment with something that made you happy.",
          <button onClick={() => manual("happy")}>＋ Add happy moment</button>,
        )}
        {proposals.some((item) => item.kind === "happy") && <div className="oa-warning">{proposals.filter((item) => item.kind === "happy").length} suggested happy moments await your review.<button onClick={() => { go("Review"); setFilter("happy"); }}>Review suggested happy moments</button></div>}
        {moment ? (
          <article className="oa-morning">
            <label>Happy memory<select value={moment.id} onChange={(event) => go("Morning", event.target.value)}>{rows.map((row) => <option key={row.id} value={row.id}>{row.title}</option>)}</select></label>
            <span className="oa-morning-sun">☀</span>
            <h2>{moment.title}</h2>
            <p className="oa-muted">{moment.sourceId ? "Confirmed with source evidence" : "Your direct saved memory"} · Actual event date: {moment.eventDate || "unknown"} · Saved {date(moment.createdAt)}</p>
            <blockquote>{moment.quote || moment.description}</blockquote>
            {moment.description && <p>{moment.description}</p>}
            {moment.event && <p><strong>What happened:</strong> {moment.event}</p>}{moment.meaning && <p><strong>Why it mattered:</strong> {moment.meaning}</p>}
            {source?.audioFile && (
              <>
              <p className="oa-muted">{start === undefined ? "No verified moment offset is available. Play the complete original recording." : "Recall playback with preceding context. Open the source for the complete recording."}</p>
              <audio
                controls
                src={audio(source, start)}
              />
              </>
            )}
            <div className="oa-actions">
              {sourceButton(moment.sourceId, "Return to the whole journal", moment.sourceVersion)}
              <button
                onClick={() =>
                  go("Morning",
                    rows[
                      (rows.findIndex((r) => r.id === moment.id) + 1) %
                        rows.length
                    ].id,
                  )
                }
              >
                Another moment
              </button>
              <button className="oa-text" onClick={() => setModal(moment)}>
                Edit this memory
              </button>
            </div>
            <p className="oa-muted">
              Your original words are kept. No imagined scene is presented as a
              photograph of your life.
            </p>
            <MemoryRecreations key={moment.id} moment={moment} records={(state!.recreations || []).filter((record) => record.momentId === moment.id)} configured={state!.configuration.images} refreshed={refresh} />
          </article>
        ) : (
          empty(
            "Choose a memory you want to revisit.",
            "Only happy moments you add or confirm appear here. Your journals are never labeled happy automatically.",
          )
        )}
      </>
    );
  }
  function persona(direction = false) {
    const records = confirmed.filter((item) => item.kind === (direction ? "goal" : "belief") && (item.title + " " + item.description + " " + (item.theme || "")).toLowerCase().includes(query.toLowerCase()));
    const selectedRecord = records.find((item) => item.id === selected);
    const themes = [...new Set(records.map((item) => item.theme || "Unsorted"))];
    return <>
      {heading(direction ? "Choose where you’re headed." : "What matters to you, as it changes.",
        direction ? "Your mission, goals, strategies, challenges and narratives. You choose what guides your work." : "Confirmed beliefs, values and frameworks, organized by your own themes.",
        <button onClick={() => manual(direction ? "goal" : "belief")}>＋ Add {direction ? "Direction record" : "Persona statement"}</button>)}
      <label>Find {direction ? "Direction" : "a Persona statement"}<input value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      {direction ? <div className="oa-direction-sections">
        {["mission", "goal", "strategy", "challenge", "narrative"].map((type) => <section key={type}>
          <div className="oa-section-heading"><h2>{({ mission: "Mission", goal: "Goals", strategy: "Strategies", challenge: "Challenges", narrative: "Narratives" } as Record<string, string>)[type]}</h2>
            <button className="oa-text" onClick={() => setModal({ kind: "goal", directionType: type as Item["directionType"], title: "", description: "", lane: "Later" })}>＋ Add {type}</button>
          </div>
          {records.filter((item) => (item.directionType || "goal") === type).map(itemCard)}
          {!records.some((item) => (item.directionType || "goal") === type) && <p className="oa-muted">No {type} chosen yet. Add one when it is useful to you.</p>}
        </section>)}
      </div> : <>
        <div className="oa-persona-map" aria-label="Persona map grouped by theme">
          {themes.map((theme) => <section className="oa-persona-theme" key={theme}><h2>{theme}</h2><div className="oa-persona-branches">
            {records.filter((item) => (item.theme || "Unsorted") === theme).map((item) => <button className={selected === item.id ? "oa-persona-node selected" : "oa-persona-node"} key={item.id} onClick={() => go("Persona", item.id)}><small>{item.personaType || "belief"}</small><span>{item.title}</span>{!!item.directionIds?.length && <small>{item.directionIds.length} Direction links</small>}</button>)}
          </div></section>)}
        </div>
        {!records.length && empty("Your own words belong here.", "Add a belief, value or framework directly, or review an evidence-backed suggestion from a finished journal.")}
        {selectedRecord ? <section><div className="oa-section-heading"><h2>Selected statement and evidence</h2><button onClick={() => go("Persona")}>Show all statements</button></div>{itemCard(selectedRecord)}</section> :
          !!records.length && <details><summary>All current statements and evidence</summary>{records.map(itemCard)}</details>}
      </>}
      <p className="oa-muted">Saved statements reflect your confirmed choices. Journal suggestions await review in the inbox.</p>
    </>;
  }
  function settings() {
    return (
      <>
        {heading(
          "Your workspace, on this computer.",
          "Originals and decisions survive a restart. External services are configured separately.",
        )}
        <div className="oa-settings">
          <div><h2>Workspace appearance</h2><p>Choose Home sections, title, theme, width, density and sidebar.</p><button onClick={() => setCustomization({ ...state!.preferences })}>Customize workspace</button></div>
          <div>
            <h2>Journal analysis</h2>
            <span className="oa-badge">
              {state!.configuration.ai
                ? "Existing AI configuration available"
                : "Needs configuration"}
            </span>
            <p>
              Uses the project’s existing chat model and server-side API key.
              Suggestions always wait for your review.
            </p>
          </div>
          <div>
            <h2>Voice transcription</h2>
            <span className="oa-badge">
              {state!.configuration.transcription
                ? "Provider configuration available"
                : "Needs configuration"}
            </span>
            <p>
              Uses authenticated ElevenLabs when configured, otherwise the
              configured OpenAI-compatible transcription endpoint. If
              unavailable, recordings remain playable and you can add a
              transcript.
            </p>
          </div>
          <div>
            <h2>Memory recreations</h2><span className="oa-badge">{state!.configuration.images ? "Image provider available" : "Needs configuration"}</span><p>Happy mornings can create optional AI illustrations from a scene you review. Your original memories remain independently available.</p><button onClick={() => go("Morning")}>Open Happy mornings</button>
          </div>
          <NotionSettings state={state!} refreshed={refresh} />
          <WorkspaceBackup state={state!} refreshed={refresh} />
        </div>
      </>
    );
  }
  function itemForm() {
    if (!modal) return null;
    const existing = state!.items.find((i) => i.id === modal.id);
    return (
      <div className="oa-modal-backdrop" onClick={() => setModal(null)}>
        <section
          className="oa-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Organize thought"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="oa-section-heading">
            <h2>
              {existing?.status === "suggested"
                ? "Review this thought"
                : "Your thought"}
            </h2>
            <button onClick={() => setModal(null)} aria-label="Close">
              ×
            </button>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const patch = {
                title: String(f.get("title")),
                description: String(f.get("description")),
                kind: String(f.get("kind")),
                ...(["learning", "example"].includes(String(f.get("kind"))) ? { topicIds: f.getAll("topicIds").map(String),newTopicTitles:f.getAll("newTopicSelection").map(index=>String(f.get(`newTopicTitle-${index}`) || "")) } : {}),
                ...(String(f.get("kind")) === "example" ? { event: String(f.get("event") || ""), meaning: String(f.get("meaning") || ""), lesson: String(f.get("lesson") || ""), eventDate: String(f.get("eventDate") || ""), reuseEligible: f.has("reuseEligible") } : {}),
                ...(["achievement", "happy"].includes(String(f.get("kind"))) ? { event: String(f.get("event") || ""), meaning: String(f.get("meaning") || ""), eventDate: String(f.get("eventDate") || "") } : {}),
                ...(["project", "idea"].includes(String(f.get("kind"))) ? { currentState: String(f.get("currentState") || ""), outcome: String(f.get("outcome") || ""), motivation: String(f.get("motivation") || ""), nextTaskId: String(f.get("nextTaskId") || "") } : {}),
                ...(String(f.get("kind")) === "goal" ? { directionType: String(f.get("directionType")), currentState: String(f.get("currentState") || ""), outcome: String(f.get("outcome") || ""), finishCriteria: String(f.get("finishCriteria") || ""), eventDate: String(f.get("eventDate") || "") } : {}),
                ...(String(f.get("kind")) === "belief" ? { personaType: String(f.get("personaType")), theme: String(f.get("theme") || ""), directionIds: f.getAll("directionIds").map(String), eventDate: String(f.get("eventDate") || "") } : {}),
                ...(["project", "idea", "goal"].includes(String(f.get("kind"))) ? { goalIds: f.getAll("goalIds").map(String) } : {}),
                parentId: String(f.get("parentId") || ""),
                lane: String(f.get("lane")),
                status: "confirmed",
                sourceId: modal.sourceId,
                quote: String(f.get("quote") || modal.quote || ""),
              };
              const ok = await act(
                () =>
                  call(
                    existing ? `items/${existing.id}` : "items",
                    existing ? "PATCH" : "POST",
                    patch,
                  ),
                "Thought saved to your workspace.",
              );
              if (ok) setModal(null);
            }}
          >
            {error && (
              <p role="alert" className="oa-error">
                {error}
              </p>
            )}
            <label>
              Category
              <select
                name="kind"
                onChange={(event) => setModal({ ...modal, kind: event.target.value as Kind })}
                defaultValue={
                  modal.kind === "context" ? "question" : modal.kind
                }
              >
                {kinds.map((k) => (
                  <option value={k} key={k}>
                    {labels[k]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              English title
              <input
                name="title"
                defaultValue={modal.title}
                required
                autoFocus
              />
            </label>
            <label>
              Why it matters / desired outcome
              <textarea
                name="description"
                defaultValue={modal.description}
                rows={3}
              />
            </label>
            {["learning", "example"].includes(modal.kind || "") && <fieldset className="oa-topic-picker"><legend>Learning topics</legend>{(state!.topics || []).map((topic) => <label className="oa-check" key={topic.id}><input type="checkbox" name="topicIds" value={topic.id} defaultChecked={modal.topicIds?.includes(topic.id)} />{topic.title}</label>)}{!state!.topics?.length && <p className="oa-muted">Create a topic in Learnings when you want to group this thought.</p>}</fieldset>}
            {["learning","example"].includes(modal.kind || "") && modal.topicPlacementReason && <p className="oa-muted">Suggested placement: {modal.topicPlacementReason} Change the selections above to correct it.</p>}
            {["learning","example"].includes(modal.kind || "") && existing?.status==="suggested" && !!modal.proposedTopics?.length && <fieldset className="oa-topic-picker"><legend>Review proposed new topics</legend><p className="oa-muted">Select a topic to create it with this thought. You can correct its name or leave it unselected.</p>{modal.proposedTopics.map((topic,index)=><div key={index}><label className="oa-check"><input type="checkbox" name="newTopicSelection" value={index} />Create this topic</label><label>Topic name<input name={`newTopicTitle-${index}`} defaultValue={topic.title} maxLength={300} /></label><p className="oa-muted">{topic.description}</p></div>)}</fieldset>}
            {modal.kind === "example" && <><label>What happened<textarea name="event" defaultValue={modal.event} rows={3} /></label><label>Why it mattered<textarea name="meaning" defaultValue={modal.meaning} rows={2} /></label><label>Lesson from this experience<textarea name="lesson" defaultValue={modal.lesson} rows={2} /></label><label>Actual event date (leave blank if unknown)<input type="date" name="eventDate" defaultValue={modal.eventDate} /></label><label className="oa-check"><input type="checkbox" name="reuseEligible" defaultChecked={modal.reuseEligible !== false} />Allow this example in relevant assistance</label></>}
            {["achievement", "happy"].includes(modal.kind || "") && <><label>What happened<textarea name="event" defaultValue={modal.event} rows={3} /></label><label>Why this matters to you<textarea name="meaning" defaultValue={modal.meaning} rows={2} /></label><label>Actual event date (leave blank if unknown)<input type="date" name="eventDate" defaultValue={modal.eventDate} /></label><p className="oa-muted">Keep a real event in your own words. Illustration details do not become part of the original memory.</p></>}
            {["project", "idea"].includes(modal.kind || "") && <><label>Current state<textarea name="currentState" defaultValue={modal.currentState} rows={2} /></label><label>Desired outcome<textarea name="outcome" defaultValue={modal.outcome} rows={2} /></label><label>Why you started<textarea name="motivation" defaultValue={modal.motivation} rows={2} /></label><label>One next task<select name="nextTaskId" defaultValue={modal.nextTaskId || ""}><option value="">No task selected</option>{tasks.filter((task) => task.parentId === modal.id && !task.done).map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label></>}
            {modal.kind === "goal" && <><label>Direction record type<select name="directionType" defaultValue={modal.directionType || "goal"}>{["mission", "goal", "strategy", "challenge", "narrative"].map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}</select></label><label>Current state<textarea name="currentState" defaultValue={modal.currentState} rows={2} /></label><label>Desired outcome<textarea name="outcome" defaultValue={modal.outcome} rows={2} /></label><label>Checkable finish criteria<textarea name="finishCriteria" defaultValue={modal.finishCriteria} rows={2} /></label></>}
            {["goal", "belief"].includes(modal.kind || "") && <label>Known event date (leave blank if unknown)<input type="date" name="eventDate" defaultValue={modal.eventDate} /></label>}
            {modal.kind === "belief" && <><label>Persona statement type<select name="personaType" defaultValue={modal.personaType || "belief"}>{["belief", "value", "framework"].map((value) => <option key={value}>{value}</option>)}</select></label><label>Theme<input name="theme" defaultValue={modal.theme} placeholder="e.g. Creativity or relationships" /></label><fieldset className="oa-topic-picker"><legend>Related Direction records</legend>{confirmed.filter((entry) => entry.kind === "goal").map((entry) => <label className="oa-check" key={entry.id}><input type="checkbox" name="directionIds" value={entry.id} defaultChecked={modal.directionIds?.includes(entry.id)} />{entry.title}</label>)}</fieldset></>}
            {["project", "idea", "goal"].includes(modal.kind || "") && <fieldset className="oa-topic-picker"><legend>Confirmed goals this advances</legend>{confirmed.filter((entry) => entry.kind === "goal" && (entry.directionType || "goal") === "goal" && entry.id !== modal.id).map((entry) => <label className="oa-check" key={entry.id}><input type="checkbox" name="goalIds" value={entry.id} defaultChecked={modal.goalIds?.includes(entry.id)} />{entry.title}</label>)}<p className="oa-muted">Leave unlinked when no chosen goal applies.</p></fieldset>}
            <label>
              Project or idea this belongs to
              <select name="parentId" defaultValue={modal.parentId || ""}>
                <option value="">No parent yet</option>
                {work
                  .filter((w) => w.id !== modal.id)
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.title}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Focus lane
              <select name="lane" defaultValue={modal.lane || "Later"}>
                {["Now", "Next", "Later"].map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            {modal.sourceId && (
              <>
                <label>
                  Original source passage
                  <textarea
                    name="quote"
                    defaultValue={modal.quote}
                    readOnly={!!existing}
                    rows={4}
                  />
                </label>
                {sourceButton(modal.sourceId)}
                <p className="oa-muted">
                  Source quotes are preserved. New sourced thoughts must use a
                  passage that appears in the journal.
                </p>
              </>
            )}
            <div className="oa-actions">
              <button className="oa-primary" disabled={busy}>
                {busy
                  ? "Saving…"
                  : existing?.status === "suggested"
                    ? "Keep reviewed thought"
                    : "Save thought"}
              </button>
              <button type="button" onClick={() => setModal(null)}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      </div>
    );
  }

  if (loading)
    return (
      <div className="oa-root">
        <main className="oa-loading">Opening your saved workspace…</main>
      </div>
    );
  if (!state)
    return (
      <div className="oa-root">
        <main className="oa-loading">
          <h1>Couldn’t open your workspace.</h1>
          <p>{error}</p>
          <button
            onClick={() => void refresh().catch((e) => setError(e.message))}
          >
            Retry
          </button>
        </main>
      </div>
    );
  const page = (
    {
      Home: home,
      Batch: batch,
      NewJournal: newJournal,
      Review: review,
      Library: library,
      Journals: library,
      Work: workView,
      Learnings: learnings,
      Examples: learnings,
      Graph: graph,
      Buddy: buddy,
      Achievements: achievements,
      Morning: morning,
      Persona: () => persona(),
      Direction: () => persona(true),
      Ask: () => <>{heading("Ask about your thoughts.", "Answers draw on relevant eligible memories, with their original context.")}<AskMemory revision={state.revision} open={(citation) => { const item = state.items.find((entry) => entry.id === (citation.itemId || citation.id)); if (citation.sourceId) go("Library", citation.sourceId, captureThread, item?.sourceVersion); else if (item) setModal(item); }} /></>,
      Settings: settings,
    } as Record<string, () => React.ReactNode>
  )[view];
  return (
    <div className={`oa-root oa-density-${state.preferences.density} oa-width-${state.preferences.width}`} data-theme={state.preferences.theme}>
      <header className="oa-topbar">
        <button
          className="oa-menu-button"
          data-sidebar={state.preferences.sidebar}
          aria-label="Toggle sidebar"
          aria-expanded={menu}
          aria-controls="workspace-navigation"
          onClick={() => setMenu(!menu)}
        >
          ☰
        </button>
        <button className="oa-brand" onClick={() => go("Home")}>
          P <span>Project Action</span>
        </button>
        <span className="oa-muted">Saved on this computer</span>
      </header>
      <div className={`oa-app ${state.preferences.sidebar === "hidden" ? "oa-sidebar-hidden" : ""}`}>
        {menu && <button className="oa-nav-dismiss" aria-label="Close sidebar" onClick={() => setMenu(false)} />}
        <aside id="workspace-navigation" className={"oa-sidebar " + (menu ? "open" : "")}>
          <nav aria-label="Pages">
            {navigation.map(([key, icon, label]) => (
              <a
                key={key}
                href={`/?view=${key}`}
                className={view === key ? "selected" : ""}
                aria-current={view === key ? "page" : undefined}
                onClick={(e) => {
                  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  go(key);
                }}
              >
                <span aria-hidden="true">{icon}</span>
                {label}
                {key === "Review" && proposals.length > 0 && (
                  <small>{proposals.length}</small>
                )}
              </a>
            ))}
          </nav>
          <p>
            Capture a thought.
            <br />
            Give it context.
            <br />
            Choose what to keep.
          </p>
        </aside>
        <main className={`oa-main ${view === "Home" ? "oa-home-main" : ""}`}>
          {error && (
            <div role="alert" className="oa-error">
              {error}
              <button onClick={() => setError("")} aria-label="Dismiss error">
                ×
              </button>
            </div>
          )}
          {message && (
            <div role="status" className="oa-message">
              {message}
              <button
                onClick={() => setMessage("")}
                aria-label="Dismiss message"
              >
                ×
              </button>
            </div>
          )}
          {view === "Insights" ? (
            <div className="oa-legacy">
              <LegacyDashboard />
            </div>
          ) : page ? (
            page()
          ) : (
            home()
          )}
        </main>
      </div>
      {itemForm()}
      {customizeDialog()}
      {sourceModal && (
        <div className="oa-modal-backdrop" onClick={() => setSourceModal(null)}>
          <section
            className="oa-modal oa-source-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Original source"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="oa-section-heading">
              <h2>{sourceModal.title}</h2>
              <button
                onClick={() => setSourceModal(null)}
                aria-label="Close original source"
              >
                ×
              </button>
            </div>
            <SourceEvidence key={sourceModal.id} source={sourceModal} version={modalVersion} chooseVersion={setModalVersion} />
            <button
              onClick={() => {
                go("Library", sourceModal.id, captureThread, modalVersion);
                setSourceModal(null);
              }}
            >
              Open full journal page →
            </button>
          </section>
        </div>
      )}
      {ignore && (
        <div className="oa-modal-backdrop">
          <section
            className="oa-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Mark reminder irrelevant"
          >
            <h2>This reminder doesn’t fit anymore.</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const ok = await act(
                  () =>
                    call(`links/${ignore.id}`, "PATCH", {
                      status: "irrelevant",
                      comment: f.get("comment"),
                    }),
                  "Reminder marked irrelevant. Original sources and your comment are kept.",
                );
                if (ok) setIgnore(null);
              }}
            >
              {error && (
                <p role="alert" className="oa-error">
                  {error}
                </p>
              )}
              <label>
                What should your buddy understand?
                <textarea
                  name="comment"
                  required
                  rows={4}
                  placeholder="My thinking changed, or this connection misses the point…"
                />
              </label>
              <div className="oa-actions">
                <button className="oa-primary" disabled={busy}>
                  Mark irrelevant & keep comment
                </button>
                <button type="button" onClick={() => setIgnore(null)}>
                  Cancel
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
