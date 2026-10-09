import { resolve, join, basename } from "node:path";
import { Store } from "./store";
import { Organizer, InputError } from "./service";
import { ConfiguredProviders } from "./providers";
import type { Providers } from "./providers";
import { homeSections, now } from "./model";
import { Images, ConfiguredImages, type ImageProvider } from "./images";
import { completeBackup, restoreBackup } from "./backup";
import { Knowledge } from "./knowledge";
import { NotionSync, ConfiguredNotion, type NotionProvider } from "./notion";
import { Memory, ConfiguredMemory, type MemoryProvider } from "./memory";

import { diagnostic, requestRoute } from "./diagnostics";

const root = resolve(import.meta.dir, "..");
export function createApplication(
  directory = join(root, ".local", "organizer"),
  providers: Providers = new ConfiguredProviders(),
  options: { images?: ImageProvider; memory?: MemoryProvider; notion?: NotionProvider } = {},
) {
  const store = new Store(directory),
    app = new Organizer(store, providers);
  const images = new Images(store, app, options.images || new ConfiguredImages());
  const knowledge = new Knowledge(store);
  const notion = new NotionSync(store, app, options.notion || new ConfiguredNotion());
  const memory = new Memory(store, options.memory || (providers instanceof ConfiguredProviders ? new ConfiguredMemory() : {configured:false,rank:async()=>[]}));
  app.memory = memory;
  const json = (value: unknown, status = 200) =>
    Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
  async function fetchRequest(request: Request): Promise<Response> {
    const url = new URL(request.url),
      path = url.pathname;
    if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname))
      return json({ detail: "Local access only." }, 403);
    const origin = request.headers.get("origin");
    if (origin && origin !== url.origin)
      return json(
        { detail: "Open the application from its local address." },
        403,
      );
    try {
      if (path === "/api/workspace" && request.method === "GET")
        return json({
          ...store.read(),
          configuration: {
            ai: providers.configured,
            transcription: !!process.env.OPENAI_API_KEY,
            transcriptionProvider: "openai-compatible",
            transcriptionModel: "whisper-1",
            notion: notion.provider.configured,
            images: images.provider.configured,
            storage: "this-computer",
          },
        });
      if (path === "/api/threads" && request.method === "POST") {
        const b = await request.json();
        return json(app.createThread(b.title), 201);
      }
      if (path === "/api/notion" && request.method === "GET") return json(notion.status());
      if (path === "/api/notion" && request.method === "PATCH") return json(notion.select(await request.json()));
      if (["/api/notion/sync", "/api/notion/open"].includes(path) && request.method === "POST") {
        const result = notion.queue(path.endsWith("/open"));
        return json(result, result.queued ? 202 : 200);
      }
      if (path === "/api/upload" && request.method === "POST") {
        const form = await request.formData();
        const files = form
          .getAll("files")
          .filter((f): f is File => f instanceof File);
        return json(
          await app.upload(
            files,
            String(form.get("mode") || "historical"),
            String(form.get("threadId") || ""),
            String(form.get("title") || ""),
            String(form.get("text") || ""),
            String(form.get("promptedBy") || ""),
          ),
          201,
        );
      }
      if (path === "/api/sources/search" && request.method === "GET") {
        const terms = (url.searchParams.get("q") || "").trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
        const type = url.searchParams.get("type");
        if (type && !["note", "journal"].includes(type)) throw new InputError("Choose notes or journals as the source type.");
        const sources = store.read().sources.filter((source) => {
          const content = `${source.title}\n${source.text}`.toLocaleLowerCase();
          return (!type || source.type === type) && terms.every((term) => content.includes(term));
        }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        return json({ sources, total: sources.length, search: "local-text" });
      }
      const momentMatch = path.match(/^\/api\/moments\/([\w-]+)\/recreate$/);
      if(momentMatch && request.method === "POST") {
        const body = await request.json();
        return json(images.generate(momentMatch[1], body.scenario), 202);
      }
      const imageMatch = path.match(/^\/api\/recreations\/([\w-]+)\/image$/);
      if(imageMatch && request.method === "GET") return images.image(imageMatch[1]);
      let match = path.match(/^\/api\/sources\/([\w-]+)(?:\/(retry|audio|original|transcript))?$/);
      if (match) {
        const source = app.source(match[1]);
        if (!match[2] && request.method === "GET") return json(source);
        if (["original", "transcript"].includes(match[2]) && request.method === "GET") {
          const version = url.searchParams.get("version");
          const original = version && Number(version) !== (source.sourceVersion || 1) ? source.versions?.find((snapshot) => snapshot.version === Number(version))?.originalFile : source.originalFile;
          const name = match[2] === "transcript" ? source.transcriptFile : original;
          if (!name) return json({ detail: "No original file was supplied for this source." }, 404);
          if (basename(name) !== name) return json({ detail: "Invalid original file reference." }, 404);
          const file = Bun.file(join(directory, "originals", name));
          if (!(await file.exists())) return json({ detail: "The original file is unavailable on this computer." }, 404);
          return new Response(file, { headers: { "Cache-Control": "private, no-store", "Content-Type": name.endsWith(".json") ? "application/json" : "text/plain; charset=utf-8" } });
        }
        if (match[2] === "retry" && request.method === "POST") {
          app.retry(source.id);
          return json({ queued: true });
        }
        if (match[2] === "audio" && request.method === "GET") {
          if (!source.audioFile)
            return json(
              { detail: "No audio was supplied for this journal." },
              404,
            );
          if (basename(source.audioFile) !== source.audioFile) return json({ detail: "Invalid audio file reference." }, 404);
          const file = Bun.file(join(directory, "audio", source.audioFile));
          if (!(await file.exists())) return json({ detail: "The recording is unavailable on this computer." }, 404);
          const headers: Record<string, string> = { "Cache-Control": "private, no-store", "Content-Type": source.audioType || "application/octet-stream", "Accept-Ranges": "bytes", "Content-Length": String(file.size) };
          const range = request.headers.get("Range");
          if (range) {
            const parts = /^bytes=(\d*)-(\d*)$/.exec(range);
            let start = 0, end = file.size - 1;
            if (parts) {
              if (parts[1]) { start = Number(parts[1]); if (parts[2]) end = Math.min(Number(parts[2]), end); }
              else if (parts[2]) start = Math.max(0, file.size - Number(parts[2]));
            }
            if (!parts || (!parts[1] && !parts[2]) || start > end || start >= file.size || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || (!parts[1] && Number(parts[2]) === 0))
              return new Response(null, { status: 416, headers: { ...headers, "Content-Length": "0", "Content-Range": `bytes */${file.size}` } });
            headers["Content-Range"] = `bytes ${start}-${end}/${file.size}`;
            headers["Content-Length"] = String(end - start + 1);
            return new Response(file.slice(start, end + 1), { status: 206, headers });
          }
          return new Response(file, { headers });
        }
        if (!match[2] && request.method === "PATCH") {
          app.editSource(source.id, await request.json());
          return json(app.source(source.id));
        }
      }
      match = path.match(/^\/api\/threads\/([\w-]+)\/(finish|reopen)$/);
      if (match && request.method === "POST") {
        if (match[2] === "finish") {
          const b = await request.json();
          app.finish(match[1], !!b.manual);
          return json({ queued: true });
        }
        store.update((s) => {
          const t = s.threads.find((t) => t.id === match![1]);
          if (!t || t.busy)
            throw new InputError("Reflection is unavailable or processing.");
          t.status = "reflecting";
          t.error = undefined;
        });
        return json({ reopened: true });
      }
      if (path === "/api/items" && request.method === "POST")
        return json(app.addItem(await request.json()), 201);
      if(path === "/api/topics" && request.method === "POST")return json(knowledge.saveTopic(await request.json()),201);
      if(path === "/api/context" && request.method === "GET")return json(await memory.context(url.searchParams.get("query")));
      if(path === "/api/baseline" && ["GET","PATCH"].includes(request.method)){
        if(request.method === "PATCH"){
          const body=await request.json();
          if(typeof body.ready!=="boolean")throw new InputError("Choose whether the historical baseline is ready.");
          store.update(s=>{s.baseline={ready:body.ready,markedAt:now()};});
        }
        const s=store.read(),historical=s.sources.filter(source=>source.origin!=="current");
        return json({...s.baseline,ready:s.baseline?.ready || false,saved:historical.length,indexed:historical.filter(source=>source.status==="ready").length,failed:historical.filter(source=>source.status==="failed" || source.status==="needs-transcript").length,processing:historical.filter(source=>["saved","transcribing","analyzing"].includes(source.status)).length,awaitingReview:s.items.filter(i=>i.status==="suggested" && historical.some(source=>source.id===i.sourceId)).length});
      }
      if(path === "/api/ask" && request.method === "POST")return json(await memory.ask((await request.json()).question));
      const topicMatch=path.match(/^\/api\/topics\/([\w-]+)$/);
      if(topicMatch && request.method === "PATCH")return json(knowledge.saveTopic(await request.json(),topicMatch[1]));
      match = path.match(/^\/api\/items\/([\w-]+)$/);
      if (match && request.method === "PATCH")
        return json(app.editItem(match[1], await request.json()));
      if (path === "/api/links" && request.method === "POST") {
        const b = await request.json();
        return json(app.addLink(b.from, b.to, b.label), 201);
      }
      match = path.match(/^\/api\/links\/([\w-]+)$/);
      if (match && request.method === "PATCH") {
        const b = await request.json();
        return json(app.editLink(match[1], b));
      }
      if (path === "/api/preferences" && request.method === "PATCH") {
        const b = await request.json();
        if (!b || typeof b !== "object" || Array.isArray(b))
          throw new InputError("Submit workspace preferences as an object.");
        const choices: Record<string, readonly string[]> = {
          theme: ["light", "dark", "system"], width: ["wide", "comfortable"],
          density: ["comfortable", "compact"], sidebar: ["shown", "hidden"],
        };
        for (const key of Object.keys(b)) {
          if (!["sections", "title", ...Object.keys(choices)].includes(key))
            throw new InputError("Unknown workspace preference.");
          if (choices[key] && !choices[key].includes(b[key]))
            throw new InputError(`Choose a supported ${key} setting.`);
        }
        if ("title" in b && (typeof b.title !== "string" || !b.title.trim() || b.title.trim().length > 120))
          throw new InputError("Home title must contain 1 to 120 characters.");
        if ("sections" in b && (!Array.isArray(b.sections) || b.sections.some((key: unknown) => !homeSections.includes(key as any)) || new Set(b.sections).size !== b.sections.length))
          throw new InputError("Choose each supported Home section at most once.");
        if ("title" in b) b.title = b.title.trim();
        store.update((s) => {
          Object.assign(s.preferences, b);
        });
        return json(store.read().preferences);
      }
      if (path === "/api/export" && request.method === "GET")
        return new Response(JSON.stringify(store.read(), null, 2), {
          headers: {
            "Content-Type": "application/json",
            "Content-Disposition":
              'attachment; filename="project-action-workspace.json"',
            "Cache-Control": "no-store",
          },
        });
      if(path === "/api/backup" && request.method === "GET") {
        return new Response(JSON.stringify(await completeBackup(store,app)),{headers:{"Content-Type":"application/json","Content-Disposition":'attachment; filename="project-action-complete-backup.json"',"Cache-Control":"no-store"}});
      }
      if(path === "/api/restore" && request.method === "POST") return json(await restoreBackup(store,app,await request.json()),201);
      if (path === "/api/import-existing" && request.method === "POST") {
        if (!process.env.SUPABASE_URL || !process.env.SUPABASE_KEY)
          throw new InputError(
            "Existing knowledge needs its Supabase connection configured.",
          );
        const response = await fetch(
          `${process.env.SUPABASE_URL}/rest/v1/entries?select=id,content,source_file,source_type,chunk_index,chunk_strategy,recorded_at&order=source_file,chunk_index&limit=10000`,
          {
            headers: {
              apikey: process.env.SUPABASE_KEY,
              Authorization: `Bearer ${process.env.SUPABASE_KEY}`,
            },
            signal: AbortSignal.timeout(30000),
          },
        );
        if (!response.ok)
          throw new InputError(
            `Could not read existing knowledge (HTTP ${response.status}).`,
          );
        const rows = (await response.json()) as any[],
          grouped = new Map<string, any[]>();
        for (const row of rows) {
          const key = row.source_file || row.id;
          grouped.set(key, [...(grouped.get(key) || []), row]);
        }
        const files: File[] = [];
        for (const [key, all] of grouped) {
          const pause = all.filter((r) => r.chunk_strategy === "pause"),
            canonical = pause.length ? pause : all;
          const text = canonical.map((r) => r.content).join("\n\n");
          files.push(
            new File(
              [text],
              key
                .split(/[\\/]/)
                .pop()!
                .replace(/\.json$/, "") +
                (all[0].source_type === "notion_note" ? ".md" : ".txt"),
              { type: "text/plain" },
            ),
          );
        }
        if (!files.length) return json({ imported: 0 });
        let imported = 0;
        for (let i = 0; i < files.length; i += 30) {
          const r = await app.upload(
            files.slice(i, i + 30),
            "historical",
            undefined,
            "Existing knowledge",
          );
          imported += r.sources.length - r.duplicates;
        }
        return json({ imported });
      }
      if (path.startsWith("/api/legacy/")) {
        // Preserve the existing FastAPI retrieval and Insights surface without exposing its credentials.
        const target =
          "http://127.0.0.1:8000/" +
          path.slice("/api/legacy/".length) +
          url.search;
        try {
          const r = await fetch(target, {
            method: request.method,
            headers: { "Content-Type": "application/json" },
            body: ["GET", "HEAD"].includes(request.method)
              ? undefined
              : await request.text(),
            signal: AbortSignal.timeout(15000),
          });
          return new Response(r.body, {
            status: r.status,
            headers: {
              "Content-Type":
                r.headers.get("Content-Type") || "application/json",
              "Cache-Control": "no-store",
            },
          });
        } catch {
          return json(
            {
              detail:
                "The existing search and Insights service is offline. Start the FastAPI service to use it; the organizer remains available.",
            },
            503,
          );
        }
      }
      if (path.startsWith("/api/")) return json({ detail: "Not found." }, 404);
      if (!["GET", "HEAD"].includes(request.method))
        return json({ detail: "Not found." }, 404);
      const built = join(root, "dashboard", "dist");
      const target = resolve(built, path === "/" ? "index.html" : "." + path);
      if (!target.startsWith(built + "\\") && !target.startsWith(built + "/"))
        return json({ detail: "Not found." }, 404);
      let file = Bun.file(target);
      if (!(await file.exists()) && !path.includes("."))
        file = Bun.file(join(built, "index.html"));
      if (!(await file.exists()))
        return new Response(
          "Build the dashboard with bun run app:build, then start the application.",
          { status: 503 },
        );
      return new Response(file, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      return json(
        {
          detail:
            error instanceof InputError
              ? error.message
              : error instanceof SyntaxError
                ? "Could not read the submitted data."
                : "Could not save this change. Your existing workspace is preserved.",
        },
        error instanceof InputError ? error.status : 500,
      );
    }
  }
  async function loggedRequest(request: Request) {
    const started = performance.now();
    const response = await fetchRequest(request);
    const path = new URL(request.url).pathname;
    const polling = request.method === "GET" && ["/api/workspace", "/api/notion", "/api/baseline"].includes(path);
    if (path.startsWith("/api/") && (!polling || response.status >= 400))
      diagnostic(response.status >= 400 ? "request.failed" : "request.completed", {
        method: ["GET","POST","PATCH","PUT","DELETE","HEAD","OPTIONS"].includes(request.method) ? request.method : "OTHER",
        route:requestRoute(path),status:response.status,durationMs:Math.round(performance.now()-started),
      });
    return response;
  }
  return { store, app, fetch: loggedRequest };
}
export function startApplication(settings: {directory?:string;port?:number;providers?:Providers} = {}) {
  const port=settings.port ?? Number(process.env.PORT || 3011);
  if(!Number.isInteger(port) || port<0 || port>65535)throw new InputError("Choose a valid local port from 1 to 65535.");
  let application: ReturnType<typeof createApplication> | undefined;
  let server: ReturnType<typeof Bun.serve>;
  // Bind before touching the database: a second start must not interrupt the first instance's jobs.
  try{
    server=Bun.serve({hostname:"127.0.0.1",port,maxRequestBodySize:450*1024*1024,idleTimeout:120,fetch:request=>application?application.fetch(request):new Response("Opening workspace",{status:503})});
  }catch{
    throw new InputError("The local address is already in use. Stop the existing application or choose another PORT before restarting.",409);
  }
  try{application=createApplication(settings.directory,settings.providers);}catch(error){server.stop(true);throw error;}
  return {application,server};
}
if(import.meta.main){
  try{
    const running=startApplication();
    console.log(`Project Action is ready at ${running.server.url} · ${now()}`);
  }catch(error){
    console.error(error instanceof InputError ? error.message : "Could not open the local workspace. Check its storage and restart.");
    process.exitCode=1;
  }
}
