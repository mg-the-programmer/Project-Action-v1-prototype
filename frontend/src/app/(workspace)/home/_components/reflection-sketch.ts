import type { TodoJournal } from "@/shared/types/organizer";

export type Edge = {
  id: string;
  from: TodoJournal;
  to: TodoJournal;
  label: string;
  reason: string;
};
export type MapNode = { sourceId: string; parentId: string; title: string; connectionId: string };
export type NoteMap = { nodes: MapNode[]; connections: Edge[] };
export type SketchPassage = TodoJournal & { anchor?: string };
export type Cue = {
  text: string;
  passage: TodoJournal;
  edge?: Edge;
  why?: string;
  earlier?: SketchPassage[];
};
export type Branch = { kind?: "past" | "now"; label: string; cues: Cue[] };

export type Interpretation = { root: Branch; branches: Branch[]; end?: Branch };

const motive = /\b(?:I (?:really )?(?:want|wish|hope|care about|love|started|value)|my (?:goal|dream|reason|motive)|it matters|so that I)\b|ஆசை|லட்சியம்/iu;
const obstacle = /\b(?:can['’]t|couldn['’]t|cannot|unable|struggl\w*|stuck|hard to|blocker|worried|afraid|holding me back|getting in the way|keep putting off|don['’]t know how)\b|முடியல|முடியவில்லை|கஷ்டம்/iu;
const tentative = /\b(?:I(?:['’]m| am| was)? (?:thinking|considering|might|could|may|leaning|should|need to)|maybe|perhaps|what if)\b|யோசிக்கிறேன்/iu;
const action = /\b(?:I(?:['’]ll| will| plan to| decided to| have decided to| intend to|['’]m going to)|my next step)\b|செய்யணும்|முடிவு செய்தேன்/iu;

function short(text: string) {
  const words = text.trim().replace(/\s+/g, " ").replace(/[.,;]$/, "");
  if (words.length <= 94) return words;
  return Array.from(words).slice(0, 90).join("").replace(/\s+\S*$/, "") + "…";
}

function spoken(passage: TodoJournal, edge?: Edge): Cue {
  // Keep the exact, unedited passage for playback and the evidence viewer.
  const text = passage.quote.replace(/\blike,\s*(?:uh|um),\s*/gi, "")
    .replace(/,\s*(?:uh|um),\s*/gi, " ").replace(/\s+/g, " ").trim();
  return { text: short(text || passage.quote), passage, edge };
}

function earlier(cue: Cue): Cue {
  // Some saved comparisons give a concise English rendering of a bilingual passage.
  // Use only the earlier clause. Never attribute the comparison itself to the speaker.
  const reason = cue.edge?.reason ?? "";
  const clause = reason.match(/^(?:(?:this |an )?earlier (?:reflection|entry)|you previously) (?:considered|explored|discussed) (.+?)(?:;|\. |$)/i)?.[1];
  if (!clause || /\b(?:but|today|now|this entry)\b/i.test(clause)) return cue;
  return { ...cue, text: short(clause[0].toUpperCase() + clause.slice(1).replace(/\byour\b/g, "my")) };
}

export function buildSketch(today: TodoJournal, map: NoteMap, anchor?: string) {
  // Store only a reference. A removed or withheld connection cannot reappear via a pin.
  const edge = anchor && map.connections.find(link => link.id === anchor.slice(1));
  const pinned = edge ? spoken(anchor?.startsWith("a") ? edge.from : edge.to, edge) : undefined;
  const sentences = Array.from(new Intl.Segmenter(undefined, { granularity: "sentence" }).segment(today.quote),
    part => part.segment).flatMap(sentence =>
    sentence.split(/(?:[,;]\s*(?:but |so )?|\s+(?:but|so)\s+)(?=I(?:['’](?:m|ll)| will| might| can| could| need| plan| want| should| decided))/i));
  const thoughts = sentences.map(quote => quote.trim()).filter(Boolean)
    .map(quote => spoken({ ...today, quote }));
  if (!thoughts.length) thoughts.push(spoken(today));

  // A path through several notes only establishes reachability. It is not a reason
  // for today's choice. Keep those paths in the complete notes view.
  const direct: Cue[] = [];
  for (const edge of map.connections) {
    if (edge.from.sourceId === today.sourceId) direct.push(spoken(edge.to, edge));
    else if (edge.to.sourceId === today.sourceId) direct.push(spoken(edge.from, edge));
  }

  const blocker = thoughts.find(c => obstacle.test(c.passage.quote));
  const choice = [...thoughts].reverse().find(c => c !== blocker && !c.passage.quote.endsWith("?")
    && (tentative.test(c.passage.quote) || action.test(c.passage.quote)));
  const intentions = [...thoughts, ...direct].filter(c => c !== choice && c !== blocker &&
    motive.test(c.passage.quote) && !c.passage.quote.endsWith("?"));
  const intention = intentions.find(c => /\b(?:because|so that|why I|my reason)\b/i.test(c.passage.quote)) ?? intentions[0];
  const question = thoughts.find(c => c.passage.quote.endsWith("?"));
  const start = pinned ?? intention ?? question ?? thoughts.find(c => c !== choice && c !== blocker) ?? blocker ?? thoughts[0];
  const root: Branch = {
    label: pinned ? "My starting point" : start === intention ? (start.edge ? "What I wanted then" : "What matters to me")
      : start === question ? "My question" : start === blocker ? "What’s in my way" : "On my mind",
    cues: [start],
  };
  const branches: Branch[] = [];
  const now = [blocker, question, ...thoughts].find(c => c && c !== start && c !== choice);
  if (now) branches.push({
    label: now === blocker ? "What’s in my way" : now === question ? "My question" : "What I noticed",
    cues: [now],
  });
  const seen = new Set([start.passage.sourceId]);
  const earlierNotes = direct.filter(c => {
    if (seen.has(c.passage.sourceId)) return false;
    seen.add(c.passage.sourceId);
    return true;
  }).slice(0, 2).map(earlier);
  if (earlierNotes.length) branches.push({
    label: earlierNotes.every(c => c.edge?.reason.includes("considered"))
      ? "What I considered before" : "Earlier thoughts",
    cues: earlierNotes,
  });

  let end: Branch | undefined;
  if (choice && choice !== start) {
    const focus = choice.text.match(/^(?:right now )?I(?:['’]m| am) thinking (?:to focus on (?:the )?|about |of )(.+)$/i)?.[1];
    end = {
      label: tentative.test(choice.passage.quote) ? "What I’m considering" : "What I said I’d do",
      cues: [focus ? { ...choice, text: focus[0].toUpperCase() + focus.slice(1) } : choice],
    };
  }
  return { root, branches, end, pinned: !!pinned };
}
