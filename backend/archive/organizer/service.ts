import { join, extname } from "node:path";
import { Store } from "./store";
import {
  id,
  now,
  evidenceExists,
  passageStart,
  findRelated,
  kinds,
  type Source,
  type Item,
  type Workspace,
} from "./model";
import { validateAnalysis, type Providers } from "./providers";
import { knowledgeFields, type KnowledgePatch } from "./knowledge";
import { directionFields } from "./direction";
import { eligibleItems, eligibleSources, assistanceFeedback, assistanceText, type Memory } from "./memory";
import { achievementRejected, endpointEvidence, endpointSource, evidenceSource } from "./evidence";
import { knownSourceDate, markdownIdentity, markdownTitle } from "./markdown";

import { diagnostic, failureMetadata, ProviderFailure } from "./diagnostics";

export class InputError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}
export class Organizer {
  memory?: Memory;
  private jobs = new Set<string>();
  private pending: (() => Promise<void>)[] = [];
  private active = 0;
  private uploads: Promise<unknown> = Promise.resolve();
  constructor(
    readonly store: Store,
    readonly providers: Providers,
  ) {
    store.update((s) => {
      for (const source of s.sources)
        if (["saved", "transcribing", "analyzing"].includes(source.status)) {
          source.status = "failed";
          source.error =
            "Processing was interrupted. Your source is saved; retry to continue.";
        }
      for (const thread of s.threads)
        if (thread.busy) {
          thread.busy = false;
          thread.error =
            "Analysis was interrupted. Finish reflection again to retry.";
        }
    });
  }
  enqueue(key: string, work: () => Promise<void>) {
    if (this.jobs.has(key)) return;
    this.jobs.add(key);
    if (this.store.read().sources.some(source => source.id === key))
      diagnostic("source.queued", {sourceId:key});
    this.pending.push(async () => {
      try {
        await work();
      } finally {
        this.jobs.delete(key);
      }
    });
    this.drain();
  }
  private drain() {
    while (this.active < 2 && this.pending.length) {
      const job = this.pending.shift()!;
      this.active++;
      void job()
        .catch(() => {})
        .finally(() => {
          this.active--;
          this.drain();
        });
    }
  }
  async idle() {
    while (this.jobs.size) await Bun.sleep(5);
  }
  source(sourceId: string) {
    const source = this.store.read().sources.find((s) => s.id === sourceId);
    if (!source) throw new InputError("Journal or note not found.", 404);
    return source;
  }
  private requireCurrentEvidence(state: Workspace, sources: Source[]) {
    if (sources.some(snapshot => {
      const current = state.sources.find(source => source.id === snapshot.id);
      return !current || (snapshot.contextDigest
        ? snapshot.contextDigest !== Bun.hash(JSON.stringify([current.text,current.segments])).toString()
        : current.text !== snapshot.text || JSON.stringify(current.segments) !== JSON.stringify(snapshot.segments));
    }))
      throw new InputError("A source changed during analysis. Retry to use its corrected evidence.");
  }
  private async reflectionContext(state: Workspace, current: Source[]) {
    const recall = this.memory ? await this.memory.related(state, current) : {sources:findRelated(state, current),method:"word matches",error:undefined};
    const related=recall.sources;
    const candidates = eligibleItems(state).filter(item => item.kind === "achievement" && !achievementRejected(state, item));
    const selected = this.memory ? await this.memory.select(current.map(source => source.text).join("\n"),
      candidates.map(item => ({ id: item.id, text: [item.title, item.description, item.event, item.meaning, item.quote].filter(Boolean).join("\n") }))) : { ids: [],error:undefined };
    const latest = this.store.read();
    const confirmed = eligibleItems(latest);
    const achievements = selected.ids.map(selectedId => confirmed.find(item => item.id === selectedId && item.kind === "achievement" && !achievementRejected(latest, item)))
      .filter((item): item is Item => !!item).slice(0, 5);
    const available = eligibleSources(latest);
    const prompted = available.filter(source =>
      current.some(entry => entry.promptedBy === source.id) &&
      !current.some(entry => entry.id === source.id));
    const cited = available.filter(source => achievements.some(item => item.sourceId === source.id))
      .map(source => {
        const original = latest.sources.find(original => original.id === source.id)!;
        const versions = original.versions?.filter(version => achievements.some(item => item.sourceId === source.id && item.sourceVersion === version.version))
          .map(version => {
            const safe = eligibleSources({ ...latest, sources: [evidenceSource(original, version.version)] })[0];
            return { ...version, text: safe?.text || "", segments: safe?.segments || [] };
          });
        return { ...source, versions };
      });
    const sources = [...cited, ...prompted.filter(source => !cited.some(cite => cite.id === source.id)),
      ...related.filter(source => ![...cited, ...prompted].some(cite => cite.id === source.id))];
    return { sources, items: [...achievements, ...confirmed.filter(item => item.kind !== "achievement")],coverage:{method:recall.method,error:recall.error || selected.error} };
  }
  createThread(title = "New reflection") {
    const thread = {
      id: id(),
      title: title.trim() || "New reflection",
      status: "reflecting" as const,
      createdAt: now(),
    };
    this.store.update((s) => s.threads.push(thread));
    return thread;
  }
  async upload(
    files: File[],
    mode: string,
    threadId?: string,
    title?: string,
    text?: string,
    promptedBy?: string,
  ) {
    const work = this.uploads.then(() => this.saveUpload(files, mode, threadId, title, text, promptedBy));
    this.uploads = work.catch(() => {});
    return work;
  }
  private async saveUpload(files: File[], mode: string, threadId?: string, title?: string, text?: string, promptedBy?: string) {
    if (!["historical", "current"].includes(mode))
      throw new InputError("Choose historical import or current journal.");
    if (files.length > 30)
      throw new InputError("Import up to 30 files at a time.");
    if (
      mode === "current" &&
      (!threadId ||
        !this.store
          .read()
          .threads.some(
            (t) => t.id === threadId && t.status === "reflecting" && !t.busy,
          ))
    )
      throw new InputError("Open a reflection before adding its journals.");
    if (promptedBy) {
      const prompt = this.source(promptedBy);
      const promptThread = this.store.read().threads.find(thread => thread.id === prompt.threadId);
      if (mode !== "current" ||
        (prompt.origin === "current" && prompt.threadId !== threadId && promptThread?.status !== "finished"))
        throw new InputError("Choose a source in this reflection or an earlier saved memory to prompt the follow-up.");
    }
    if (!files.length && !text?.trim())
      throw new InputError("Choose files or add journal text.");
    const batch =
      mode === "historical"
        ? {
            id: id(),
            title: title?.trim() || "Historical import",
            createdAt: now(),
            sourceIds: [] as string[],
          }
        : null;
    const result: { sources: Source[]; duplicates: number; batchId?: string } =
      { sources: [], duplicates: 0, batchId: batch?.id };
    const inputs = files.length
      ? files
      : [
          new File([text!], (title?.trim() || "Written journal") + ".txt", {
            type: "text/plain",
          }),
        ];
    // Validate the whole selection before saving, so one unsupported file cannot strand earlier files.
    if (inputs.reduce((size, file) => size + file.size, 0) + (files.length ? new TextEncoder().encode(text || "").byteLength : 0) > 50 * 1024 * 1024)
      throw new InputError("Import up to 50 MB in total at a time.");
    for (const file of inputs) {
      if (file.size > 50 * 1024 * 1024)
        throw new InputError(`${file.name}: maximum file size is 50 MB.`);
      if (!/\.(txt|md|json|m4a|mp3|mp4|wav|webm|ogg|flac)$/i.test(file.name))
        throw new InputError(
          "Supported files are audio, text, Markdown and transcript JSON.",
        );
    }
    if (text?.trim() && files.length &&
      (files.length !== 1 || !/\.(m4a|mp3|mp4|wav|webm|ogg|flac)$/i.test(files[0].name)))
      throw new InputError(
        "Save written reflection text on its own, or supply it as an audio transcript. Uploaded text files already contain their journal.",
      );
    const companions = new Map<string, File>();
    for (const file of inputs)
      if (/\.(m4a|mp3|mp4|wav|webm|ogg|flac)$/i.test(file.name)) {
        const matches = inputs.filter(
          (f) =>
            /\.(json|txt)$/i.test(f.name) &&
            (f.name.toLowerCase().replace(/\.(json|txt)$/i, "") === file.name.toLowerCase() ||
            f.name.toLowerCase().replace(/\.(json|txt)$/i, "") === file.name.replace(/\.[^.]+$/, "").toLowerCase()),
        );
        if (matches.length > 1 || (matches[0] && [...companions.values()].includes(matches[0])) || companions.has(file.name))
          throw new InputError("Transcript pairing is ambiguous. Give each audio recording one uniquely named transcript.");
        const companion = matches[0];
        if (companion) companions.set(file.name, companion);
      }
    // A duplicate recording must not silently consume a new transcript companion.
    // Check the entire selection before any original or source is saved.
    for(const file of inputs.filter(file=>/\.(m4a|mp3|mp4|wav|webm|ogg|flac)$/i.test(file.name))){
      const supplied=companions.get(file.name);
      if(!supplied && !text?.trim())continue;
      const digest=Buffer.from(await crypto.subtle.digest("SHA-256",await file.arrayBuffer())).toString("hex");
      const existing=this.store.read().sources.find(source=>source.digest===digest && source.type==="journal");
      if(!existing)continue;
      const original=existing.transcriptFile?Bun.file(join(this.store.directory,"originals",existing.transcriptFile)):undefined;
      const incoming=supplied?await supplied.arrayBuffer():new TextEncoder().encode(text!).buffer;
      if(!original || !await original.exists() || !Buffer.from(await original.arrayBuffer()).equals(Buffer.from(incoming)))
        throw new InputError("This existing recording has different or no saved transcript original. Open the existing recording and add or correct its transcript there; your new selection has not been saved.",409);
    }
    for (const file of inputs) {
      if ([...companions.values()].includes(file)) continue;
      const extension = extname(file.name).toLowerCase();
      const audio = [
        ".m4a",
        ".mp3",
        ".mp4",
        ".wav",
        ".webm",
        ".ogg",
        ".flac",
      ].includes(extension);
      const bytes = await file.arrayBuffer();
      const digest = Buffer.from(
        await crypto.subtle.digest("SHA-256", bytes),
      ).toString("hex");
      const markdown = extension === ".md" ? new TextDecoder().decode(bytes) : undefined;
      const identity = markdown !== undefined ? markdownIdentity(file.name, markdown, digest) : undefined;
      const prior = this.store.read().sources.find((s) => identity?.notionPageId
        ? s.notionPageId === identity.notionPageId
        : s.digest === digest && (identity ? s.type === "note" && !s.notionPageId : s.type === "journal"));
      if (prior && identity && prior.digest !== digest) {
        if (this.jobs.has(prior.id)) throw new InputError("Wait for this note to finish processing before importing an updated version.");
        const version = (prior.sourceVersion || 1) + 1;
        const originalFile = `${prior.id}.v${version}.md`;
        await Bun.write(join(this.store.directory, "originals", originalFile), bytes);
        const updated = this.store.update((state) => {
          const source = state.sources.find((s) => s.id === prior.id)!;
          source.versions = [...(source.versions || []), { text: source.text, digest: source.digest, segments: source.segments, at: source.importedAt || source.createdAt, originalFile: source.originalFile, version: source.sourceVersion || 1 }];
          Object.assign(source, identity, { recordedAt: identity.recordedAt || source.recordedAt, text: markdown!, digest, sourceVersion: version, originalFile, title: markdownTitle(file.name, markdown!), fileName: file.name, importedAt: now(), status: "saved", error: undefined, analyzedDigest: undefined });
          return source;
        });
        result.sources.push(updated);
        if (batch) batch.sourceIds.push(updated.id);
        continue;
      }
      if (prior) {
        result.duplicates++;
        result.sources.push(prior);
        if (batch) batch.sourceIds.push(prior.id);
        continue;
      }
      const source: Source = {
        id: id(),
        digest,
        title: (title && inputs.length === 1
          ? title
          : file.name.replace(/\.[^.]+$/, "")
        ).slice(0, 300),
        type: extension === ".md" ? "note" : "journal",
        origin: mode as "historical" | "current",
        text: "",
        createdAt: now(),
        segments: [],
        status: "saved",
        fileName: file.name,
        sourceVersion: 1,
        importedAt: now(),
        ...identity,
        batchId: batch?.id,
        threadId: mode === "current" ? threadId : undefined,
        promptedBy: promptedBy || undefined,
      };
      if (markdown !== undefined) {
        source.origin = "notion";
        source.title = markdownTitle(file.name, markdown);
      }
      if (audio) {
        source.audioFile = source.id + extension;
        source.audioType = file.type || "application/octet-stream";
        await Bun.write(
          join(this.store.directory, "audio", source.audioFile),
          bytes,
        );
        const companion = companions.get(file.name);
        if (companion) {
          source.transcriptFile = source.id + extname(companion.name).toLowerCase();
          await Bun.write(
            join(this.store.directory, "originals", source.transcriptFile),
            companion,
          );
          try {
            const original = await companion.text();
            const p = /\.json$/i.test(companion.name) ? JSON.parse(original) : { text: original };
            source.recordedAt = knownSourceDate(p.recorded_at || p.recordedAt || p.created_time);
            source.text = typeof p.text === "string" ? p.text : typeof p.content === "string" ? p.content : "";
            source.segments = Array.isArray(p.segments)
              ? p.segments
                  .filter(
                    (x: any) =>
                      typeof x.text === "string" &&
                      Number.isFinite(x.start) &&
                      x.start >= 0 &&
                      (x.end === undefined || (Number.isFinite(x.end) && x.end >= x.start)),
                  )
                  .map((x: any) => ({
                    text: x.text,
                    start: x.start,
                    end: x.end,
                  }))
              : [];
          } catch {
            source.error =
              "Companion transcript could not be read. Trying audio transcription instead.";
          }
        } else if (text?.trim()) {
          source.text = text.trim();
          source.transcriptFile = source.id + ".txt";
          await Bun.write(join(this.store.directory, "originals", source.transcriptFile), text);
        }
      } else {
        source.originalFile = source.id + extension;
        await Bun.write(
          join(this.store.directory, "originals", source.originalFile),
          bytes,
        );
        const original = new TextDecoder().decode(bytes);
        if (extension === ".json") {
          try {
            const parsed = JSON.parse(original);
            source.recordedAt = knownSourceDate(parsed.recorded_at || parsed.recordedAt || parsed.created_time);
            source.text =
              typeof parsed.text === "string"
                ? parsed.text
                : typeof parsed.content === "string"
                  ? parsed.content
                  : "";
            source.segments = Array.isArray(parsed.segments)
              ? parsed.segments
                  .filter(
                    (x: any) =>
                      typeof x.text === "string" &&
                      Number.isFinite(x.start) &&
                      x.start >= 0 &&
                      (x.end === undefined || (Number.isFinite(x.end) && x.end >= x.start)),
                  )
                  .map((x: any) => ({
                    text: x.text,
                    start: x.start,
                    end: x.end,
                  }))
              : [];
            if (!source.text) throw new Error("No transcript");
          } catch {
            source.text = original;
            source.status = "failed";
            source.error =
              "This JSON has no readable transcript text. Add or correct its transcript to continue.";
          }
        } else source.text = original;
      }
      this.store.update((s) => s.sources.push(source));
      result.sources.push(source);
      if (batch) batch.sourceIds.push(source.id);
    }
    if (batch) this.store.update((s) => s.batches.push(batch));
    for (const source of result.sources)
      if (source.status === "saved")
        this.enqueue(source.id, () => this.process(source.id));
    return result;
  }
  async process(sourceId: string) {
    try {
      let source = this.source(sourceId);
      if (!source.text.trim()) {
        if (!source.audioFile)
          throw new Error("No readable text. Add a transcript to continue.");
        this.store.update((s) => {
          const x = s.sources.find((s) => s.id === sourceId)!;
          x.status = "transcribing";
          x.error = undefined;
        });
        diagnostic("source.stage", {sourceId,stage:"transcribing"});
        const result = await this.providers.transcribe(
          Bun.file(join(this.store.directory, "audio", source.audioFile)),
          source.fileName || source.audioFile,
        );
        if (!result.text.trim())
          throw new Error(
            "No speech was transcribed. The recording is safe; add a transcript or retry.",
          );
        this.store.update((s) => {
          const x = s.sources.find((s) => s.id === sourceId)!;
          x.text = result.text;
          x.segments = result.segments;
        });
        source = this.source(sourceId);
      }
      this.store.update((s) => {
        const x = s.sources.find((s) => s.id === sourceId)!;
        x.status = "analyzing";
        x.error = undefined;
      });
      diagnostic("source.stage", {sourceId,stage:"analyzing"});
      const state = this.store.read();
      const current = source.threadId
        ? eligibleSources(state).filter((s) => s.threadId === source.threadId)
        : eligibleSources(state).filter((s)=>s.id===sourceId);
      const assistance = await this.reflectionContext(state, current);
      const context = assistance.sources;
      const mode = source.origin === "current" ? "recall" : "organize";
      const raw = await this.providers.analyze(
        current,
        context,
        assistance.items,
        mode,
        assistanceFeedback(state),
        state.topics?.map(topic=>({...topic,title:assistanceText(state,topic.title),description:assistanceText(state,topic.description)})),
      );
      this.store.update((s) => {
        this.requireCurrentEvidence(s, [...current, ...context]);
        const eligible = eligibleSources(s);
        const valid = validateAnalysis(raw, current, context.map(source=>eligible.find(s=>s.id===source.id) || source), s, mode, assistance.items);
        s.items.push(...valid.items);
        s.links.push(...valid.links);
        const x = s.sources.find((s) => s.id === sourceId)!;
        x.status = "ready";
        x.analyzedDigest = Bun.hash(x.text).toString();
        x.analysisVersion = (x.analysisVersion || 0) + 1;
        x.analyzedAt = now();
        x.memoryCoverage = assistance.coverage;
        x.error = undefined;
      });
      diagnostic("source.completed", {sourceId});
    } catch (error) {
      const failure = failureMetadata(error);
      diagnostic("source.failed", {sourceId,stage:this.source(sourceId).status,...failure});
      this.store.update((s) => {
        const x = s.sources.find((s) => s.id === sourceId);
        if (x) {
          const failedStage = x.status;
          x.status = "failed";
          x.error = error instanceof InputError || error instanceof ProviderFailure ? error.message
            : failedStage === "transcribing"
              ? failure.reason === "timeout"
                ? "Transcription timed out. Your recording is saved; retry, or add a transcript."
                : failure.reason === "connection"
                  ? "Transcription could not connect to the provider. Your recording is saved; check your connection, retry, or add a transcript."
                  : "Transcription could not complete. Your recording is saved; check transcription configuration, retry, or add a transcript."
              : "Analysis could not complete. Your source is saved; check analysis configuration, retry, or organize manually.";
        }
      });
    }
  }
  retry(sourceId: string) {
    const source = this.source(sourceId);
    if (
      source.threadId &&
      this.store.read().threads.find((t) => t.id === source.threadId)?.busy
    )
      throw new InputError("Wait for the reflection to finish processing.");
    this.store.update((s) => {
      const x = s.sources.find((s) => s.id === sourceId)!;
      x.status = "saved";
      x.error = undefined;
    });
    this.enqueue(sourceId, () => this.process(sourceId));
  }
  editSource(sourceId: string, patch: { title?: string; text?: string }) {
    const source = this.source(sourceId);
    if (source.origin === "notion" && patch.text !== undefined && patch.text !== source.text)
      throw new InputError("Notion owns this note's text. Edit it in Notion and import or sync its updated version; local annotations remain attached.");
    if (this.jobs.has(sourceId))
      throw new InputError(
        "Wait for processing to finish before editing the transcript.",
      );
    if (
      patch.text !== undefined &&
      patch.text !== source.text &&
      (this.store
        .read()
        .items.some(
          (i) => i.sourceId === sourceId && i.status === "confirmed",
        ) ||
        this.store
          .read()
          .links.some(
            (l) =>
              (endpointSource(this.store.read(), l.from)?.id === sourceId ||
                endpointSource(this.store.read(), l.to)?.id === sourceId) &&
              l.status === "confirmed",
          ))
    )
      throw new InputError(
        "This transcript supports confirmed knowledge. Preserve it; add a follow-up journal to revise the thought.",
      );
    this.store.update((s) => {
      const x = s.sources.find((s) => s.id === sourceId)!;
      if (patch.title?.trim()) x.title = patch.title.trim().slice(0, 300);
      if (patch.text !== undefined && patch.text !== x.text) {
        x.text = patch.text;
        x.segments = [];
        x.status = "ready";
        x.error = undefined;
      }
    });
  }
  finish(threadId: string, manual = false) {
    const state = this.store.read(),
      thread = state.threads.find((t) => t.id === threadId),
      sources = state.sources.filter((s) => s.threadId === threadId);
    if (!thread || thread.busy)
      throw new InputError("Reflection is unavailable or still processing.");
    if (
      !sources.length ||
      sources.some(
        (s) =>
          !s.text.trim() ||
          ["saved", "transcribing", "analyzing"].includes(s.status),
      )
    )
      throw new InputError(
        "Each journal needs a transcript and must finish processing before reflection can be finished.",
      );
    this.store.update((s) => {
      const t = s.threads.find((t) => t.id === threadId)!;
      t.status = "finished";
      t.busy = !manual;
      t.error = undefined;
    });
    if (manual) return;
    diagnostic("thread.queued", {threadId});
    this.enqueue("thread-" + threadId, async () => {
      diagnostic("thread.stage", {threadId,stage:"analyzing"});
      try {
        const state = this.store.read(),
          current = eligibleSources(state).filter((s) => s.threadId === threadId),
          assistance = await this.reflectionContext(state, current),
          context = assistance.sources;
        const raw = await this.providers.analyze(
          current,
          context,
          assistance.items,
          "organize",
          assistanceFeedback(state),
          state.topics?.map(topic=>({...topic,title:assistanceText(state,topic.title),description:assistanceText(state,topic.description)})),
        );
        this.store.update((s) => {
          this.requireCurrentEvidence(s, [...current, ...context]);
          const eligible = eligibleSources(s);
          const valid = validateAnalysis(raw, current, context.map(source=>eligible.find(s=>s.id===source.id) || source), s, "organize", assistance.items);
          s.items.push(...valid.items);
          s.links.push(...valid.links);
          for (const snapshot of current) {
            const source = s.sources.find(source => source.id === snapshot.id)!;
            source.analysisVersion = (source.analysisVersion || 0) + 1;
            source.analyzedAt = now();
            source.analyzedDigest = Bun.hash(source.text).toString();
          }
          const t = s.threads.find((t) => t.id === threadId)!;
          t.busy = false;
          t.memoryCoverage = assistance.coverage;
          t.error = undefined;
        });
        diagnostic("thread.completed", {threadId});
      } catch (error) {
        diagnostic("thread.failed", {threadId,stage:"analyzing",...failureMetadata(error)});
        this.store.update((s) => {
          const t = s.threads.find((t) => t.id === threadId)!;
          t.busy = false;
          t.error =
            error instanceof InputError || error instanceof ProviderFailure
              ? error.message
              : "Could not organize this reflection. Your journals are saved; check analysis configuration, retry, or organize manually.";
        });
      }
    });
  }
  addItem(patch: KnowledgePatch) {
    if (!patch.title?.trim() || !kinds.includes(patch.kind as any))
      throw new InputError("Choose a category and a concrete English title.");
    const source = patch.sourceId ? this.source(patch.sourceId) : undefined;
    if(patch.kind === "cue" && !source)throw new InputError("A recall cue needs an original journal passage.");
    if (source && !evidenceExists(source.text, patch.quote || ""))
      throw new InputError("Choose an original passage from this source.");
    if (
      source?.threadId &&
      this.store.read().threads.find((t) => t.id === source.threadId)
        ?.status !== "finished"
    )
      throw new InputError("Finish reflection before organizing its journal.");
    return this.store.update((s) => {
      const item: Item = {
        id: id(),
        kind: patch.kind!,
        title: patch.title!.trim(),
        description: patch.description?.trim() || "",
        sourceId: source?.id,
        sourceVersion: source ? source.sourceVersion || 1 : undefined,
        start: source ? passageStart(source,patch.quote || "") : undefined,
        quote: patch.quote || "",
        status: "confirmed",
        lane: patch.lane || "Later",
        parentId: patch.parentId || undefined,
        done: false,
        hidden: false,
        topic: patch.topic || "",
        currentState: patch.currentState,
        outcome: patch.outcome,
        motivation: patch.motivation,
        nextTaskId: patch.nextTaskId || undefined,
        createdAt: now(),
        history: [],
      };
      this.validParent(item, s);
      this.validWork(item, s);
      knowledgeFields(item, patch, s);
      directionFields(item, patch, s);
      if(item.kind === "example" && item.sourceId){
        const prior=s.items.find(i=>i.kind==="example" && i.sourceId===item.sourceId && i.quote===item.quote && i.status==="confirmed");
        if(prior)return prior;
      }
      s.items.push(item);
      return item;
    });
  }
  validParent(item: Item, state: Workspace) {
    if (
      item.kind === "task" &&
      !state.items.some(
        (p) =>
          p.id === item.parentId &&
          p.status === "confirmed" &&
          ["project", "idea"].includes(p.kind),
      )
    )
      throw new InputError("Choose a confirmed project or idea for this task.");
    if (
      item.parentId &&
      (item.parentId === item.id ||
        !state.items.some(
          (p) =>
            p.id === item.parentId &&
            p.status === "confirmed" &&
            ["project", "idea"].includes(p.kind),
        ))
    )
      throw new InputError("Choose an existing project or idea as its parent.");
    let parentId = item.parentId;
    const seen = new Set([item.id]);
    while (parentId) {
      if (seen.has(parentId))
        throw new InputError(
          "This parent would create a circular project hierarchy.",
        );
      seen.add(parentId);
      parentId = state.items.find((i) => i.id === parentId)?.parentId;
    }
  }
  private validWork(item: Item, state: Workspace) {
    if (!["Now", "Next", "Later"].includes(item.lane) ||
      typeof item.done !== "boolean" || typeof item.hidden !== "boolean")
      throw new InputError("Choose a valid focus lane and task state.");
    for (const key of ["currentState", "outcome", "motivation"] as const)
      if (item[key] !== undefined && typeof item[key] !== "string")
        throw new InputError("Project progress and motivation must be text.");
    if (item.nextTaskId &&
      (!["project", "idea"].includes(item.kind) ||
        !state.items.some(task => task.id === item.nextTaskId && task.kind === "task" && task.status === "confirmed" && task.parentId === item.id && !task.done)))
      throw new InputError("Choose an unfinished task belonging to this project or idea.");
  }
  editItem(itemId: string, patch: KnowledgePatch) {
    return this.store.update((s) => {
      const item = s.items.find((i) => i.id === itemId);
      if (!item) throw new InputError("Item not found.", 404);
      const updated = { ...item };
      knowledgeFields(updated, patch, s);
      for (const key of [
        "title",
        "description",
        "kind",
        "status",
        "lane",
        "parentId",
        "done",
        "hidden",
        "topic",
        "currentState",
        "outcome",
        "motivation",
        "nextTaskId",
      ] as const)
        if (patch[key] !== undefined) (updated as any)[key] = patch[key];
      directionFields(updated, patch, s);
      if(s.items.some(owner=>owner.id!==item.id && (
        owner.directionIds?.includes(item.id) && (updated.kind!=="goal" || updated.status!=="confirmed" || updated.hidden) ||
        owner.goalIds?.includes(item.id) && (updated.kind!=="goal" || updated.status!=="confirmed" || updated.hidden || updated.directionType!=="goal")
      )))throw new InputError("Remove this Direction record from linked goals and projects before changing its category, visibility or review state.");
      if (
        !updated.title.trim() ||
        ![...kinds, "context"].includes(updated.kind) ||
        !["Now", "Next", "Later"].includes(updated.lane) ||
        !["confirmed", "suggested", "dismissed"].includes(updated.status)
      )
        throw new InputError("Invalid item details.");
      if (
        (!["project", "idea"].includes(updated.kind) || updated.status !== "confirmed") &&
        s.items.some((i) => i.parentId === item.id && i.status === "confirmed")
      )
        throw new InputError(
          "Move this project’s child items before changing its category or review state.",
        );
      if (updated.status === "confirmed") {
        if (updated.kind === "context")
          throw new InputError(
            "Choose a category and add context before keeping this item.",
          );
        this.validParent(updated, s);
        const source = s.sources.find((x) => x.id === updated.sourceId);
        if (
          item.status !== "confirmed" && source?.threadId &&
          s.threads.find((t) => t.id === source.threadId)?.status !== "finished"
        )
          throw new InputError("Finish reflection before approving work.");
      }
      this.validWork(updated, s);
      const citedSource = s.sources.find((x) => x.id === updated.sourceId);
      if (
        updated.status === "confirmed" &&
        updated.sourceId &&
        !evidenceExists(
          citedSource ? evidenceSource(citedSource, updated.sourceVersion).text : "",
          updated.quote,
        )
      )
        throw new InputError(
          "The source transcript changed. Save a new thought from its corrected passage.",
        );
      if (item.status === "confirmed" && JSON.stringify(updated) !== JSON.stringify(item)) {
        const { history, ...previous } = item;
        updated.history = [
          ...history,
          { ...previous, at: now() },
        ];
      }
      for (const parent of s.items)
        if (parent.nextTaskId === item.id &&
          (updated.parentId !== parent.id || updated.kind !== "task" || updated.status !== "confirmed" || updated.done))
          parent.nextTaskId = undefined;
      Object.assign(item, updated);
      return item;
    });
  }
  addLink(from: string, to: string, label: string) {
    if(typeof from!=="string" || typeof to!=="string" || typeof label!=="string")throw new InputError("Choose saved thoughts and a relationship label.");
    return this.store.update((s) => {
      const exists = (x: string) =>
        s.sources.some((a) => a.id === x) ||
        s.items.some((i) => i.id === x && i.status === "confirmed") || s.topics?.some(topic=>topic.id===x);
      if (from === to || !exists(from) || !exists(to) || !label.trim())
        throw new InputError(
          "Choose two different saved thoughts and describe the connection.",
        );
      const prior = s.links.find(
        (l) =>
          (l.from === from && l.to === to) || (l.from === to && l.to === from),
      );
      if (prior) return prior;
      const link = {
        id: id(),
        from,
        to,
        origin: "user" as const,
        label,
        reason: "Connected by you.",
        fromQuote: "",
        toQuote: "",
        status: "confirmed" as const,
        comments: [],
      };
      s.links.push(link);
      return link;
    });
  }
  reviewLink(linkId: string, status: string, comment?: string) {
    if (!["confirmed", "suggested", "irrelevant"].includes(status))
      throw new InputError("Invalid connection decision.");
    if (status === "irrelevant" && !comment?.trim())
      throw new InputError(
        "Add a comment so your buddy knows why this reminder does not fit.",
      );
    return this.store.update((s) => {
      const link = s.links.find((l) => l.id === linkId);
      if (!link) throw new InputError("Connection not found.", 404);
      if (
        status === "confirmed" &&
        ((link.fromQuote &&
          !endpointEvidence(s, link.from, link.fromQuote, link.fromVersion)) ||
          (link.toQuote &&
            !endpointEvidence(s, link.to, link.toQuote, link.toVersion)))
      )
        throw new InputError(
          "A source passage changed. Review a new connection from the corrected source.",
        );
      link.status = status as any;
      if (comment?.trim())
        link.comments.push({ text: comment.trim(), at: now() });
      return link;
    });
  }
  editLink(linkId:string,patch:{status?:string;comment?:string;label?:string;reason?:string}){
    const link=this.store.read().links.find(l=>l.id===linkId);
    if(!link)throw new InputError("Connection not found.",404);
    if(patch.label!==undefined && (typeof patch.label!=="string" || !patch.label.trim() || patch.label.length>300))throw new InputError("Describe the relationship in up to 300 characters.");
    if(patch.reason!==undefined && (typeof patch.reason!=="string" || !patch.reason.trim() || patch.reason.length>20000))throw new InputError("Explain why this relationship matters.");
    if(patch.comment!==undefined && typeof patch.comment!=="string")throw new InputError("Comments must be text.");
    // Validate the entire proposed edit before saving its review decision.
    const status=patch.status || link.status;
    const reviewed=this.reviewLink(linkId,status,patch.comment);
    return this.store.update(s=>{
      const changed=s.links.find(l=>l.id===linkId)!;
      if(patch.label!==undefined || patch.reason!==undefined || status!==link.status){
        (changed.history ||= []).push({label:link.label,reason:link.reason,status:link.status,at:now()});
        if(patch.label!==undefined)changed.label=patch.label.trim();
        if(patch.reason!==undefined)changed.reason=patch.reason.trim();
      }
      return changed;
    });
  }
}
