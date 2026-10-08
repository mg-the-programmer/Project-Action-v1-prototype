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
import { kinds, passageStart } from "../../organizer/model";
import { LegacyDashboard } from "./App";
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
  context: "Needs context",
};
const navigation = [
  ["Home", "⌂", "Home"],
  ["Batch", "↑", "Import old journals & notes"],
  ["NewJournal", "＋", "New journal"],
  ["Review", "✓", "Review inbox"],
  ["Library", "▤", "Journals & notes"],
  ["Work", "□", "Projects & ideas"],
  ["Learnings", "◇", "Learnings & examples"],
  ["Graph", "⋈", "Connections"],
  ["Buddy", "✦", "Your buddy"],
  ["Achievements", "☆", "Wall of fame"],
  ["Morning", "☀", "Happy mornings"],
  ["Persona", "○", "Persona & direction"],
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
  const [graphZoom, setGraphZoom] = useState(1),
    [graphType, setGraphType] = useState("all");
  const [captureThread, setCaptureThread] = useState(
    params.get("thread") || "",
  );
  const [recording, setRecording] = useState(false),
    [recorded, setRecorded] = useState<File | null>(null);
  const [recordedUrl, setRecordedUrl] = useState("");
  const recorder = useRef<MediaRecorder | null>(null),
    media = useRef<MediaStream | null>(null);
  const captureForm = useRef<HTMLFormElement>(null);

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
      media.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(() => {
    const onPop = () => {
      const p = new URLSearchParams(location.search);
      setView(p.get("view") || "Home");
      setSelected(p.get("id") || "");
      setCaptureThread(p.get("thread") || "");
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
  function go(page: string, item = "", thread = captureThread) {
    setView(page);
    setSelected(item);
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
    if (page === "NewJournal") {
      setCaptureThread(thread);
      if (thread) url.searchParams.set("thread", thread);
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
  const sourceButton = (id?: string, label = "Read original source") =>
    id ? (
      <button
        className="oa-text"
        onClick={() => {
          const s = sourceById(id);
          if (s) setSourceModal(s);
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
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      media.current = stream;
      const r = new MediaRecorder(stream);
      recorder.current = r;
      const chunks: BlobPart[] = [];
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onstop = () => {
        const mime = r.mimeType || "audio/webm";
        setRecorded(
          new File(
            chunks,
            "Voice journal." + (mime.includes("mp4") ? "mp4" : "webm"),
            { type: mime },
          ),
        );
        setRecording(false);
        stream.getTracks().forEach((t) => t.stop());
      };
      r.start();
      setRecording(true);
      setError("");
    } catch {
      setError(
        "Microphone access is unavailable. You can upload a recording or write your journal.",
      );
    }
  }
  async function capture(e: FormEvent<HTMLFormElement>, mode: string) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    form.set("mode", mode);
    form.delete("files");
    const files = (
      e.currentTarget.elements.namedItem("files") as HTMLInputElement
    ).files;
    for (const file of files || []) form.append("files", file);
    if (recorded && mode === "current") form.append("files", recorded);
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
    const attention = state!.sources.filter(
      (s) => s.status === "failed",
    ).length;
    const sections = state!.preferences.sections;
    return (
      <>
        {heading(
          "A place for what’s on your mind.",
          "See what needs a decision, then choose where to focus.",
          <button className="oa-primary" onClick={() => go("NewJournal")}>
            Add a journal
          </button>,
        )}
        {!state!.sources.length && work.length === 0 ? (
          empty(
            "Start with your earlier thoughts.",
            "Import old journals and notes to give your buddy some context. Or start with a new reflection.",
            <>
              <button className="oa-primary" onClick={() => go("Batch")}>
                Import old journals & notes
              </button>
              <button onClick={() => go("NewJournal")}>
                Write a new journal
              </button>
            </>,
          )
        ) : (
          <>
            {sections.includes("attention") && (
              <div className="oa-summary">
                <button onClick={() => go("Review")}>
                  <b>{proposals.length}</b>
                  <span>thoughts to organize</span>
                </button>
                <button onClick={() => go("Buddy")}>
                  <b>
                    {
                      state!.links.filter((l) => l.status === "suggested")
                        .length
                    }
                  </b>
                  <span>connections to consider</span>
                </button>
                <button onClick={() => go("Batch")}>
                  <b>{attention}</b>
                  <span>sources need attention</span>
                </button>
                <button onClick={() => go("Library")}>
                  <b>{state!.sources.length}</b>
                  <span>journals & notes saved</span>
                </button>
              </div>
            )}
            {sections.includes("work") && (
              <>
                <div className="oa-section-heading">
                  <h2>Your focus</h2>
                  <button className="oa-text" onClick={() => manual("project")}>
                    ＋ Add project or idea
                  </button>
                </div>
                <div className="oa-lanes">
                  {(["Now", "Next", "Later"] as const).map((lane) => (
                    <section key={lane}>
                      <h3>
                        {lane}
                        <small>
                          {work.filter((w) => w.lane === lane).length}
                        </small>
                      </h3>
                      {work
                        .filter((w) => w.lane === lane)
                        .slice(0, 2)
                        .map((w) => {
                          const next = tasks.find(
                            (t) => t.parentId === w.id && !t.done,
                          );
                          return (
                            <article className="oa-work-card" key={w.id}>
                              <span className="oa-eyebrow">{w.kind}</span>
                              <button
                                className="oa-title-button"
                                onClick={() => go("Work", w.id)}
                              >
                                {w.title}
                              </button>
                              <p>
                                {next
                                  ? next.title
                                  : "Choose the next step when you are ready."}
                              </p>
                              <select
                                aria-label={`Priority for ${w.title}`}
                                value={w.lane}
                                onChange={(e) =>
                                  void act(() =>
                                    call(`items/${w.id}`, "PATCH", {
                                      lane: e.target.value,
                                    }),
                                  )
                                }
                              >
                                {["Now", "Next", "Later"].map((l) => (
                                  <option key={l}>{l}</option>
                                ))}
                              </select>
                            </article>
                          );
                        })}
                      {work.filter((w) => w.lane === lane).length > 2 && (
                        <button className="oa-text" onClick={() => go("Work")}>
                          Browse all projects & ideas →
                        </button>
                      )}
                      {!work.some((w) => w.lane === lane) && (
                        <p className="oa-muted">Room to choose your focus.</p>
                      )}
                    </section>
                  ))}
                </div>
              </>
            )}
            {sections.includes("recent") && (
              <section>
                <div className="oa-section-heading">
                  <h2>Recent journals & notes</h2>
                  <button className="oa-text" onClick={() => go("Library")}>
                    See all
                  </button>
                </div>
                {state!.sources.slice(-4).reverse().map(sourceRow)}
              </section>
            )}
            {sections.includes("learnings") && (
              <section>
                <h2>Learnings to return to</h2>
                {confirmed
                  .filter((i) => i.kind === "learning")
                  .slice(-3)
                  .map((i) => (
                    <div className="oa-record" key={i.id}>
                      <h3>{i.title}</h3>
                      <p>{i.description}</p>
                      {sourceButton(i.sourceId)}
                    </div>
                  ))}
              </section>
            )}
          </>
        )}
        <details className="oa-customize">
          <summary>Customize Home</summary>
          {[
            ["attention", "Review & processing overview"],
            ["work", "Now / Next / Later"],
            ["recent", "Recent journals"],
            ["learnings", "Recent learnings"],
          ].map(([key, label]) => (
            <label className="oa-check" key={key}>
              <input
                type="checkbox"
                checked={sections.includes(key)}
                onChange={(e) =>
                  void act(() =>
                    call("preferences", "PATCH", {
                      sections: e.target.checked
                        ? [...sections, key]
                        : sections.filter((s) => s !== key),
                    }),
                  )
                }
              />
              {label}
            </label>
          ))}
        </details>
      </>
    );
  }
  function batch() {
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
    const from = sourceById(l.from),
      to = sourceById(l.to);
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
          {sourceButton(l.to, "Revisit this moment")}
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
          {sourceButton(from?.id, "Read this journal")}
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
                setCaptureThread(e.target.value);
                setRecorded(null);
                const url = new URL(location.href);
                if (e.target.value)
                  url.searchParams.set("thread", e.target.value);
                else url.searchParams.delete("thread");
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
            {sources.map((s) => (
              <article className="oa-current-source" key={s.id}>
                {sourceRow(s)}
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
    return (
      <article className="oa-record" key={i.id}>
        <span className="oa-eyebrow">
          {labels[i.kind]}
          {i.topic ? " · " + i.topic : ""}
        </span>
        <h3>{i.title}</h3>
        <p>{i.description}</p>
        <div className="oa-actions">
          {sourceButton(i.sourceId)}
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
            (l.from === source.id || l.to === source.id) &&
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
            {source.audioFile && <audio controls src={audio(source)} />}
            <div className="oa-original">
              {source.text ||
                "No transcript yet. Your original recording is available above."}
            </div>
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
              <summary>Correct title or add transcript</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void act(
                    () =>
                      call(`sources/${source.id}`, "PATCH", {
                        title: f.get("title"),
                        text: f.get("text"),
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
                <label>
                  Original transcript
                  <textarea
                    key={source.id + "text"}
                    name="text"
                    rows={8}
                    defaultValue={source.text}
                  />
                </label>
                <p className="oa-muted">
                  Text supporting confirmed knowledge is preserved. Use a
                  follow-up to record a changed view.
                </p>
                <button disabled={busy}>Save correction</button>
              </form>
            </details>
            <div className="oa-actions">
              <button
                disabled={
                  !!source.threadId &&
                  state!.threads.find((t) => t.id === source.threadId)
                    ?.status !== "finished"
                }
                onClick={() => manual("example", source)}
              >
                Save a passage as an example
              </button>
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
            <h2>Related journals & notes</h2>
            {links.map((l) => {
              const other = sourceById(l.from === source.id ? l.to : l.from);
              return (
                <article className="oa-reference" key={l.id}>
                  <span className="oa-badge">{l.status}</span>
                  <button
                    className="oa-title-button"
                    onClick={() =>
                      other ? go("Library", other.id) : go("Work", l.to)
                    }
                  >
                    {other?.title || l.label}
                  </button>
                  <p>{l.reason}</p>
                  {(l.from === source.id ? l.toQuote : l.fromQuote) && (
                    <blockquote>
                      {l.from === source.id ? l.toQuote : l.fromQuote}
                    </blockquote>
                  )}
                  <button className="oa-text" onClick={() => setIgnore(l)}>
                    Mark irrelevant
                  </button>
                </article>
              );
            })}
            {!links.length && <p>No connections kept or suggested yet.</p>}
            <h3>Thoughts from this source</h3>
            {confirmed.filter((i) => i.sourceId === source.id).map(itemCard)}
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
    const topics = [
      ...new Set(
        confirmed
          .filter((i) => ["learning", "example"].includes(i.kind))
          .flatMap((i) =>
            i.topic
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
          ),
      ),
    ];
    const topic = selected;
    const rows = confirmed.filter(
      (i) =>
        ["learning", "example"].includes(i.kind) &&
        (!topic ||
          i.topic
            .split(",")
            .map((t) => t.trim())
            .includes(topic)) &&
        (i.title + " " + i.description)
          .toLowerCase()
          .includes(query.toLowerCase()),
    );
    return (
      <>
        {heading(
          topic || "Learnings, with examples from your life.",
          "A takeaway is easier to return to when you keep the experience behind it.",
          <button
            onClick={() => {
              manual("learning");
            }}
          >
            ＋ Add learning or example
          </button>,
        )}
        <div className="oa-tabs">
          <button
            className={!topic ? "selected" : ""}
            onClick={() => setSelected("")}
          >
            All topics
          </button>
          {topics.map((t) => (
            <button
              className={topic === t ? "selected" : ""}
              key={t}
              onClick={() => setSelected(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <label>
          Find a learning or example
          <input value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="oa-two-col">
          <section>
            <h2>My learnings</h2>
            {rows.filter((i) => i.kind === "learning").map(itemCard)}
            {!rows.some((i) => i.kind === "learning") && (
              <p className="oa-muted">
                Add a takeaway in your own words, or review one from a journal.
              </p>
            )}
          </section>
          <section>
            <h2>My examples</h2>
            {rows.filter((i) => i.kind === "example").map(itemCard)}
            {!rows.some((i) => i.kind === "example") && (
              <p className="oa-muted">
                Save a real experience that makes this topic meaningful to you.
              </p>
            )}
          </section>
        </div>
        <details>
          <summary>Hidden examples</summary>
          {state!.items
            .filter((i) => i.kind === "example" && i.hidden)
            .map((i) => (
              <div className="oa-source-row" key={i.id}>
                {i.title}
                <button
                  onClick={() =>
                    void act(
                      () => call(`items/${i.id}`, "PATCH", { hidden: false }),
                      "Example restored.",
                    )
                  }
                >
                  Restore
                </button>
              </div>
            ))}
        </details>
      </>
    );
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
    const all = [
      ...state!.sources.map((s) => ({
        id: s.id,
        title: s.title,
        type: s.type,
      })),
      ...confirmed.map((i) => ({ id: i.id, title: i.title, type: i.kind })),
    ];
    const nodes = all.filter(
      (n) => graphType === "all" || n.type === graphType,
    );
    const focus = selected;
    const sourceEdges = confirmed
      .filter((i) => i.sourceId)
      .map((i) => ({
        id: "source-" + i.id,
        from: i.sourceId!,
        to: i.id,
        label: "From source",
        status: "confirmed",
      }));
    const parentEdges = confirmed
      .filter((i) => i.parentId)
      .map((i) => ({
        id: "parent-" + i.id,
        from: i.parentId!,
        to: i.id,
        label: "Belongs to",
        status: "confirmed",
      }));
    const relevant = [...state!.links, ...sourceEdges, ...parentEdges].filter(
      (l) =>
        l.status === "confirmed" &&
        (!focus || l.from === focus || l.to === focus),
    );
    const included = focus
      ? nodes.filter(
          (n) =>
            n.id === focus ||
            relevant.some((l) => l.from === n.id || l.to === n.id),
        )
      : nodes;
    const points = included.map((n, index) => ({
      ...n,
      x:
        440 +
        Math.cos((index / Math.max(included.length, 1)) * Math.PI * 2) *
          Math.min(290, 100 + included.length * 15),
      y:
        260 +
        Math.sin((index / Math.max(included.length, 1)) * Math.PI * 2) * 170,
    }));
    const edges = relevant;
    return (
      <>
        {heading(
          "See where your thoughts meet.",
          "Confirmed connections and source references. Select a thought to focus its neighborhood.",
        )}
        <div className="oa-graph-tools">
          <label>
            Thought type
            <select
              value={graphType}
              onChange={(e) => setGraphType(e.target.value)}
            >
              <option value="all">All types</option>
              {["journal", "note", ...kinds].map((k) => (
                <option key={k} value={k}>
                  {labels[k] || k}
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={() => setGraphZoom(Math.min(2, graphZoom + 0.2))}
            aria-label="Zoom in"
          >
            ＋
          </button>
          <button
            onClick={() => setGraphZoom(Math.max(0.5, graphZoom - 0.2))}
            aria-label="Zoom out"
          >
            −
          </button>
          <button onClick={() => setSelected("")}>Show all</button>
        </div>
        <div className="oa-graph-scroll">
          <svg
            viewBox="0 0 880 520"
            style={{ width: 880 * graphZoom, height: 520 * graphZoom }}
            role="img"
            aria-label="Your connected journals, notes and confirmed thoughts"
          >
            {edges.map((l) => {
              const a = points.find((n) => n.id === l.from),
                b = points.find((n) => n.id === l.to);
              return a && b ? (
                <line key={l.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y}>
                  <title>{l.label}</title>
                </line>
              ) : null;
            })}
            {points.map((n) => (
              <g
                key={n.id}
                role="button"
                tabIndex={0}
                aria-label={n.title}
                onClick={() => setSelected(n.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") setSelected(n.id);
                }}
              >
                <circle cx={n.x} cy={n.y} r={selected === n.id ? 9 : 6} />
                <text x={n.x} y={n.y + 22} textAnchor="middle">
                  {n.title.slice(0, 30)}
                </text>
              </g>
            ))}
          </svg>
        </div>
        {selected && (
          <div className="oa-record">
            <h3>{all.find((n) => n.id === selected)?.title}</h3>
            <div className="oa-actions">
              {sourceById(selected) ? (
                <button onClick={() => go("Library", selected)}>
                  Read journal or note
                </button>
              ) : (
                <button
                  onClick={() =>
                    setModal(confirmed.find((i) => i.id === selected) || null)
                  }
                >
                  Open thought
                </button>
              )}
              <button onClick={() => setSelected("")}>Clear focus</button>
            </div>
          </div>
        )}
        <details>
          <summary>Draw a connection</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void act(
                () =>
                  call("links", "POST", {
                    from: f.get("from"),
                    to: f.get("to"),
                    label: f.get("label"),
                  }),
                "Connection saved.",
              );
            }}
          >
            <div className="oa-two-col">
              <label>
                From
                <select name="from">
                  {all.map((n) => (
                    <option value={n.id} key={n.id}>
                      {n.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                To
                <select name="to">
                  {all.map((n) => (
                    <option value={n.id} key={n.id}>
                      {n.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Relationship
              <input
                name="label"
                required
                placeholder="e.g. develops this idea"
              />
            </label>
            <button disabled={busy}>Keep connection</button>
          </form>
        </details>
      </>
    );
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
        <div className="oa-fame-wall">
          {rows.map((i) => (
            <article key={i.id}>
              <span className="oa-fame-star">☆</span>
              <p className="oa-eyebrow">A moment worth keeping</p>
              <h2>{i.title}</h2>
              <p>{i.description}</p>
              <blockquote>{i.quote}</blockquote>
              <div className="oa-actions">
                {sourceButton(i.sourceId, "Relive this moment")}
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
    return (
      <>
        {heading(
          "A gentle place to start.",
          "Spend a moment with something that made you happy.",
          <button onClick={() => manual("happy")}>＋ Add happy moment</button>,
        )}
        {moment ? (
          <article className="oa-morning">
            <span className="oa-morning-sun">☀</span>
            <h2>{moment.title}</h2>
            <blockquote>{moment.quote || moment.description}</blockquote>
            {moment.description && <p>{moment.description}</p>}
            {sourceById(moment.sourceId)?.audioFile && (
              <audio
                controls
                src={audio(sourceById(moment.sourceId)!, moment.start)}
              />
            )}
            <div className="oa-actions">
              {sourceButton(moment.sourceId, "Return to the whole journal")}
              <button
                onClick={() =>
                  setSelected(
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
  function persona() {
    return (
      <>
        {heading(
          "What matters to you, as it changes.",
          "Confirmed beliefs and direction. Earlier wording stays in the history.",
          <button onClick={() => manual("belief")}>
            ＋ Add belief or goal
          </button>,
        )}
        <div className="oa-two-col">
          <section>
            <h2>Beliefs, values & frameworks</h2>
            {confirmed.filter((i) => i.kind === "belief").map(itemCard)}
          </section>
          <section>
            <h2>Direction & goals</h2>
            {confirmed.filter((i) => i.kind === "goal").map(itemCard)}
          </section>
        </div>
      </>
    );
  }
  function settings() {
    return (
      <>
        {heading(
          "Your workspace, on this computer.",
          "Originals and decisions survive a restart. External services are configured separately.",
        )}
        <div className="oa-settings">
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
            <h2>Notion notes</h2>
            <span className="oa-badge">
              Markdown import available · live sync not connected
            </span>
            <p>
              Import exported Markdown from selected pages through Old batch.
              The dashboard’s runtime Notion connection has not been set up;
              your connected Codex account does not automatically provide it.
            </p>
            <button onClick={() => go("Batch")}>Import notes</button>
          </div>
          <div>
            <h2>Workspace backup</h2>
            <p>
              Saved locally in the project’s private data folder, including
              original audio. Export the organization data below; copy the
              complete private data folder when making a full backup.
            </p>
            <a className="oa-button" href="/api/export" download>
              Export workspace data
            </a>
          </div>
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
                topic: String(f.get("topic")),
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
            <label>
              Learning topics (separate with commas)
              <input name="topic" defaultValue={modal.topic} />
            </label>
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
      Persona: persona,
      Settings: settings,
    } as Record<string, () => React.ReactNode>
  )[view];
  return (
    <div className="oa-root">
      <header className="oa-topbar">
        <button
          className="oa-menu-button"
          aria-label="Toggle sidebar"
          onClick={() => setMenu(!menu)}
        >
          ☰
        </button>
        <button className="oa-brand" onClick={() => go("Home")}>
          P <span>Project Action</span>
        </button>
        <span className="oa-muted">Saved on this computer</span>
      </header>
      <div className="oa-app">
        <aside className={"oa-sidebar " + (menu ? "open" : "")}>
          <nav aria-label="Pages">
            {navigation.map(([key, icon, label]) => (
              <a
                key={key}
                href={`/?view=${key}`}
                className={view === key ? "selected" : ""}
                aria-current={view === key ? "page" : undefined}
                onClick={(e) => {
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
        <main className="oa-main">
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
            {sourceModal.audioFile && (
              <audio controls src={audio(sourceModal)} />
            )}
            <div className="oa-original">
              {sourceModal.text || "No transcript supplied."}
            </div>
            <button
              onClick={() => {
                go("Library", sourceModal.id);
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
