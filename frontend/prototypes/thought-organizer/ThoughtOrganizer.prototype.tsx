// THROWAWAY: minimal customizable workspace on the existing dashboard route.
// Sample analysis and all mutations live in memory; production must use real services.
import { useEffect, useRef, useState, type ReactNode, type FormEvent } from "react";
import { dashboardApi, type Entry, type Journal, type JournalAction } from "../../frontend/src/features/insights/api/insights-client";
import "./ThoughtOrganizer.prototype.css";

type View = "Home" | "Journals" | "Direction" | "Graph" | "Persona" | "Learnings" | "Examples" | "Ask" | "Insights";
type Lane = "Now" | "Next" | "Later";
type Work = { id: string; title: string; kind: "Project" | "Idea"; lane: Lane; outcome: string; current: string; goal?: string; tasks: { id: string; title: string; done: boolean }[] };
type Proposal = { id: string; kind: "Action" | "Idea" | "Belief" | "Example" | "Learning" | "Goal" | "Connection" | "Needs context"; title: string; why: string; quote: string; time: string; parent: string; status: "suggested" | "accepted" | "dismissed" };
type Example = { id: string; title: string; story: string; meaning: string; topics: string[]; hidden: boolean; source: string };
type Recording = { id: string; name: string; url?: string; state: string; followup: boolean; sample: boolean };
type Node = { id: string; label: string; kind: string; x: number; y: number };
type Link = { from: string; to: string; label: string; suggested?: boolean };
type Props = { entries: Entry[]; journals: Journal[]; actions: JournalAction[]; loadState: string };
const views: View[] = ["Home", "Journals", "Direction", "Graph", "Learnings", "Examples", "Ask", "Persona", "Insights"];
const defaultSections = [
  { id: "now", name: "Now", visible: true },
  { id: "inbox", name: "Review inbox", visible: true },
  { id: "work", name: "Projects & ideas", visible: false },
  { id: "journals", name: "Recent journals", visible: false },
  { id: "learnings", name: "Learning topics", visible: false },
  { id: "direction", name: "Direction", visible: false },
  { id: "graph", name: "Graph", visible: false },
];
const initialWork: Work[] = [
  { id: "video", title: "Make the first long-form video", kind: "Project", lane: "Now", outcome: "A complete video that expresses one idea clearly.", current: "The idea is recorded. The story needs a shape.", goal: "Express ideas through consistent creative work", tasks: [{ id: "outline", title: "Choose one journal idea and write a three-part outline", done: false }, { id: "shoot", title: "Record the opening without polishing every sentence", done: false }] },
  { id: "organizer", title: "Build a personal thought organizer", kind: "Project", lane: "Next", outcome: "A calm place to connect reflections and choose work.", current: "The spec is ready; a dashboard design is being explored.", tasks: [{ id: "design", title: "Choose the dashboard sections I need", done: false }] },
  { id: "automation", title: "Explore an automation for turning ideas into drafts", kind: "Idea", lane: "Later", outcome: "Understand whether the workflow would be useful.", current: "An interesting possibility, still uncommitted.", tasks: [] },
];
const initialProposals: Proposal[] = [
  { id: "action", kind: "Action", title: "Outline a full YouTube video around this journal idea", why: "This advances the video project. Start with an outline so the broad intention has a concrete next step.", quote: "இதை வந்து ஒரு full YouTube video வா எடுக்கணும்", time: "02:18", parent: "video", status: "suggested" },
  { id: "belief", kind: "Belief", title: "My own experiences make an explanation more meaningful", why: "This sounds like a belief about how you learn. Confirm the wording before it belongs in Persona.", quote: "Examples from my life will hit me very hard.", time: "04:32", parent: "Persona", status: "suggested" },
  { id: "context", kind: "Needs context", title: "What did you want to test?", why: "The recording does not identify what “it” means. Add a follow-up instead of creating a vague task.", quote: "So test பண்ணி பார்க்கலாம்.", time: "05:09", parent: "Unassigned", status: "suggested" },
];
const initialExamples: Example[] = [
  { id: "draft", title: "The draft that stayed a draft", story: "Sample scenario: I kept refining an outline instead of making a first recording.", meaning: "A small finished attempt gives me something real to improve.", topics: ["Creative consistency", "Learning by doing"], hidden: false, source: "Sample journal · 02:18" },
  { id: "connections", title: "An old note gave a new idea a home", story: "Sample scenario: I found a connection between a new reflection and a note I had forgotten.", meaning: "Returning to context can turn a scattered idea into a direction.", topics: ["Organizing thoughts"], hidden: false, source: "Sample Notion note" },
];
const graphNodes: Node[] = [
  { id: "journal", label: "A thought about creating", kind: "Voice journal", x: 390, y: 235 },
  { id: "video", label: "First long-form video", kind: "Project", x: 160, y: 105 },
  { id: "note", label: "A story needs a structure", kind: "Notion note", x: 620, y: 115 },
  { id: "goal", label: "Express my own ideas", kind: "Goal", x: 145, y: 350 },
  { id: "belief", label: "Learn through lived examples", kind: "Belief", x: 625, y: 350 },
  { id: "learning", label: "Creative consistency", kind: "Learning topic", x: 390, y: 440 },
  { id: "example", label: "The draft that stayed a draft", kind: "Personal example", x: 385, y: 60 },
];
const initialLinks: Link[] = [
  { from: "journal", to: "video", label: "inspired" }, { from: "video", to: "goal", label: "advances" },
  { from: "journal", to: "note", label: "develops", suggested: true }, { from: "journal", to: "belief", label: "supports", suggested: true },
  { from: "example", to: "learning", label: "illustrates" }, { from: "journal", to: "example", label: "contains" },
];
function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    Home: <><path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/></>,
    Journals: <><rect x="8" y="3" width="8" height="12" rx="4"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></>,
    Direction: <><circle cx="12" cy="12" r="9"/><path d="m16 8-3 5-5 3 3-5z"/></>,
    Graph: <><circle cx="5" cy="5" r="2"/><circle cx="19" cy="7" r="2"/><circle cx="12" cy="19" r="2"/><path d="m7 5 10 2M6 7l5 10m7-8-5 8"/></>,
    Learnings: <><path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1zM12 5v15"/></>,
    Examples: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 5V2h10v3M7 10h10M7 15h6"/></>,
    Ask: <><path d="M4 4h16v12H9l-5 4z"/><path d="M8 8h8M8 12h5"/></>,
    Persona: <><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
    Insights: <><path d="M4 20V8m8 12V3m8 17v-8M2 21h20"/></>,
    play: <path d="m8 5 11 7-11 7z"/>,
    plus: <path d="M12 4v16M4 12h16"/>,
    arrow: <path d="M4 12h16m-6-6 6 6-6 6"/>,
    check: <path d="m4 12 5 5L20 6"/>,
    close: <path d="m5 5 14 14M19 5 5 19"/>,
    upload: <><path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5"/></>,
    waves: <path d="M3 10v4m4-8v12m5-16v20m5-16v12m4-8v4"/>,
    search: <><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] ?? paths.arrow}</svg>;
}
function Tag({ children, tone = "" }: { children: ReactNode; tone?: string }) { return <span className={"proto-tag " + tone}>{children}</span>; }
function Button({ children, onClick, secondary = false, disabled = false, type = "button" }: { children: ReactNode; onClick?: () => void; secondary?: boolean; disabled?: boolean; type?: "button" | "submit" }) { return <button type={type} className={"proto-button " + (secondary ? "secondary" : "")} onClick={onClick} disabled={disabled}>{children}</button>; }
function SectionTitle({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) { return <div className="proto-section-heading"><div><p className="proto-eyebrow">{eyebrow}</p><h2>{title}</h2></div>{children}</div>; }
function Waveform({ small = false }: { small?: boolean }) { return <div className={"proto-waveform " + (small ? "small" : "")} aria-hidden="true">{Array.from({ length: small ? 23 : 64 }, (_, i) => <i key={i} style={{ height: 8 + ((i * 17 + i * i * 7) % 36) }} />)}</div>; }

export default function ThoughtOrganizerPrototype({ entries, journals, actions, loadState }: Props) {
  const params = new URLSearchParams(window.location.search);
  const [view, setView] = useState<View>(views.includes(params.get("view") as View) ? params.get("view") as View : "Home");
  const [sections, setSections] = useState(defaultSections);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [pageTitle, setPageTitle] = useState("Home");
  const [theme, setTheme] = useState("light");
  const [compact, setCompact] = useState(false);
  const [wide, setWide] = useState(false);
  const [work, setWork] = useState(initialWork);
  const [proposals, setProposals] = useState(initialProposals);
  const [examples, setExamples] = useState(initialExamples);
  const [topics, setTopics] = useState(["Creative consistency", "Learning by doing", "Organizing thoughts"]);
  const [topic, setTopic] = useState("Creative consistency");
  const [learnings, setLearnings] = useState([{ topic: "Creative consistency", text: "Make a small version first; improve what exists.", source: "Sample journal · 02:18" }, { topic: "Learning by doing", text: "Use a real attempt to find the next question.", source: "Direct sample entry" }]);
  const [thread, setThread] = useState<Recording[]>([{ id: "sample", name: "Turning an idea into a video", state: "Ready to reflect", followup: false, sample: true }]);
  const [finished, setFinished] = useState(false);
  const [journalTab, setJournalTab] = useState<"new" | "historical">("new");
  const [batch, setBatch] = useState([{ name: "Life journey", state: "Indexed" }, { name: "An automation idea", state: "Indexed" }, { name: "A late-night reflection", state: "Failed" }]);
  const [baselineReady, setBaselineReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [followupMode, setFollowupMode] = useState(false);
  const [source, setSource] = useState<{ title: string; quote: string; url?: string; time?: string; sample: boolean } | null>(null);
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [exampleSearch, setExampleSearch] = useState("");
  const [answer, setAnswer] = useState("");
  const [answerExample, setAnswerExample] = useState<Example | null>(null);
  const [goal, setGoal] = useState({ title: "Express ideas through consistent creative work", current: "Ideas live in recordings and scattered drafts.", desired: "A steady rhythm of finished videos in my own voice.", done: "Publish a finished video and reflect on what I learned." });
  const [goalHistory, setGoalHistory] = useState<string[]>([]);
  const [beliefs, setBeliefs] = useState([{ title: "My own experience helps me understand an idea", theme: "Learning", history: ["Earlier sample: Understand ideas through examples."], source: "Sample journal · 04:32" }, { title: "Finishing teaches me something polishing cannot", theme: "Creating", history: [] as string[], source: "Sample Notion note" }]);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [nodePositions, setNodePositions] = useState(graphNodes);
  const [graphCamera, setGraphCamera] = useState({ x: 0, y: 0, zoom: 1 });
  const graphDrag = useRef<{ node: string | null; x: number; y: number } | null>(null);
  const [graphFilter, setGraphFilter] = useState("All");
  const [links, setLinks] = useState(initialLinks);
  const [linkFrom, setLinkFrom] = useState("journal");
  const [linkTo, setLinkTo] = useState("note");
  const [linkLabel, setLinkLabel] = useState("related to");
  const [notionOpen, setNotionOpen] = useState(false);
  const [notionSelected, setNotionSelected] = useState(["Creative notes"]);
  const [notionSync, setNotionSync] = useState("Not connected · sample sources");
  const [modal, setModal] = useState<"work" | "example" | "goal" | "learning" | "topic" | "belief" | null>(null);
  const [draft, setDraft] = useState({ title: "", text: "", kind: "Idea", parent: "video", meaning: "", current: "", desired: "", done: "", editing: "" });
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [editingProposal, setEditingProposal] = useState<string | null>(null);
  const [clippedSource, setClippedSource] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioInput = useRef<HTMLInputElement>(null);
  const batchInput = useRef<HTMLInputElement>(null);
  const markdownInput = useRef<HTMLInputElement>(null);
  const objectUrls = useRef<string[]>([]);
  const pending = proposals.filter(p => p.status === "suggested");
  const signal = (text: string) => setNotice(text);
  function navigate(next: View) { setView(next); const url = new URL(window.location.href); url.searchParams.set("view", next); url.searchParams.delete("variant"); window.history.replaceState({}, "", url); }
  function moveSection(index: number, direction: number) {
    setSections(items => { const next = [...items]; const target = index + direction; if (target < 0 || target >= next.length) return items; [next[index], next[target]] = [next[target], next[index]]; return next; });
  }
  useEffect(() => { if (!notice) return; const id = setTimeout(() => setNotice(""), 4200); return () => clearTimeout(id); }, [notice]);
  useEffect(() => () => { recorderRef.current?.stream.getTracks().forEach(t => t.stop()); objectUrls.current.forEach(url => URL.revokeObjectURL(url)); }, []);
  function showSource(title = "Turning an idea into a video", quote = initialProposals[0].quote, time = "02:18") {
    setSource({ title, quote, time, sample: true });
  }
  async function openRealJournal(journal: Journal) {
    const chunks = await dashboardApi.journalContext(journal.source_file);
    const audioEntry = entries.find(e => e.source_file === journal.source_file);
    setSource({ title: journal.journal_name, quote: chunks.map(c => c.content).join("\n\n"), url: audioEntry ? dashboardApi.audioUrl(audioEntry.id, audioEntry.audio_offset ?? 0) : undefined, sample: false });
  }
  function acceptProposal(proposal: Proposal) {
    if (proposal.id.startsWith("thread-") && !finished) { signal("Finish this reflection before accepting its proposals."); return; }
    if (proposal.kind === "Needs context") { setFollowupMode(true); navigate("Journals"); return; }
    if (proposal.kind === "Action") setWork(items => items.map(w => w.id === proposal.parent ? { ...w, tasks: [...w.tasks, { id: "task-" + Date.now(), title: proposal.title, done: false }] } : w));
    if (proposal.kind === "Idea") setWork(items => [...items, { id: "idea-" + Date.now(), title: proposal.title, kind: "Idea", lane: "Later", current: "Accepted from a sample reflection.", outcome: proposal.why, tasks: [] }]);
    if (proposal.kind === "Belief") setBeliefs(items => [...items, { title: proposal.title, theme: "Learning", history: [], source: "Sample journal · " + proposal.time }]);
    if (proposal.kind === "Example") setExamples(items => [...items, { id: "ex-" + Date.now(), title: proposal.title, story: proposal.quote, meaning: proposal.why, topics: [topic], hidden: false, source: "Sample journal · " + proposal.time }]);
    if (proposal.kind === "Learning") setLearnings(items => [...items, { topic, text: proposal.title, source: "Sample journal · " + proposal.time }]);
    if (proposal.kind === "Connection") setLinks(items => items.map(l => l.from === "journal" && l.to === "note" ? { ...l, suggested: false } : l));
    if (proposal.kind === "Goal") { setGoalHistory(items => [...items, goal.title]); setGoal(g => ({ ...g, title: proposal.title })); }
    setProposals(items => items.map(p => p.id === proposal.id ? { ...p, status: "accepted" } : p));
    signal(proposal.kind === "Action" ? "Task added under the chosen project. Preview changes are temporary." : proposal.kind + " confirmed in this preview.");
  }
  function finishReflection() {
    if (thread.some(j => j.state === "Processing sample analysis")) return;
    setFinished(true);
    const candidates: Proposal[] = [{ ...initialProposals[0], title: "Write a three-part outline for the first long-form video", status: "suggested", id: "thread-action" },
      { id: "thread-idea", kind: "Idea", title: "Explore a repeatable journal-to-outline workflow", why: "An exploratory idea, separate from committing to build it. Keep it in Later.", quote: "Sample follow-up: I want a structure for these ideas.", time: "01:05", parent: "automation", status: "suggested" },
      { id: "thread-learning", kind: "Learning", title: "Give an idea a small shape before choosing a large commitment", why: "Fits Creative consistency; linked to the sample thread.", quote: "Sample reflection: start with one small outline.", time: "01:20", parent: "Creative consistency", status: "suggested" },
      { id: "thread-link", kind: "Connection", title: "Connect this journal to the story-structure note", why: "Both discuss giving a thought a clear beginning, middle, and end.", quote: "Sample reflection + sample note", time: "02:18", parent: "Graph", status: "suggested" }];
    setProposals(items => [...items.filter(p => !p.id.startsWith("thread-")), ...candidates.map(candidate => items.find(p => p.id === candidate.id) ?? candidate)]);
    signal("Reflection finished. Review the proposed structure before accepting anything.");
  }
  function addRecording(name: string, file?: Blob, isFollowup = false) {
    if (!isFollowup) setProposals(items => items.filter(p => !p.id.startsWith("thread-")));
    const url = file ? URL.createObjectURL(file) : undefined;
    if (url) objectUrls.current.push(url);
    const id = "journal-" + Date.now();
    const item: Recording = { id, name, url, state: "Audio ready", followup: isFollowup, sample: !file };
    setThread(items => isFollowup ? [...items, item] : [item]);
    setFinished(false); setFollowupMode(false);
    signal("Audio added to this preview only. Choose Preview analysis to try the sample workflow.");
  }
  async function startRecording() {
    if (recording) { recorderRef.current?.stop(); setRecording(false); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream); const chunks: BlobPart[] = [];
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => { addRecording(followupMode ? "My follow-up reflection" : "My new voice journal", new Blob(chunks, { type: recorder.mimeType }), followupMode); stream.getTracks().forEach(t => t.stop()); };
      recorderRef.current = recorder; recorder.start(); setRecording(true);
    } catch { signal("Microphone access is unavailable. You can upload a recording instead."); }
  }
  function previewAnalysis() {
    setThread(items => items.map(j => ({ ...j, state: "Processing sample analysis" })));
    setTimeout(() => { setThread(items => items.map(j => ({ ...j, state: "Ready to reflect" }))); signal("Sample analysis ready. It illustrates the flow; it is not a transcription of your audio."); }, 1400);
  }
  function taskToggle(workId: string, taskId: string) { setWork(items => items.map(w => w.id === workId ? { ...w, tasks: w.tasks.map(t => t.id === taskId ? { ...t, done: !t.done } : t) } : w)); }
  function openModal(kind: typeof modal, editing = "") {
    setClippedSource(null);
    const example = examples.find(e => e.id === editing);
    const belief = beliefs.find(b => b.title === editing);
    const item = work.find(w => w.id === editing);
    setDraft({ title: example?.title ?? belief?.title ?? item?.title ?? "", text: example?.story ?? item?.outcome ?? "", meaning: example?.meaning ?? "", kind: item?.kind ?? "Idea", parent: "video", current: goal.current, desired: goal.desired, done: goal.done, editing });
    if (kind === "goal") setDraft(d => ({ ...d, title: goal.title }));
    setModal(kind);
  }
  function submitModal(event: FormEvent) {
    event.preventDefault();
    if (modal === "work") {
      if (draft.kind === "Task") setWork(items => items.map(w => w.id === draft.parent ? { ...w, tasks: [...w.tasks, { id: "manual-" + Date.now(), title: draft.title, done: false }] } : w));
      else if (draft.editing) setWork(items => items.map(w => w.id === draft.editing ? { ...w, title: draft.title, outcome: draft.text, kind: draft.kind as "Idea" | "Project" } : w));
      else setWork(items => [...items, { id: "manual-" + Date.now(), title: draft.title, kind: draft.kind as "Idea" | "Project", lane: "Later", current: "Added directly by me.", outcome: draft.text || "An outcome to clarify.", tasks: [] }]);
    }
    if (modal === "example") {
      if (draft.editing) setExamples(items => items.map(e => e.id === draft.editing ? { ...e, title: draft.title, story: draft.text, meaning: draft.meaning } : e));
      else setExamples(items => [...items, { id: "manual-" + Date.now(), title: draft.title, story: draft.text, meaning: draft.meaning, topics: [topic], hidden: false, source: clippedSource ?? "Entered directly in this preview" }]);
    }
    if (modal === "goal") { setGoalHistory(items => [...items, goal.title + " · " + goal.desired]); setGoal({ title: draft.title, current: draft.current, desired: draft.desired, done: draft.done }); }
    if (modal === "belief") setBeliefs(items => items.map(b => b.title === draft.editing ? { ...b, title: draft.title, history: [...b.history, b.title] } : b));
    if (modal === "learning") setLearnings(items => [...items, { topic, text: draft.title, source: "Entered directly in this preview" }]);
    if (modal === "topic") { setTopics(items => items.includes(draft.title) ? items : [...items, draft.title]); setTopic(draft.title); }
    setModal(null); signal("Saved in the preview. Reload resets temporary changes.");
  }
  function ask(event: FormEvent) {
    event.preventDefault();
    const relevant = /creat|draft|video|consisten|finish|publish|learning by doing|outline/i.test(query);
    const found = relevant ? examples.find(e => !e.hidden && e.topics.includes("Creative consistency")) ?? null : null;
    setAnswerExample(found);
    setAnswer(relevant ? "Try one small finished attempt: choose a single idea, give it a three-part outline, and record a first version. Your sample learning is to improve something that exists. Review the source before deciding whether this fits." : "No matching personal example is known in this preview. Add a learning or an example about this topic, or search your original notes.");
  }
  const navButton = (item: View) => <button key={item} aria-label={item} onClick={() => navigate(item)} className={view === item ? "active" : ""}><Icon name={item} size={17}/><span>{item}</span></button>;
  const nav = <nav aria-label="Workspace pages">{(["Home", "Journals", "Graph", "Learnings", "Examples"] as View[]).map(navButton)}<details className="minimal-more"><summary>More</summary>{(["Direction", "Persona", "Ask", "Insights"] as View[]).map(navButton)}</details></nav>;
  const reviewCard = (p: Proposal, compact = false) => <article key={p.id} className={"proto-review-card " + (p.kind === "Needs context" ? "needs-context" : "")}>
    <div className="proto-between"><Tag tone={p.kind === "Needs context" ? "amber" : ""}>{p.kind}</Tag><button className="proto-text-button" onClick={() => showSource("Sample source", p.quote, p.time)}><Icon name="play" size={14}/>{p.time}</button></div>
    {editingProposal === p.id ? <label className="proto-parent">English suggestion title<input aria-label="English suggestion title" value={p.title} onChange={e => setProposals(items => items.map(item => item.id === p.id ? { ...item, title: e.target.value } : item))}/></label> : <h3>{p.title}</h3>}<p>{p.why}</p>{compact ? <details className="proto-quote-details"><summary>Original words · {p.id.startsWith("thread-") ? "finished reflection" : "historical sample"}</summary><blockquote lang={p.quote.includes("இ") ? "ta" : undefined}>{p.quote}</blockquote></details> : <blockquote lang={p.quote.includes("இ") ? "ta" : undefined}>{p.quote}</blockquote>}
    {p.kind === "Action" && <label className="proto-parent">Put under <select aria-label="Suggestion parent" value={p.parent} onChange={e => setProposals(items => items.map(item => item.id === p.id ? { ...item, parent: e.target.value } : item))}>{work.map(w => <option key={w.id} value={w.id}>{w.title}</option>)}</select></label>}
    <div className="proto-card-actions"><Button disabled={p.id.startsWith("thread-") && !finished} onClick={() => acceptProposal(p)}>{p.kind === "Needs context" ? "Add a follow-up" : p.kind === "Action" ? "Accept as task" : "Confirm"}</Button>
    {p.kind !== "Needs context" && <button className="proto-text-button" onClick={() => setEditingProposal(editingProposal === p.id ? null : p.id)}>{editingProposal === p.id ? "Done editing" : "Edit"}</button>}
    <button className="proto-text-button muted" onClick={() => setProposals(items => items.map(item => item.id === p.id ? { ...item, status: "dismissed" } : item))}>Dismiss</button></div>
  </article>;
  const projectCard = (item: Work, dense = false) => <article className={"proto-project-card " + (dense ? "dense" : "")} key={item.id}>
    <div className="proto-between"><Tag>{item.kind}</Tag><select aria-label={"Focus lane for " + item.title} value={item.lane} onChange={e => setWork(items => items.map(w => w.id === item.id ? { ...w, lane: e.target.value as Lane } : w))}>{["Now", "Next", "Later"].map(l => <option key={l}>{l}</option>)}</select></div>
    <h3><button onClick={() => openModal("work", item.id)}>{item.title}</button></h3><p>{item.outcome}</p>
    {item.goal && <div className="proto-goal-line"><Icon name="Direction" size={14}/><button onClick={() => navigate("Direction")}>{item.goal}</button></div>}
    <div className="proto-task-list">{item.tasks.length ? item.tasks.map(t => <label key={t.id} className={t.done ? "complete" : ""}><input type="checkbox" checked={t.done} onChange={() => taskToggle(item.id, t.id)}/><span>{t.title}</span></label>) : <button className="proto-text-button" onClick={() => { openModal("work"); setDraft(d => ({ ...d, kind: "Task", parent: item.id })); }}>+ Define a next step</button>}</div>
    {!dense && <div className="proto-current"><span>Where I am</span>{item.current}</div>}
    <div className="proto-project-footer"><button onClick={() => showSource()}><Icon name="waves" size={14}/> Return to the thought</button><span>{item.tasks.filter(t => t.done).length}/{item.tasks.length} done</span></div>
  </article>;

  function journalView() {
    return <><SectionTitle eyebrow="CAPTURE → REFLECT → CHOOSE" title="Journals"><div className="proto-segment"><button className={journalTab === "new" ? "active" : ""} onClick={() => setJournalTab("new")}>New journals</button><button className={journalTab === "historical" ? "active" : ""} onClick={() => setJournalTab("historical")}>Historical batch</button></div></SectionTitle>
    {journalTab === "historical" ? <div className="proto-two-columns"><section className="proto-panel"><div className="proto-between"><h3>Build the historical baseline</h3><Tag tone={baselineReady ? "" : "amber"}>{baselineReady ? "Marked ready" : "Review coverage"}</Tag></div><p>Older recordings become searchable evidence. Reviewing them does not automatically create today's tasks.</p><div className="proto-metrics"><div><b>{batch.filter(b => b.state === "Indexed").length}</b><span>indexed</span></div><div><b>{batch.filter(b => b.state === "Failed").length}</b><span>failed</span></div><div><b>{pending.length}</b><span>awaiting review</span></div></div>{batch.map((b, i) => <div className="proto-source-row" key={b.name}><Icon name="Journals"/><div><b>{b.name}</b><span>{b.state} · sample processing</span></div>{b.state === "Failed" ? <button className="proto-text-button" onClick={() => { setBatch(items => items.map((item, index) => index === i ? { ...item, state: "Processing" } : item)); setTimeout(() => setBatch(items => items.map((item, index) => index === i ? { ...item, state: "Indexed" } : item)), 900); }}>Retry</button> : <Tag>{b.state}</Tag>}</div>)}<div className="proto-card-actions"><Button onClick={() => batchInput.current?.click()}><Icon name="upload" size={16}/> Import old recordings</Button><Button secondary onClick={() => { setBaselineReady(true); signal("Historical baseline marked ready for this preview."); }}>Mark baseline ready</Button></div><p className="proto-footnote">Batch processing is simulated; originals selected here are not sent to a service.</p></section><section><h3 className="proto-subheading">A baseline you can inspect</h3><p>Coverage stays visible, even if one recording fails. Reviewed knowledge is confirmed separately.</p>{pending.slice(0, 2).map(p => reviewCard(p, true))}</section></div> :
    <div className="proto-journal-layout"><section><div className="proto-capture-card"><div><Tag>{followupMode ? "Linked follow-up" : "New reflection"}</Tag><h3>{followupMode ? "Follow-up journal" : "New journal"}</h3><p>{followupMode ? "Add to this reflection before finishing." : "Record or upload, then review when the reflection is finished."}</p></div><div className="proto-card-actions"><Button onClick={() => void startRecording()}><Icon name="Journals" size={16}/>{recording ? "Stop recording" : followupMode ? "Record follow-up" : "Record a journal"}</Button><Button secondary onClick={() => audioInput.current?.click()}><Icon name="upload" size={16}/>Upload audio</Button></div>{recording && <div className="proto-recording"><span className="proto-dot"/>Recording… <Waveform small/></div>}</div>
    <div className="proto-between proto-thread-header"><h3>Your reflection thread</h3><Tag tone={finished ? "" : "amber"}>{finished ? "Finished · review proposals" : "Still reflecting"}</Tag></div>
    <div className="proto-timeline">{thread.map((j, index) => <article key={j.id}><span className="proto-timeline-number">{index + 1}</span><div className="proto-between"><div><Tag>{j.followup ? "Follow-up journal" : "Voice journal"}</Tag><h3>{j.name}</h3><p>{j.state} · {j.sample ? "sample journal" : "your audio, held temporarily"}</p></div><button className="proto-icon-button" aria-label={"Open " + j.name} onClick={() => setSource({ title: j.name, quote: j.sample ? initialProposals[0].quote : "Your audio is available here. The prototype does not transcribe it; Preview analysis uses a labeled sample scenario.", url: j.url, sample: j.sample })}><Icon name="play"/></button></div><Waveform/>{j.url && <audio controls src={j.url}/>}<p className="proto-caption">Sample analysis: a broad creative intention becomes clearer with an outline and a related old note.</p></article>)}</div>
    <div className="proto-card-actions"><Button secondary onClick={previewAnalysis}>Preview analysis</Button><Button secondary onClick={() => { setFollowupMode(true); setFinished(false); signal("Follow-up mode selected. Record, upload, or add a sample continuation."); }}>Add follow-up</Button>{followupMode && <button className="proto-text-button" onClick={() => addRecording("A sample clarification", undefined, true)}>Try a sample follow-up</button>}<Button onClick={finishReflection} disabled={finished || thread.some(j => j.state === "Processing sample analysis")}>{finished ? "Reflection finished" : "Finish reflection"}<Icon name="arrow" size={16}/></Button></div>
    <p className="proto-footnote">Analysis and transcription shown here are sample outputs. Audio you add stays in this browser session.</p>
    {finished && <div className="proto-finished-review"><SectionTitle eyebrow="PROPOSED STRUCTURE" title="Review suggestions"/>{pending.filter(p => p.id.startsWith("thread")).map(p => reviewCard(p))}</div>}</section>
    <details className="proto-memory-rail"><summary>Related context</summary><p className="proto-eyebrow">YOUR HISTORY CAN ANSWER BACK</p><h3>A few threads worth returning to</h3><article><Tag>Related voice moment</Tag><h4>“I want to make a full video from this.”</h4><p>This sample thought develops the same creative intention. It does not prove that your priorities stayed the same.</p><button className="proto-audio-chip" onClick={() => showSource()}><Icon name="play" size={16}/>Revisit 02:18 <Waveform small/></button></article><article><Tag>Notion note</Tag><h4>A story needs a structure</h4><p>Possible connection: both thoughts need a shape before they become a project.</p><button className="proto-text-button" onClick={() => showSource("Sample Notion note", "Sample note: choose one idea, find its tension, and give it a beginning, middle, and end.", "")}>Open source <Icon name="arrow" size={15}/></button></article><article><Tag>Confirmed sample goal</Tag><h4>{goal.title}</h4><button className="proto-text-button" onClick={() => navigate("Direction")}>Check my Direction</button></article></details></div>}
    {journals.length > 0 && <section className="proto-panel proto-live-sources"><SectionTitle eyebrow="READ-ONLY · EXISTING APP" title="Your ingested journals"/>{journals.map(j => <div className="proto-source-row" key={j.source_file}><Icon name="Journals"/><div><b>{j.journal_name}</b><span>{j.chunk_count} source passages</span></div><Button secondary onClick={() => void openRealJournal(j).catch(() => signal("Could not open this source. Check the local API."))}>Open original</Button></div>)}</section>}</>;
  }
  function directionView() {
    return <><SectionTitle eyebrow="TELOS-INSPIRED DIRECTION" title="Direction"><Button onClick={() => openModal("goal")}>Edit Direction</Button></SectionTitle><div className="proto-direction-hero"><Tag>Confirmed sample direction</Tag><h3>Make ideas tangible through creative work.</h3><p>Use this sample mission to explore how long-term intent can guide one concrete next step.</p></div><div className="proto-two-columns"><section className="proto-panel"><p className="proto-eyebrow">GOAL</p><h3>{goal.title}</h3><div className="proto-state-path"><div><span>Current state</span><p>{goal.current}</p></div><Icon name="arrow"/><div><span>Desired outcome</span><p>{goal.desired}</p></div></div><div className="proto-done-definition"><Icon name="check"/><div><b>How I will know</b><p>{goal.done}</p></div></div><button className="proto-text-button" onClick={() => navigate("Home")}>Linked project: First long-form video <Icon name="arrow" size={16}/></button><details><summary>Revision history ({goalHistory.length})</summary>{goalHistory.length ? goalHistory.map((h, i) => <p key={i}>{h}</p>) : <p>No revisions yet. Edit the goal to try history.</p>}</details></section><section className="proto-direction-notes"><article><p className="proto-eyebrow">STRATEGY</p><h3>Give one idea a small, finished shape.</h3><p>Choose a single journal thought, make a draft, then use the attempt to find the next improvement.</p></article><article><p className="proto-eyebrow">CURRENT CHALLENGE</p><h3>Ideas arrive faster than they become finished work.</h3><p>Sample challenge. The system can suggest this wording; you confirm whether it describes you.</p></article><article><p className="proto-eyebrow">VALUES & BELIEFS</p><h3>Ground explanations in lived experience.</h3><button className="proto-text-button" onClick={() => navigate("Persona")}>Open Persona <Icon name="arrow" size={16}/></button></article></section></div></>;
  }
  function graphView() {
    const selected = nodePositions.find(n => n.id === selectedNode);
    const visible = nodePositions.filter(n => graphFilter === "All" || (graphFilter === "Sources" ? ["Voice journal", "Notion note"].includes(n.kind) : graphFilter === "Work" ? ["Project", "Goal"].includes(n.kind) : ["Belief", "Learning topic", "Personal example"].includes(n.kind)));
    return <><SectionTitle eyebrow="" title="Graph"><select aria-label="Filter graph" value={graphFilter} onChange={e => { setGraphFilter(e.target.value); setSelectedNode(null); }}>{["All", "Sources", "Work", "Knowledge"].map(f => <option key={f}>{f}</option>)}</select></SectionTitle>
      <div className={"minimal-graph-layout " + (selected ? "has-selection" : "")}><section className="minimal-graph-canvas">
        <svg viewBox="0 0 800 520" role="img" aria-label="Graph of journals, notes, and thoughts"
          onPointerDown={e => { const node = (e.target as Element).closest("[data-node]")?.getAttribute("data-node") ?? null; const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse()); graphDrag.current = { node, x: point.x, y: point.y }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={e => { const drag = graphDrag.current; if (!drag) return; const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse()); const dx = point.x - drag.x, dy = point.y - drag.y; if (drag.node) setNodePositions(items => items.map(n => n.id === drag.node ? { ...n, x: n.x + dx / graphCamera.zoom, y: n.y + dy / graphCamera.zoom } : n)); else setGraphCamera(c => ({ ...c, x: c.x + dx, y: c.y + dy })); graphDrag.current = { ...drag, x: point.x, y: point.y }; }}
          onPointerUp={() => { if (graphDrag.current) setSelectedNode(graphDrag.current.node); graphDrag.current = null; }} onPointerCancel={() => { graphDrag.current = null; }}>
          <g transform={"translate(" + graphCamera.x + "," + graphCamera.y + ") translate(400,260) scale(" + graphCamera.zoom + ") translate(-400,-260)"}>
            {links.map((link, i) => { const from = nodePositions.find(n => n.id === link.from)!; const to = nodePositions.find(n => n.id === link.to)!; if (!visible.includes(from) || !visible.includes(to)) return null; return <line key={i} x1={from.x} y1={from.y} x2={to.x} y2={to.y} className={(link.suggested ? "suggested " : "") + (selectedNode === link.from || selectedNode === link.to ? "connected" : "")}/>; })}
            {visible.map(node => <g data-node={node.id} key={node.id} role="button" tabIndex={0} aria-label={"Select " + node.label} onClick={() => setSelectedNode(node.id)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedNode(node.id); } }} className={"minimal-node " + (["Voice journal", "Notion note"].includes(node.kind) ? "source " : "") + (node.id === selectedNode ? "selected" : "")} transform={"translate(" + node.x + "," + node.y + ")"}><circle className="minimal-node-hit" r="22"/><circle r={node.id === selectedNode ? 8 : 5}/><text textAnchor="middle" y="25">{node.label}</text></g>)}
          </g>
        </svg>
        <div className="minimal-graph-footer"><span>Drag to explore · dashed links need review</span><div><button aria-label="Zoom out" onClick={() => setGraphCamera(c => ({ ...c, zoom: Math.max(.5, c.zoom - .2) }))}>−</button><span>{Math.round(graphCamera.zoom * 100)}%</span><button aria-label="Zoom in" onClick={() => setGraphCamera(c => ({ ...c, zoom: Math.min(2.5, c.zoom + .2) }))}>+</button><button onClick={() => { setGraphCamera({ x: 0, y: 0, zoom: 1 }); setNodePositions(graphNodes); }}>Reset</button></div></div>
      </section>{selected && <aside className="minimal-node-detail"><button className="minimal-close" aria-label="Close node details" onClick={() => setSelectedNode(null)}>×</button><p>{selected.kind}</p><h3>{selected.label}</h3><button className="proto-text-button" onClick={() => showSource(selected.label)}>Open source</button><h4>Connections</h4>{links.filter(l => l.from === selectedNode || l.to === selectedNode).map((link, i) => <article key={i}><p>{link.label} · {nodePositions.find(n => n.id === (link.from === selectedNode ? link.to : link.from))?.label}</p>{link.suggested && <><small>Suggested · sample evidence: shared creative intention</small><div className="proto-card-actions"><button className="proto-text-button" onClick={() => setLinks(items => items.map(l => l === link ? { ...l, suggested: false } : l))}>Confirm</button><button className="proto-text-button" onClick={() => setLinks(items => items.filter(l => l !== link))}>Dismiss</button></div></>}</article>)}<details><summary>Add or edit a connection</summary><label>From<select value={linkFrom} onChange={e => setLinkFrom(e.target.value)}>{nodePositions.map(n => <option key={n.id} value={n.id}>{n.label}</option>)}</select></label><label>To<select value={linkTo} onChange={e => setLinkTo(e.target.value)}>{nodePositions.map(n => <option key={n.id} value={n.id}>{n.label}</option>)}</select></label><label>Relationship<input value={linkLabel} onChange={e => setLinkLabel(e.target.value)}/></label><Button secondary onClick={() => { if (linkFrom !== linkTo && linkLabel.trim()) { setLinks(items => [...items.filter(l => !(l.from === linkFrom && l.to === linkTo)), { from: linkFrom, to: linkTo, label: linkLabel }]); signal("Connection saved in the preview."); } }}>Save link</Button></details></aside>}</div>
    </>;
  }
  function learningsView() {
    return <><SectionTitle eyebrow="WHAT I AM LEARNING" title="Learnings"><Button onClick={() => openModal("topic")}><Icon name="plus" size={16}/>Topic</Button></SectionTitle><div className="proto-learning-layout"><aside className="proto-topic-list">{topics.map(t => <button key={t} onClick={() => setTopic(t)} className={topic === t ? "active" : ""}><Icon name="Learnings"/><span>{t}</span><small>{examples.filter(e => e.topics.includes(t) && !e.hidden).length}</small></button>)}</aside><section><div className="proto-between"><div><p className="proto-eyebrow">LEARNING TOPIC</p><h3 className="proto-topic-title">{topic}</h3></div><Tag>My collection</Tag></div><div className="proto-two-columns"><section><div className="proto-between proto-subheading"><h3>My learnings</h3><button className="proto-text-button" onClick={() => openModal("learning")}>+ Add</button></div>{learnings.filter(l => l.topic === topic).map((l, i) => <article className="proto-learning-card" key={i}><span className="proto-learning-number">{i + 1}</span><h4>{l.text}</h4><button className="proto-text-button" onClick={() => showSource(l.source, l.text)}>{l.source}</button></article>)}{!learnings.some(l => l.topic === topic) && <div className="proto-empty">Write your first takeaway. Direct entries save immediately in this preview.</div>}</section><section><div className="proto-between proto-subheading"><h3>My examples</h3><button className="proto-text-button" onClick={() => openModal("example")}>+ Add</button></div>{examples.filter(e => e.topics.includes(topic) && !e.hidden).map(e => exampleCard(e))}<details className="proto-panel"><summary>Link an existing example</summary>{examples.filter(e => !e.hidden && !e.topics.includes(topic)).map(e => <button className="proto-source-row" key={e.id} onClick={() => setExamples(items => items.map(item => item.id === e.id ? { ...item, topics: [...item.topics, topic] } : item))}><Icon name="plus" size={16}/>{e.title}</button>)}</details></section></div></section></div></>;
  }
  function exampleCard(example: Example) {
    return <article className={"proto-example-card " + (example.hidden ? "hidden-example" : "")} key={example.id}><div className="proto-between"><Tag>{example.hidden ? "Hidden from answers" : "Personal example"}</Tag><button className="proto-text-button" onClick={() => { setExamples(items => items.map(e => e.id === example.id ? { ...e, hidden: !e.hidden } : e)); if (!example.hidden && answerExample?.id === example.id) setAnswerExample(null); }}>{example.hidden ? "Show" : "Hide"}</button></div><h3>{example.title}</h3><p>{example.story}</p><div className="proto-example-meaning"><span>What this means to me</span><p>{example.meaning}</p></div><div className="proto-topic-tags">{example.topics.map(t => <button key={t} onClick={() => { setTopic(t); navigate("Learnings"); }}>{t}</button>)}</div><div className="proto-card-actions"><button className="proto-text-button" onClick={() => showSource(example.source, example.story)}>Open source <Icon name="play" size={14}/></button><button className="proto-text-button" onClick={() => openModal("example", example.id)}>Edit</button></div></article>;
  }
  function personaView() {
    return <><SectionTitle eyebrow="THINGS I BELIEVE IN" title="Persona"/><div className="proto-persona-map"><div className="proto-persona-root"><Icon name="Persona" size={30}/><span>My perspective</span><small>Confirmed sample beliefs</small></div><div className="proto-persona-branches">{["Learning", "Creating"].map(theme => <section key={theme}><h3>{theme}</h3>{beliefs.filter(b => b.theme === theme).map(b => <article key={b.title}><Tag>Confirmed</Tag><h4>{b.title}</h4><button className="proto-text-button" onClick={() => showSource(b.source, b.title)}>Source <Icon name="play" size={14}/></button><button className="proto-text-button" onClick={() => openModal("belief", b.title)}>Revise</button><details><summary>Earlier versions ({b.history.length})</summary>{b.history.map((h, i) => <p key={i}>{h}</p>)}</details></article>)}</section>)}</div></div><SectionTitle eyebrow="YOU CONFIRM THE WORDING" title="A possible belief, not a fact about you."/>{pending.filter(p => p.kind === "Belief").map(p => reviewCard(p))}</>;
  }
  function insightsView() {
    return <><SectionTitle eyebrow="PATTERNS WITHOUT THE NOISE" title="Insights"/><div className="proto-insights-grid"><section className="proto-panel"><Tag>Sample analytics</Tag><h3>A little more clarity over time</h3><svg viewBox="0 0 600 180" aria-label="Sample mood trend"><path d="M0 160H600M0 100H600M0 40H600" className="gridline"/><path d="M10 140 Q60 100 100 115 T200 70 T300 90 T400 40 T500 55 T590 20" fill="none" stroke="currentColor" strokeWidth="3"/></svg><p>These sample trends illustrate the Insights view. They do not measure your mood.</p></section><section className="proto-panel"><h3>Where thoughts have been gathering</h3>{[["Creating", 78], ["Learning", 56], ["Work", 37], ["Personal reflection", 62]].map(([label, count]) => <div className="proto-chart-row" key={label}><span>{label}</span><div><i style={{ width: count + "%" }}/></div></div>)}</section><section className="proto-panel"><h3>A moment worth keeping</h3><blockquote>Sample moment: a thought finally found a shape.</blockquote><button className="proto-audio-chip" onClick={() => showSource()}><Icon name="play"/>Return to the recording</button></section><section className="proto-panel"><h3>Recall and search</h3><p>Search trigger words remain separate from audio recall cues.</p><div className="proto-topic-tags"><span>Ironman</span><span>creative consistency</span></div><Button secondary onClick={() => navigate("Ask")}>Search thoughts <Icon name="search" size={16}/></Button></section></div></>;
  }
  const content = view === "Home" ? null : view === "Journals" ? journalView() : view === "Direction" ? directionView() : view === "Graph" ? graphView() : view === "Persona" ? personaView() : view === "Learnings" ? learningsView() : view === "Examples" ? <><SectionTitle eyebrow="EXPERIENCES THAT STAY WITH ME" title="Examples"><Button onClick={() => openModal("example")}><Icon name="plus" size={16}/>Save an example</Button></SectionTitle><div className="proto-search"><Icon name="search"/><input aria-label="Search personal examples" placeholder="Find an experience, meaning, or topic" value={exampleSearch} onChange={e => setExampleSearch(e.target.value)}/></div><div className="proto-examples-grid">{examples.filter(e => (e.title + e.story + e.meaning).toLowerCase().includes(exampleSearch.toLowerCase())).map(e => exampleCard(e))}</div></> : view === "Ask" ? <><SectionTitle eyebrow="ANSWERS WITH YOUR CONTEXT" title="Ask"/><div className="proto-ask-layout"><section className="proto-panel"><Tag>Sample answer preview</Tag><h3>What are you thinking through?</h3><form onSubmit={ask}><textarea aria-label="Ask your knowledge base" value={query} onChange={e => setQuery(e.target.value)} placeholder="How can I turn my video ideas into finished work?"/><Button type="submit">Ask my knowledge base <Icon name="arrow" size={16}/></Button></form><div className="proto-quick-prompts">{["How can I finish a creative idea?", "How do I learn by doing?", "What did I learn about gardening?"].map(q => <button key={q} onClick={() => setQuery(q)}>{q}</button>)}</div>{answer && <div className="proto-answer"><p className="proto-eyebrow">ILLUSTRATIVE RESPONSE · NO AI SERVICE CALLED</p><p>{answer}</p>{answerExample && <><h4>A confirmed example to return to</h4>{exampleCard(answerExample)}</>}<button className="proto-text-button" onClick={() => { void navigator.clipboard?.writeText(answer + (answerExample ? "\n\nExample: " + answerExample.story + "\nSource: " + answerExample.source : "")); signal("Sample context copied."); }}>Copy portable context</button></div>}</section><aside className="proto-panel"><h3>Why these sources?</h3><p>Only confirmed learnings and eligible examples can support a personalized answer.</p><Tag>Confirmed sample learning</Tag><p>Make a small version first; improve what exists.</p><Tag>Direction</Tag><p>{goal.title}</p><p className="proto-footnote">Try an unrelated question or hide an example to see the no-example state.</p></aside></div></> : insightsView();
  function homeView() {
    return <><div className="minimal-home-title"><h1>{pageTitle || "Home"}</h1><button className="minimal-control" onClick={() => setCustomizeOpen(true)}>Customize</button></div>
      {sections.filter(s => s.visible).map(section => <section className="minimal-block" key={section.id} aria-label={section.name}>
        <div className="minimal-block-heading"><h2>{section.name}</h2>{["now", "work"].includes(section.id) && <button className="proto-text-button" onClick={() => openModal("work")}>+ Add</button>}{section.id === "inbox" && <span>{pending.length}</span>}</div>
        {section.id === "now" && <>{work.filter(w => w.lane === "Now").map(w => { const next = w.tasks.find(t => !t.done); return <div className="minimal-work-row" key={w.id}><button className="minimal-work-name" onClick={() => openModal("work", w.id)}>{w.title}</button>{next ? <label><input type="checkbox" checked={next.done} onChange={() => taskToggle(w.id, next.id)}/><span>{next.title}</span></label> : <button className="proto-text-button" onClick={() => { openModal("work"); setDraft(d => ({ ...d, kind: "Task", parent: w.id })); }}>+ Add a next action</button>}<details><summary>Project details</summary>{projectCard(w)}</details></div>; })}{!work.some(w => w.lane === "Now") && <p className="minimal-empty">Choose a project for Now in Projects & ideas.</p>}</>}
        {section.id === "inbox" && <>{pending.map(p => <details className="minimal-inbox-row" key={p.id}><summary><span>{p.title}</span><small>{p.kind}</small></summary>{reviewCard(p)}</details>)}{!pending.length && <p className="minimal-empty">Nothing waiting for review.</p>}</>}
        {section.id === "work" && <>{work.map(w => <details className="minimal-inbox-row" key={w.id}><summary><span>{w.title}</span><small>{w.lane} · {w.kind}</small></summary>{projectCard(w)}</details>)}</>}
        {section.id === "journals" && <>{thread.map(j => <button className="minimal-page-link" key={j.id} onClick={() => navigate("Journals")}><Icon name="Journals" size={16}/>{j.name}<small>{j.followup ? "Follow-up" : "Journal"}</small></button>)}<button className="proto-text-button" onClick={() => navigate("Journals")}>Open journals →</button></>}
        {section.id === "learnings" && topics.map(t => <button className="minimal-page-link" key={t} onClick={() => { setTopic(t); navigate("Learnings"); }}><Icon name="Learnings" size={16}/>{t}</button>)}
        {section.id === "direction" && <button className="minimal-page-link" onClick={() => navigate("Direction")}><Icon name="Direction" size={16}/>{goal.title}</button>}
        {section.id === "graph" && <button className="minimal-page-link" onClick={() => navigate("Graph")}><Icon name="Graph" size={16}/>Explore connected journals and notes →</button>}
      </section>)}
      {!sections.some(s => s.visible) && <div className="minimal-empty"><p>Your page is empty.</p><button className="proto-text-button" onClick={() => setCustomizeOpen(true)}>+ Add a section</button></div>}
    </>;
  }
  return <div className={"proto-root proto-minimal " + (theme === "dark" ? "minimal-dark " : "") + (compact ? "minimal-compact " : "") + (wide ? "minimal-wide" : "")}>
    <div className={"minimal-shell " + (!sidebarOpen ? "sidebar-hidden" : "")}>
      {sidebarOpen && <aside className="minimal-sidebar"><button className="minimal-workspace-name" onClick={() => navigate("Home")}>Project Action</button>{nav}<div className="minimal-sidebar-bottom"><button onClick={() => setNotionOpen(true)}>Sources & Notion</button><button onClick={() => setInspectorOpen(!inspectorOpen)}>Preview state</button><span>Design preview · sample data<br/>Changes reset on reload</span></div></aside>}
      <div className="minimal-main"><header className="minimal-topbar"><div><button aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"} className="minimal-control" onClick={() => setSidebarOpen(!sidebarOpen)}>☰</button><span>{view === "Home" ? pageTitle || "Home" : view}</span></div><button className="minimal-control" onClick={() => { navigate("Journals"); setJournalTab("new"); }}>+ New journal</button></header><main className={view === "Graph" ? "minimal-graph-page" : ""}>{view === "Home" ? homeView() : content}</main></div>
    </div>
    {customizeOpen && <div className="proto-overlay" onClick={() => setCustomizeOpen(false)}><section className="minimal-customize" role="dialog" aria-modal="true" aria-label="Customize dashboard" onClick={e => e.stopPropagation()}><div className="proto-between"><h2>Customize Home</h2><button className="minimal-control" aria-label="Close customization" onClick={() => setCustomizeOpen(false)}>×</button></div><p>Choose what you want to see.</p><label>Page title<input value={pageTitle} onChange={e => setPageTitle(e.target.value)}/></label><h3>Sections</h3><div className="minimal-section-options">{sections.map((s, index) => <div key={s.id}><label><input type="checkbox" checked={s.visible} onChange={() => setSections(items => items.map(item => item.id === s.id ? { ...item, visible: !item.visible } : item))}/>{s.name}</label><button aria-label={"Move " + s.name + " up"} disabled={index === 0} onClick={() => moveSection(index, -1)}>↑</button><button aria-label={"Move " + s.name + " down"} disabled={index === sections.length - 1} onClick={() => moveSection(index, 1)}>↓</button></div>)}</div><h3>Appearance</h3><div className="minimal-settings-grid"><label>Theme<select value={theme} onChange={e => setTheme(e.target.value)}><option value="light">Light</option><option value="dark">Dark</option></select></label><label>Page width<select value={wide ? "wide" : "focused"} onChange={e => setWide(e.target.value === "wide")}><option value="focused">Focused</option><option value="wide">Full width</option></select></label></div><label className="minimal-checkbox"><input type="checkbox" checked={compact} onChange={e => setCompact(e.target.checked)}/>Compact rows</label><label className="minimal-checkbox"><input type="checkbox" checked={sidebarOpen} onChange={e => setSidebarOpen(e.target.checked)}/>Show sidebar</label><div className="proto-card-actions"><Button onClick={() => setCustomizeOpen(false)}>Done</Button><button className="proto-text-button" onClick={() => { setSections(defaultSections); setTheme("light"); setCompact(false); setWide(false); setPageTitle("Home"); setSidebarOpen(true); }}>Reset layout</button></div><small>Layout changes last for this preview session.</small></section></div>}
    <input type="file" accept="audio/*" ref={audioInput} hidden onChange={e => { const file = e.target.files?.[0]; if (file) { addRecording(file.name, file, followupMode); navigate("Journals"); } e.target.value = ""; }}/>
    <input type="file" accept="audio/*" multiple ref={batchInput} hidden onChange={e => { const files = Array.from(e.target.files ?? []); setBatch(items => [...items, ...files.filter(f => !items.some(i => i.name === f.name)).map(f => ({ name: f.name, state: "Processing" }))]); files.forEach(f => { const url = URL.createObjectURL(f); objectUrls.current.push(url); }); setTimeout(() => setBatch(items => items.map(i => i.state === "Processing" ? { ...i, state: "Indexed" } : i)), 1200); signal("Sample batch indexing started. Selected audio stays local to this preview."); e.target.value = ""; }}/>
    <input type="file" accept=".md,.txt" ref={markdownInput} hidden onChange={async e => { const file = e.target.files?.[0]; if (file) { const text = await file.text(); setSource({ title: file.name, quote: text, sample: false }); signal("Markdown opened locally. No database import was performed."); } }}/>
    {notice && <div className="proto-toast" role="status"><Icon name="check" size={18}/>{notice}</div>}
    {inspectorOpen && <aside className="proto-state-inspector"><div className="proto-between"><b>Prototype state · temporary</b><button onClick={() => setInspectorOpen(false)}>×</button></div><pre>{JSON.stringify({ layout: { sections, sidebarOpen, pageTitle, theme, compact, wide }, view, work: work.map(w => ({ title: w.title, kind: w.kind, lane: w.lane, tasks: w.tasks })), reflection: { finished, recordings: thread.map(({ url: _url, ...j }) => j) }, baselineReady, batch, direction: { goal, history: goalHistory }, beliefs, topics, learnings, notion: { selected: notionSelected, status: notionSync }, answer: { question: query, text: answer, example: answerExample?.title }, proposals: proposals.map(p => ({ kind: p.kind, status: p.status })), examples: examples.map(e => ({ title: e.title, hidden: e.hidden, topics: e.topics })), graph: { links, nodePositions, camera: graphCamera, filter: graphFilter, selectedNode }, liveReadOnly: { loadState, journals: journals.length, entries: entries.length, actions: actions.length } }, null, 2)}</pre></aside>}
    {source && <div className="proto-overlay" onClick={() => setSource(null)}><section className="proto-source-drawer" role="dialog" aria-modal="true" aria-label="Source evidence" onClick={e => e.stopPropagation()}><div className="proto-between"><p className="proto-eyebrow">RETURN TO THE SOURCE</p><button className="proto-icon-button" aria-label="Close source" onClick={() => setSource(null)}><Icon name="close"/></button></div><h2>{source.title}</h2><Tag tone={source.sample ? "amber" : ""}>{source.sample ? "Sample text for this layout" : "Original local source"}</Tag><Waveform/>{source.url ? <><SourcePlayback url={source.url} time={source.time}/><p className="proto-footnote">{source.url.startsWith("blob:") ? "Your temporary local audio. No transcription service has been called." : "Source audio from the existing local API."}</p></> : <div className="proto-empty">No audio attached. Upload or record in Journals to try playback.</div>}<p className="proto-eyebrow">{source.time ? source.time + " · " : ""}ORIGINAL WORDING</p><blockquote>{source.quote}</blockquote><Button secondary onClick={() => { openModal("example"); setClippedSource(source.title + (source.time ? " · " + source.time : "")); setDraft(d => ({ ...d, title: "An example from this source", text: source.quote, meaning: "" })); }}>Save passage as example</Button><Button secondary onClick={() => { setSource(null); navigate("Journals"); setFollowupMode(true); }}>Record what this brings back</Button></section></div>}
    {modal && <div className="proto-overlay" onClick={() => setModal(null)}><section className="proto-modal" role="dialog" aria-modal="true" aria-label={"Edit " + modal} onClick={e => e.stopPropagation()}><div className="proto-between"><h2>{modal === "goal" ? "My Direction" : modal === "belief" ? "Revise this belief" : (draft.editing ? "Edit " : "Add ") + modal}</h2><button className="proto-icon-button" aria-label="Close editor" onClick={() => setModal(null)}><Icon name="close"/></button></div><p>Saved in this preview session. Your confirmed application data is not changed.</p><form onSubmit={submitModal}>
      {modal === "work" && <><label>Type<select value={draft.kind} onChange={e => setDraft(d => ({ ...d, kind: e.target.value }))}><option>Idea</option><option>Project</option>{!draft.editing && <option>Task</option>}</select></label>{draft.kind === "Task" && <label>Under<select value={draft.parent} onChange={e => setDraft(d => ({ ...d, parent: e.target.value }))}>{work.map(w => <option value={w.id} key={w.id}>{w.title}</option>)}</select></label>}</>}
      <label>{modal === "learning" ? "My takeaway" : modal === "belief" ? "What I believe now" : "Title"}<input required value={draft.title} onChange={e => setDraft(d => ({ ...d, title: e.target.value }))}/></label>
      {(modal === "example" || (modal === "work" && draft.kind !== "Task")) && <label>{modal === "example" ? "What happened, in my own words" : "Desired outcome / why I want to explore this"}<textarea required={modal === "example"} value={draft.text} onChange={e => setDraft(d => ({ ...d, text: e.target.value }))}/></label>}
      {modal === "example" && <label>Why it matters to me<textarea value={draft.meaning} onChange={e => setDraft(d => ({ ...d, meaning: e.target.value }))}/></label>}
      {modal === "goal" && <>{(["current", "desired", "done"] as const).map(key => <label key={key}>{key === "current" ? "Current state" : key === "desired" ? "Desired outcome" : "How I will know it is done"}<textarea value={draft[key]} onChange={e => setDraft(d => ({ ...d, [key]: e.target.value }))}/></label>)}</>}
      <div className="proto-card-actions"><Button type="submit">Save {modal}</Button><Button secondary onClick={() => setModal(null)}>Cancel</Button></div></form></section></div>}
    {notionOpen && <div className="proto-overlay" onClick={() => setNotionOpen(false)}><section className="proto-modal" role="dialog" aria-modal="true" aria-label="Notion sources" onClick={e => e.stopPropagation()}><div className="proto-between"><h2>Choose what enters your knowledge base.</h2><button className="proto-icon-button" aria-label="Close Notion sources" onClick={() => setNotionOpen(false)}><Icon name="close"/></button></div><Tag tone="amber">Simulated Notion connection</Tag><p>At launch, selected pages flow one way from Notion into your dashboard. This preview demonstrates the setup and status.</p>{["Creative notes", "Learning notebook", "Personal reflections"].map(name => <label className="proto-notion-option" key={name}><input type="checkbox" checked={notionSelected.includes(name)} onChange={() => setNotionSelected(items => items.includes(name) ? items.filter(i => i !== name) : [...items, name])}/><Icon name="Learnings"/><span>{name}</span></label>)}<div className="proto-notion-excluded"><Tag>Excluded</Tag>App-published ideas · prevents an import loop</div><p className="proto-sync-status">{notionSync}</p><div className="proto-card-actions"><Button onClick={() => { setNotionSync("Syncing selected sample pages…"); setTimeout(() => setNotionSync("Sample sync complete · " + new Date().toLocaleTimeString() + " · " + notionSelected.length + " sources"), 1000); }}>Preview Sync now</Button><Button secondary onClick={() => markdownInput.current?.click()}>Open a Markdown export</Button></div><p className="proto-footnote">No Notion account is connected or modified by this preview.</p></section></div>}
  </div>;
}

function SourcePlayback({ url, time }: { url: string; time?: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [moment, setMoment] = useState(time ? time.split(":").reduce((seconds, part) => seconds * 60 + Number(part), 0) : 0);
  function play(offset: number) {
    if (!audio.current) return;
    audio.current.currentTime = Math.min(offset, Math.max(0, (audio.current.duration || 0) - .1));
    void audio.current.play().catch(() => {});
  }
  return <div className="proto-source-playback"><audio ref={audio} controls src={url}/><label>Try a playback moment (seconds)<input type="number" aria-label="Playback moment seconds" min="0" value={moment} onChange={e => setMoment(Math.max(0, Number(e.target.value)))}/></label><div className="proto-card-actions"><Button onClick={() => play(Math.max(0, moment - 5))}><Icon name="play" size={14}/>Moment with context</Button><Button secondary onClick={() => play(0)}>Full journal</Button></div></div>;
}
