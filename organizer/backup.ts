import { join } from "node:path";
import { mkdirSync, readdirSync } from "node:fs";
import { InputError, type Organizer } from "./service";
import { now, kinds, homeSections, type Workspace } from "./model";
import type { Store } from "./store";

type BackupFile = { path: string; data: string; digest: string };
type Backup = { format: "project-action-complete-backup"; version: 1; createdAt: string; workspace: Workspace; files: BackupFile[] };
const digest = (bytes: Uint8Array) => new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
const safePath = (path: unknown): path is string => typeof path === "string" && /^(?:audio|originals|images)\/[a-zA-Z0-9._-]+$/.test(path) && !path.includes("..");
function referencedFiles(state: Workspace) {
  const paths = new Set<string>();
  for (const source of state.sources) {
    if(source.audioFile) paths.add("audio/"+source.audioFile);
    for (const file of [source.originalFile,source.transcriptFile])if(file)paths.add("originals/"+file);
    for(const version of (source as any).versions || [])if(version.originalFile)paths.add("originals/"+version.originalFile);
  }
  for(const recreation of state.recreations || [])if(recreation.file)paths.add("images/"+recreation.file);
  return paths;
}
export async function completeBackup(store: Store, app: Organizer): Promise<Backup> {
  // A logical database snapshot makes the backup independent of SQLite WAL files.
  await app.idle();
  const workspace = store.read();
  const files: BackupFile[] = [];
  const referenced = referencedFiles(workspace);
  for (const folder of ["audio", "originals", "images"])
    for(const entry of readdirSync(join(store.directory,folder),{withFileTypes:true}))if(entry.isFile())referenced.add(folder+"/"+entry.name);
  let size=0;
  for(const path of referenced){
    if(!safePath(path))throw new InputError("Backup contains an unsupported file reference.");
    const file=Bun.file(join(store.directory,path));
    if(!await file.exists())throw new InputError("An original file is missing. Restore the file before making a complete backup.",409);
    size+=file.size;
    if(size>300*1024*1024)throw new InputError("This workspace exceeds the browser backup limit. Stop the application and copy the complete private data folder instead.",413);
    const bytes=new Uint8Array(await file.arrayBuffer());
    files.push({path,data:Buffer.from(bytes).toString("base64"),digest:digest(bytes)});
  }
  return {format:"project-action-complete-backup",version:1,createdAt:now(),workspace,files};
}
export async function restoreBackup(store: Store, app: Organizer, backup: unknown) {
  await app.idle();
  const current = store.read();
  if(current.sources.length || current.items.length || current.links.length || current.threads.length || current.batches.length) throw new InputError("Restore only into an empty workspace. Your saved workspace has been preserved.",409);
  const b=backup as Backup;
  if(b?.format!=="project-action-complete-backup" || b.version!==1 || b.workspace?.version!==1 || !Array.isArray(b.files))throw new InputError("Choose a complete Project Action backup; metadata export cannot restore recordings.");
  const state=b.workspace;
  if(![state.sources,state.items,state.links,state.threads,state.batches].every(Array.isArray) || !Array.isArray(state.preferences?.sections))throw new InputError("The backup workspace is invalid.");
  const invalid=()=>{throw new InputError("The backup contains invalid workspace records.");};
  if(state.preferences.sections.some(section=>!homeSections.includes(section)) || new Set(state.preferences.sections).size!==state.preferences.sections.length)invalid();
  const prefs=state.preferences;
  if(typeof prefs.title!=="string" || !["light","dark","system"].includes(prefs.theme) || !["wide","comfortable"].includes(prefs.width) || !["comfortable","compact"].includes(prefs.density) || !["shown","hidden"].includes(prefs.sidebar))invalid();
  const sourceIds=new Set(state.sources.map(s=>s?.id)),itemIds=new Set(state.items.map(i=>i?.id)),threadIds=new Set(state.threads.map(t=>t?.id));
  const endpoints=new Set([...sourceIds,...itemIds,...(state.topics || []).map(t=>t?.id)]);
  for(const source of state.sources){
    if(!source || typeof source.text!=="string" || typeof source.title!=="string" || typeof source.digest!=="string" || !["journal","note"].includes(source.type) || !["historical","current","notion"].includes(source.origin) || !["saved","transcribing","analyzing","ready","failed","needs-transcript"].includes(source.status) || !Array.isArray(source.segments) || source.segments.some(segment=>typeof segment.text!=="string" || !Number.isFinite(segment.start) || segment.start<0) || source.threadId && !threadIds.has(source.threadId))invalid();
  }
  for(const item of state.items){
    if(!item || ![...kinds,"context"].includes(item.kind) || typeof item.title!=="string" || !item.title.trim() || typeof item.description!=="string" || typeof item.quote!=="string" || !["confirmed","suggested","dismissed"].includes(item.status) || !["Now","Next","Later"].includes(item.lane) || !Array.isArray(item.history) || typeof item.done!=="boolean" || typeof item.hidden!=="boolean" || item.sourceId && !sourceIds.has(item.sourceId))invalid();
    if(item.parentId || item.kind==="task" && item.status==="confirmed"){
      const parent=state.items.find(p=>p.id===item.parentId);
      if(!parent || !["project","idea"].includes(parent.kind) || parent.status!=="confirmed")invalid();
      const visited=new Set([item.id]);let ancestor=parent;
      while(ancestor){if(visited.has(ancestor.id))invalid();visited.add(ancestor.id);const ancestorId=ancestor.parentId;ancestor=state.items.find(p=>p.id===ancestorId)!;}
    }
    if(item.topicIds?.some(id=>!state.topics?.some(t=>t.id===id)) || item.goalIds?.some(id=>!state.items.some(i=>i.id===id && i.kind==="goal")) || item.directionIds?.some(id=>!state.items.some(i=>i.id===id && i.kind==="goal")))invalid();
  }
  for(const link of state.links)if(!link || !endpoints.has(link.from) || !endpoints.has(link.to) || link.from===link.to || typeof link.label!=="string" || typeof link.reason!=="string" || !["suggested","confirmed","irrelevant"].includes(link.status) || !Array.isArray(link.comments))invalid();
  for(const thread of state.threads)if(!thread || !["reflecting","finished"].includes(thread.status) || typeof thread.title!=="string")invalid();
  for(const batch of state.batches)if(!batch || !Array.isArray(batch.sourceIds) || batch.sourceIds.some(id=>!sourceIds.has(id)))invalid();
  for(const recreation of state.recreations || [])if(!state.items.some(i=>i.id===recreation.momentId && i.kind==="happy") || !["generating","ready","failed"].includes(recreation.status))invalid();
  const ids=new Set<string>();
  for(const entry of [...state.sources,...state.items,...state.links,...state.threads,...state.batches]){
    if(typeof entry.id!=="string" || !/^[\w-]+$/.test(entry.id) || ids.has(entry.id))throw new InputError("The backup contains invalid or repeated identities.");
    ids.add(entry.id);
  }
  const decoded=new Map<string,Uint8Array>();let size=0;
  for(const file of b.files){
    if(!safePath(file.path) || decoded.has(file.path) || typeof file.data!=="string" || !/^[a-zA-Z0-9+/]*={0,2}$/.test(file.data))throw new InputError("The backup contains an invalid original file.");
    const bytes=Buffer.from(file.data,"base64");size+=bytes.length;
    if(size>300*1024*1024 || digest(bytes)!==file.digest)throw new InputError("The backup contains an incomplete or damaged file.");
    decoded.set(file.path,bytes);
  }
  if([...referencedFiles(state)].some(path=>!safePath(path) || !decoded.has(path)))throw new InputError("The backup is missing an original recording or document.");
  // Validate every file before any writes; the active database is the final atomic change.
  for(const [path,bytes] of decoded){
    const folder=path.split("/")[0];mkdirSync(join(store.directory,folder),{recursive:true});
    const existing=Bun.file(join(store.directory,path));
    if(await existing.exists() && digest(new Uint8Array(await existing.arrayBuffer()))!==digest(bytes))throw new InputError("A restore file conflicts with an existing original. The workspace is preserved.",409);
  }
  for(const [path,bytes] of decoded)await Bun.write(join(store.directory,path),bytes);
  for(const source of state.sources)if(["saved","transcribing","analyzing"].includes(source.status)){source.status="failed";source.error="Backup processing was interrupted. Retry this saved source.";}
  for(const thread of state.threads)if(thread.busy){thread.busy=false;thread.error="Finish reflection again to retry.";}
  for(const recreation of state.recreations || [])if(recreation.status==="generating"){recreation.status="failed";recreation.error="Retry image generation.";}
  store.update(s=>Object.assign(s,state));
  return {restored:true,sources:state.sources.length,originals:decoded.size};
}
