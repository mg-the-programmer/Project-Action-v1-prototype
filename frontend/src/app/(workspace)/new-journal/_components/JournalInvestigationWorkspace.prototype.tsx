"use client";

// Three read-only views of an actual saved journal. Replies and decisions stay in page memory.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { PrototypeSwitcher } from "@/shared/components/PrototypeSwitcher";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";
import { evidenceExists, passageStart, type Item, type Source, type Workspace } from "@/shared/types/organizer";
import { ThoughtMapPrototype } from "./ThoughtMap.prototype";
import { JournalTrailPrototype } from "./JournalTrail.prototype";
import { VoiceAnswer } from "./VoiceAnswer.prototype";
import { JournalOriginal } from "./JournalOriginal.prototype";
import { JournalConnections } from "./JournalConnections.prototype";
import { formatTime, SketchIcon, StageProgress, Transcript, type Thought, type InvestigationStage, type InvestigationVariant, type JournalInvestigationModel, type InvestigationMemory } from "./investigation-prototype.shared";
import "./journal-investigation.prototype.css";

const variants = [{ key: "A", name: "A little conversation" }, { key: "B", name: "Thought garden" }, { key: "C", name: "Between the lines" }];
const categoryNames: Record<string, string> = { idea: "Idea", learning: "Learning", belief: "Persona", question: "Question", example: "Personal example", project: "Project", task: "Task", goal: "Goal", context: "Context" };
const categoryColors: Record<string, string> = { idea: "purple", learning: "green", belief: "peach", question: "peach", example: "green" };
const questions: Record<string, string> = { idea: "What would you like to make clearer about this idea?", learning: "Where could this learning help you?", belief: "How does this fit what matters to you today?", question: "What would help you answer this?", example: "What would you like to remember from this experience?" };
function toThought(item: Item, source: Source): Thought {
  const validQuote = (!item.sourceVersion || item.sourceVersion === (source.sourceVersion || 1)) && evidenceExists(source.text, item.quote);
  return { id: item.id, title: item.title, short: item.description, quote: validQuote ? item.quote : "", kind: categoryNames[item.kind] || item.kind, color: categoryColors[item.kind] || "purple", question: questions[item.kind] || "What feels important about this thought?", options: ["Understand it better", "Find a way to apply it", "Keep it in my own words"], topic: item.topic || (categoryNames[item.kind] === "Learning" ? "Learning & understanding" : `${categoryNames[item.kind] || "Other"} thoughts`), start: validQuote ? passageStart(source, item.quote) : undefined, status: item.status };
}
type Draft = { reply: string; task: string; category: string; memorySeen: boolean; memoryRelevant: boolean | null; relevanceReason: string; feedbackOpen: boolean; outcome: "step" | "idea" | "saved" | null; voiceUrl: string; hasVoice: boolean };
function emptyDraft(thought: Thought): Draft { return { reply: "", task: "", category: thought.kind, memorySeen: false, memoryRelevant: null, relevanceReason: "", feedbackOpen: false, outcome: null, voiceUrl: "", hasVoice: false }; }

export function JournalInvestigationWorkspace() {
  const { state } = useWorkspaceContext();
  const params = useSearchParams();
  if (!state) return <p role="status">Opening your journal…</p>;
  const requested = params.get("journal");
  const source = requested ? state.sources.find((entry) => entry.id === requested) : state.sources.find((entry) => entry.title.toLowerCase() === "workshop for kids");
  if (!source) return <div className="ji-prototype"><h1>Choose your journal</h1><p>The requested journal wasn't found in this workspace.</p>{state.sources.filter((entry) => entry.type === "journal").map((entry) => <p key={entry.id}><a href={`?prototype=investigation&variant=A&journal=${entry.id}`}>{entry.title}</a></p>)}</div>;
  return <Investigation key={source.id} source={source} workspace={state}/>;
}

function Investigation({ source, workspace }: { source: Source; workspace: Workspace }) {
  const params = useSearchParams();
  const variant: InvestigationVariant = params.get("variant") === "B" ? "B" : params.get("variant") === "C" ? "C" : "A";
  const savedThoughts = useMemo(() => workspace.items.filter((item) => item.sourceId === source.id && !item.hidden && item.status !== "dismissed").map((item) => toThought(item, source)), [workspace.items, source]);
  const [passages, setPassages] = useState<Thought[]>([]);
  const thoughts = [...savedThoughts, ...passages];
  const [selected, setSelected] = useState(savedThoughts[0]?.id || "");
  const [stage, setStage] = useState<InvestigationStage>("choose");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [originalQuery, setOriginalQuery] = useState<string | null>(null);
  const [stateOpen, setStateOpen] = useState(false);
  const [view, setView] = useState<"thoughts" | "connections">("thoughts");
  const urls = useRef<string[]>([]);
  const hasStarted = useRef(false);
  const thought = thoughts.find((entry) => entry.id === selected) || thoughts[0] || { id: "", title: "Your journal", short: "", quote: "", kind: "Unsorted", color: "green", topic: "Original passages", question: "What feels important in these words?", options: ["Understand it better", "Find a way to apply it", "Keep it in my own words"], status: "suggested" };
  const draft = drafts[thought.id] || emptyDraft(thought);
  function update(change: Partial<Draft>) { setDrafts((previous) => ({ ...previous, [thought.id]: { ...(previous[thought.id] || emptyDraft(thought)), ...change } })); }
  useEffect(() => () => { urls.current.forEach((url) => URL.revokeObjectURL(url)); }, []);
  useEffect(() => {
    if (stage === "choose" && !hasStarted.current) return;
    hasStarted.current = true;
    const target = document.querySelector<HTMLElement>(stage === "choose" ? ".ji-prototype .ji-browser-heading, .ji-prototype .ji-map-caption h1, .ji-prototype .ji-trail-invitation h2" : ".ji-prototype .ji-question h2");
    target?.setAttribute("tabindex", "-1"); target?.focus({ preventScroll: true });
    (stage === "choose" ? document.querySelector<HTMLElement>(".ji-prototype") : target?.closest<HTMLElement>(".ji-question"))?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [stage, selected]);
  const groups = [...new Set(thoughts.map((entry) => entry.topic))].map((title) => ({ id: title, title, thoughts: thoughts.filter((entry) => entry.topic === title) }));
  const completedIds = Object.entries(drafts).filter(([, entry]) => entry.outcome === "step" || entry.outcome === "idea").map(([id]) => id);
  const link = workspace.links.find((entry) => entry.status !== "irrelevant" && (entry.from === thought.id || entry.to === thought.id));
  let memory: InvestigationMemory | undefined;
  if (link) {
    const fromHere = link.from === thought.id;
    const otherId = fromHere ? link.to : link.from;
    const otherItem = workspace.items.find((entry) => entry.id === otherId);
    const otherSource = workspace.sources.find((entry) => entry.id === (otherItem?.sourceId || otherId));
    const quote = fromHere ? link.toQuote : link.fromQuote;
    if (otherSource && quote && evidenceExists(otherSource.text, quote)) memory = { title: otherItem?.title || otherSource.title, quote, reason: link.reason, source: otherSource, start: passageStart(otherSource, quote) };
  }
  function openOriginal(query = "") { setOriginalQuery(query.slice(0, 65)); }
  function selectThought(id: string) { setSelected(id); setStage("reflect"); }
  function explorePassage(quote: string) {
    const existing = thoughts.find((entry) => entry.quote === quote);
    const passage: Thought = { id: `passage-${passages.length + 1}`, title: `Passage ${passages.length + 1} from your journal`, short: "Selected directly from your original words", quote, kind: "Unsorted", color: "green", topic: "Original passages", question: "What feels important in these words?", options: ["Understand it better", "Find a way to apply it", "Keep it in my own words"], status: "suggested", start: passageStart(source, quote) };
    if (!existing) setPassages((entries) => [...entries, passage]);
    setSelected(existing?.id || passage.id); setOriginalQuery(null); setStage("reflect");
  }
  const model: JournalInvestigationModel = {
    source, thoughts, groups, completedIds, memory, openOriginal, thought, selected: thought.id, stage, ...draft,
    transcriptOpen: originalQuery !== null,
    voiceAnswer: <VoiceAnswer key={thought.id} url={draft.voiceUrl} setUrl={(voiceUrl) => { if (voiceUrl) urls.current.push(voiceUrl); update({ voiceUrl }); }} setHasVoice={(hasVoice) => update({ hasVoice })}/>,
    selectThought, setReply: (reply) => update({ reply }), setTask: (task) => update({ task }), setCategory: (category) => update({ category }),
    setFeedbackOpen: (feedbackOpen) => update({ feedbackOpen }), setRelevanceReason: (relevanceReason) => update({ relevanceReason }),
    setTranscriptOpen: (open) => setOriginalQuery(open ? "" : null), restart: () => setStage("choose"),
    next() { if (stage === "reflect" && memory) { update({ memorySeen: true }); setStage("memory"); } else setStage("organize"); },
    back: () => setStage(stage === "reflect" ? "choose" : "reflect"),
    saveForLater() { update({ outcome: "saved" }); setStage("done"); },
    keepIdea() { update({ outcome: "idea" }); setStage("done"); },
    acceptStep() { if (draft.task.trim()) { update({ outcome: "step" }); setStage("done"); } },
    openMemory() { if (memory) { update({ memorySeen: true }); setStage("memory"); } }, closeMemory: () => setStage("organize"),
    markRelevant() { update({ memoryRelevant: true }); setStage("organize"); }, dismissMemory() { update({ memoryRelevant: false, feedbackOpen: false }); setStage("organize"); },
  };
  const panel = stage === "choose" ? null : <InvestigationPanel model={model} hasVoice={draft.hasVoice}/>;
  const duration = Math.max(0, ...source.segments.map((segment) => segment.end ?? segment.start));
  const wordCount = source.text.match(/\S+/gu)?.length || 0;
  return <div className={`ji-prototype ji-variant-${variant}`}>
    <div className="ji-topline"><a href="/new-journal">← New journal</a><span className="ji-preview-label">DESIGN PLAYGROUND</span><button className="ji-link" type="button" aria-expanded={stateOpen} onClick={() => setStateOpen(!stateOpen)}>Preview details</button></div>
    <header className="ji-page-header"><div><span className="ji-eyebrow">A MOMENT FOR YOUR MIND</span><p>Make a little sense of it.</p></div><span className="ji-sample-tag">✳ Your journal · preview choices</span></header>
    <div className="ji-upload-strip"><div className="ji-upload-icon"><SketchIcon name="check" size={17}/></div><div><strong>{source.title}</strong><span>{duration ? `${formatTime(duration)} recording · ` : ""}{wordCount.toLocaleString()} words · {savedThoughts.length} collected thoughts · original kept whole</span></div><button type="button" className="ji-link" onClick={() => openOriginal()}>Read & listen <SketchIcon name="book" size={16}/></button></div>
    <div className="ji-journal-context"><span>{groups.length} themes to explore</span><span>{completedIds.length} / {thoughts.length} explored in this preview</span></div>
    <nav className="ji-mode-switch" aria-label="Journal exploration"><button type="button" aria-pressed={view === "thoughts"} onClick={() => setView("thoughts")}>Explore thoughts</button><button type="button" aria-pressed={view === "connections"} onClick={() => setView("connections")}>Connect thoughts ↗</button></nav>
    <div style={{ display: view === "connections" ? undefined : "none" }}><JournalConnections source={source} workspace={workspace} openOriginal={openOriginal}/></div>
    {view === "thoughts" && <>{stage !== "done" && stage !== "choose" && <StageProgress model={model}/>}
    {stage === "done" ? <div className="ji-conversation"><div className="ji-conversation-active">{panel}</div></div> : variant === "B" ? <ThoughtMapPrototype model={model} panel={panel}/> : variant === "C" ? <JournalTrailPrototype model={model} panel={panel}/> : <ConversationPrototype model={model} panel={panel}/>}
    {stage !== "done" && <div className="ji-reassurance"><SketchIcon name="leaf" size={17}/><span>The complete journal stays. You can explore as much or as little as you like.</span><button type="button" className="ji-link" onClick={model.saveForLater}>Leave it here for now</button></div>}</>}
    {stateOpen && <details className="ji-preview-state" open><summary>Read-only journal · in-memory decisions</summary><p>Original and collected thoughts come from Action. Follow-up prompts are a UI preview, not live AI. Nothing you choose here changes the saved journal, tasks or Persona. Reload clears your replies.</p><pre>{JSON.stringify({ sourceId: source.id, variant, stage, selected: thought.id, thoughts: thoughts.length, themes: groups.length, completedIds, ...draft, voiceUrl: draft.voiceUrl ? "Local voice recording" : "" }, null, 2)}</pre></details>}
    <PrototypeSwitcher variants={variants} current={variant}/>
    {originalQuery !== null && <JournalOriginal source={source} initialQuery={originalQuery} close={() => setOriginalQuery(null)} explore={explorePassage}/>}
  </div>;
}

function ConversationPrototype({ model, panel }: { model: JournalInvestigationModel; panel: ReactNode }) {
  const [group, setGroup] = useState("");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("");
  const [visible, setVisible] = useState(4);
  const matching = model.thoughts.filter((thought) => (!group || thought.topic === group) && (!kind || thought.kind === kind) && `${thought.title} ${thought.short} ${thought.quote}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  if (model.stage !== "choose") return <div className="ji-conversation"><div className="ji-conversation-active"><div className={`ji-current-thread ji-tint-${model.thought.color}`}><span className="ji-eyebrow">{model.thought.topic}</span><span>{model.thought.title}</span><button className="ji-link" type="button" onClick={model.restart}>← All themes</button></div>{panel}</div></div>;
  return <section className="ji-thread-browser">
    <div className="ji-browser-heading"><span className="ji-handwritten">a little room for everything</span><h1>A lot on your mind.<br/>One thread at a time.</h1><p>Start with a theme. The details will be here when you need them.</p></div>
    <div className="ji-theme-choices" aria-label="Journal themes"><button type="button" aria-pressed={!group} onClick={() => { setGroup(""); setVisible(4); }}>All themes <span>{model.thoughts.length}</span></button>{model.groups.map((entry) => <button type="button" key={entry.id} aria-pressed={group === entry.id} onClick={() => { setGroup(entry.id); setVisible(4); }}><span>{entry.title}</span><span>{entry.thoughts.length}</span></button>)}</div>
    <div className="ji-detail-toolbar"><label><span className="ji-sr-only">Search collected thoughts</span><input type="search" placeholder="Find a thought, a phrase, a detail…" value={query} onChange={(event) => { setQuery(event.target.value); setVisible(4); }}/></label><label><span className="ji-sr-only">Filter thoughts by category</span><select value={kind} onChange={(event) => { setKind(event.target.value); setVisible(4); }}><option value="">All categories</option>{[...new Set(model.thoughts.map((thought) => thought.kind))].map((entry) => <option key={entry} value={entry}>{entry} · {model.thoughts.filter((thought) => thought.kind === entry).length}</option>)}</select></label></div>
    <div className="ji-detail-caption"><span>{matching.length} {matching.length === 1 ? "thought" : "thoughts"}{group ? ` in ${group}` : " from your journal"}</span><span>Open just one to begin ↙</span></div>
    <div className="ji-detail-list">{matching.slice(0, visible).map((thought) => <button type="button" className={`ji-detail-row ji-tint-${thought.color}`} key={thought.id} onClick={() => model.selectThought(thought.id)}><span className="ji-detail-symbol"><SketchIcon name={thought.kind === "Idea" ? "spark" : thought.kind === "Learning" ? "leaf" : "thought"} size={23}/></span><span><small>{thought.kind} · {thought.status === "confirmed" ? "Kept in Action" : "Suggested"}</small><strong>{thought.title}</strong><span>{thought.short}</span></span><span className="ji-detail-end">{model.completedIds.includes(thought.id) ? <SketchIcon name="check" size={18}/> : <SketchIcon name="arrow" size={18}/>}</span></button>)}</div>
    {!matching.length && <p className="ji-muted">No collected thoughts match. Search the complete original for anything else you remember.</p>}
    {matching.length > visible && <button className="ji-button ji-more-thoughts" type="button" onClick={() => setVisible(visible + 4)}>Show {Math.min(4, matching.length - visible)} more thoughts <span>+{matching.length - visible}</span></button>}
    <div className="ji-uncollected"><SketchIcon name="book" size={20}/><div><strong>There’s more in your original words.</strong><p>These are collected thoughts, not everything you said. Explore any passage from the full journal.</p></div><button className="ji-link" type="button" onClick={() => model.openOriginal()}>Open complete journal ↗</button></div>
  </section>;
}

function InvestigationPanel({ model, hasVoice }: { model: JournalInvestigationModel; hasVoice: boolean }) {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => setExpanded(false), [model.selected]);
  if (model.stage === "reflect") return <section className="ji-question" aria-labelledby="ji-reflect-heading"><span className="ji-handwritten ji-question-note">one thought, from your own journal</span>
    {model.thought.quote ? <><blockquote className={expanded ? "" : "ji-excerpt-collapsed"}>“{model.thought.quote}”</blockquote>{model.thought.quote.length > 350 && <button className="ji-link" type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? "Less of this passage" : "Read full passage"}</button>}<div className="ji-source-actions"><button className="ji-link" type="button" onClick={() => model.openOriginal(model.thought.quote)}>See in original ↗</button>{model.thought.start !== undefined && model.source.audioFile && <audio controls preload="none" aria-label="Listen to this journal passage" src={`/api/sources/${model.source.id}/audio#t=${Math.max(0, model.thought.start - 3)}`}/>}</div></> : <p className="ji-small">This thought has no verified passage in the current transcript. The complete original remains available.</p>}
    <h2 id="ji-reflect-heading">{model.thought.question}</h2><div className="ji-answer-options">{model.thought.options.map((option, index) => <button type="button" key={option} aria-pressed={model.reply === option} onClick={() => model.setReply(option)}><span>{String.fromCharCode(65 + index)}</span>{option}{model.reply === option && <SketchIcon name="check" size={17}/>}</button>)}</div>
    <label className="ji-answer-label" htmlFor="ji-reflection-answer">Or put it in your own words</label><textarea className="ji-answer-input" id="ji-reflection-answer" rows={3} value={model.reply} onChange={(event) => model.setReply(event.target.value)} placeholder="What stands out to me is…"/>{model.voiceAnswer}<div className="ji-question-actions"><button className="ji-button ji-button-primary" type="button" onClick={model.next}>{model.memory ? "Explore a connection" : "Choose what comes next"}<SketchIcon name="arrow" size={18}/></button><button className="ji-link" type="button" onClick={model.back}>← All themes</button></div></section>;
  if (model.stage === "memory" && model.memory) return <section className="ji-question" aria-labelledby="ji-memory-heading"><span className="ji-handwritten ji-question-note">a connection already in your journal</span><h2 id="ji-memory-heading">Does this belong in the picture?</h2><p className="ji-muted">{model.memory.reason}</p><div className="ji-memory-paper"><span className="ji-eyebrow">CONNECTED IN ACTION</span><h3>{model.memory.title}</h3><blockquote>{model.memory.quote}</blockquote>{model.memory.source?.audioFile && model.memory.start !== undefined && <audio controls preload="none" aria-label="Connected original passage" src={`/api/sources/${model.memory.source.id}/audio#t=${Math.max(0, model.memory.start - 3)}`}/>}</div>{!model.feedbackOpen ? <><div className="ji-question-actions"><button className="ji-button ji-button-primary" type="button" onClick={model.markRelevant}>That helps <SketchIcon name="check" size={17}/></button><button className="ji-button" type="button" onClick={() => model.setFeedbackOpen(true)}>Different context</button></div><button className="ji-link ji-memory-skip" type="button" onClick={model.closeMemory}>Skip this connection</button></> : <><label className="ji-answer-label" htmlFor="ji-relevance-reason">What makes it different?</label><textarea id="ji-relevance-reason" className="ji-answer-input" rows={3} value={model.relevanceReason} onChange={(event) => model.setRelevanceReason(event.target.value)} placeholder="This context feels different because…"/><button className="ji-button ji-button-primary" type="button" onClick={model.dismissMemory}>Set this connection aside</button></>}</section>;
  if (model.stage === "organize") return <section className="ji-question" aria-labelledby="ji-organize-heading"><span className="ji-handwritten ji-question-note">from thought to possibility</span><h2 id="ji-organize-heading">What would you like to do with this?</h2><p className="ji-muted">Keep the thought, give it a next step, or leave it for another day.</p>{model.reply && <div className="ji-your-answer"><span className="ji-eyebrow">WHAT YOU NOTICED</span><p>{model.reply}</p></div>}{hasVoice && <p className="ji-small">Your recorded answer is attached to this preview reflection.</p>}<div className="ji-next-step"><label className="ji-eyebrow" htmlFor="ji-next-step">AN OPTIONAL NEXT STEP</label><textarea id="ji-next-step" rows={3} value={model.task} onChange={(event) => model.setTask(event.target.value)} placeholder="One small thing I'd like to do…"/><span className="ji-small">From: {model.source.title} · {model.thought.title}</span></div><div className="ji-category-picker"><span className="ji-answer-label">Keep this thought as</span><div className="ji-small-choices">{["Idea", "Project", "Learning", "Personal example", "Persona", "Question"].map((category) => <button type="button" key={category} aria-pressed={model.category === category} onClick={() => model.setCategory(category)}>{category}</button>)}</div></div><div className="ji-question-actions"><button className="ji-button ji-button-primary" type="button" disabled={!model.task.trim()} onClick={model.acceptStep}>Choose this next step <SketchIcon name="arrow" size={18}/></button><button className="ji-button" type="button" onClick={model.keepIdea}>Just keep the thought</button></div><button className="ji-link ji-memory-skip" type="button" onClick={model.back}>Think a little more</button></section>;
  return <section className="ji-question ji-complete" aria-labelledby="ji-done-heading"><span className="ji-complete-symbol"><SketchIcon name="leaf" size={36}/></span><h2 id="ji-done-heading">{model.outcome === "step" ? "One thought. A way forward." : model.outcome === "idea" ? "A thought worth keeping." : "It can rest here."}</h2><p className="ji-muted">{model.outcome === "saved" ? "Your original journal stays whole. Come back to any theme when you're ready." : `${model.thought.title} · ${model.category}`}</p>{model.outcome === "step" && <div className="ji-complete-step"><SketchIcon name="check" size={23}/><p>{model.task}</p></div>}<p className="ji-small">{model.completedIds.length} of {model.thoughts.length} thoughts explored in this preview. Your replies stay with each thought until reload.</p><p className="ji-small">Preview choices haven't changed your saved journal, tasks or Persona.</p><div className="ji-question-actions"><button className="ji-button ji-button-primary" type="button" onClick={model.restart}>Back to all themes <SketchIcon name="spark" size={18}/></button><a className="ji-link" href={`/journals?prototype=journal&id=${model.source.id}`}>Open journal library ↗</a></div><Transcript model={model}/></section>;
}
