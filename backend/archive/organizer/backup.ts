import { join } from "node:path";
import { mkdirSync, readdirSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { InputError, type Organizer } from "./service";
import { now, kinds, homeSections, type Workspace } from "./model";
import type { Store } from "./store";
import { endpointSource } from "./evidence";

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
  if(current.sources.length || current.items.length || current.links.length || current.threads.length || current.batches.length || current.topics?.length || current.recreations?.length) throw new InputError("Restore only into an empty workspace. Your saved workspace has been preserved.",409);
  const b=backup as Backup;
  if(b?.format!=="project-action-complete-backup" || b.version!==1 || b.workspace?.version!==1 || !Array.isArray(b.files))throw new InputError("Choose a complete Project Action backup; metadata export cannot restore recordings.");
  const state=b.workspace;
  if(![state.sources,state.items,state.links,state.threads,state.batches].every(Array.isArray) || !Array.isArray(state.preferences?.sections))throw new InputError("The backup workspace is invalid.");
  const invalid=()=>{throw new InputError("The backup contains invalid workspace records.");};
  for(const optional of [state.topics,state.recreations])if(optional!==undefined && !Array.isArray(optional))invalid();
  const date=(value:unknown)=>typeof value==="string" && Number.isFinite(Date.parse(value));
  const string=(value:unknown)=>typeof value==="string";
  const stringIds=(value:unknown)=>value===undefined || Array.isArray(value) && value.every(string) && new Set(value).size===value.length;
  const segments=(value:unknown)=>Array.isArray(value) && value.every(segment=>segment && string(segment.text) && Number.isFinite(segment.start) && segment.start>=0 && (segment.end===undefined || Number.isFinite(segment.end) && segment.end>=segment.start));
  if(!Number.isInteger(state.revision) || state.revision<0)invalid();
  if(state.baseline && (typeof state.baseline.ready!=="boolean" || state.baseline.markedAt!==undefined && !date(state.baseline.markedAt)))invalid();
  for(const topic of state.topics || [])if(!topic || !string(topic.title) || !topic.title.trim() || !string(topic.description) || !date(topic.createdAt))invalid();
  if(state.notion){
    const notion=state.notion;
    if(!Array.isArray(notion.selected) || typeof notion.syncOnOpen!=="boolean" || typeof notion.busy!=="boolean" || notion.selected.some(selection=>!selection || !/^[a-f0-9]{32}$/i.test(selection.id) || !["page","data_source","database"].includes(selection.type)) || new Set(notion.selected.map(selection=>selection.id)).size!==notion.selected.length)invalid();
    for(const field of [notion.lastAttempt,notion.lastSuccess])if(field!==undefined && !date(field))invalid();
    if(notion.error!==undefined && !string(notion.error))invalid();
    if(notion.summary && [notion.summary.imported,notion.summary.updated,notion.summary.unchanged,notion.summary.excluded].some(n=>!Number.isInteger(n) || n<0))invalid();
  }
  if(state.preferences.sections.some(section=>!homeSections.includes(section)) || new Set(state.preferences.sections).size!==state.preferences.sections.length)invalid();
  const prefs=state.preferences;
  if(typeof prefs.title!=="string" || !["light","dark","system"].includes(prefs.theme) || !["wide","comfortable"].includes(prefs.width) || !["comfortable","compact"].includes(prefs.density) || !["shown","hidden"].includes(prefs.sidebar))invalid();
  const sourceIds=new Set(state.sources.map(s=>s?.id)),itemIds=new Set(state.items.map(i=>i?.id)),threadIds=new Set(state.threads.map(t=>t?.id));
  const endpoints=new Set([...sourceIds,...itemIds,...(state.topics || []).map(t=>t?.id)]);
  for(const source of state.sources){
    if(!source || typeof source.text!=="string" || typeof source.title!=="string" || typeof source.digest!=="string" || !["journal","note"].includes(source.type) || !["historical","current","notion"].includes(source.origin) || !["saved","transcribing","analyzing","ready","failed","needs-transcript"].includes(source.status) || !Array.isArray(source.segments) || source.segments.some(segment=>typeof segment.text!=="string" || !Number.isFinite(segment.start) || segment.start<0) || source.threadId && !threadIds.has(source.threadId))invalid();
    if(!date(source.createdAt) || !segments(source.segments) || source.batchId && !state.batches.some(batch=>batch?.id===source.batchId) || source.promptedBy && !sourceIds.has(source.promptedBy))invalid();
    if(source.sourceVersion!==undefined && (!Number.isInteger(source.sourceVersion) || source.sourceVersion<1))invalid();
    if(source.versions!==undefined && (!Array.isArray(source.versions) || source.versions.some(version=>!version || !string(version.text) || !string(version.digest) || !segments(version.segments) || !date(version.at) || !Number.isInteger(version.version) || version.version<1 || version.version>=(source.sourceVersion || 1)) || new Set(source.versions.map(version=>version.version)).size!==source.versions.length))invalid();
  }
  for(const item of state.items){
    if(!item || ![...kinds,"context"].includes(item.kind) || typeof item.title!=="string" || !item.title.trim() || typeof item.description!=="string" || typeof item.quote!=="string" || !["confirmed","suggested","dismissed"].includes(item.status) || !["Now","Next","Later"].includes(item.lane) || !Array.isArray(item.history) || typeof item.done!=="boolean" || typeof item.hidden!=="boolean" || item.sourceId && !sourceIds.has(item.sourceId))invalid();
    if(item.parentId || item.kind==="task" && item.status==="confirmed"){
      const parent=state.items.find(p=>p.id===item.parentId);
      if(!parent || !["project","idea"].includes(parent.kind) || parent.status!=="confirmed")invalid();
      const visited=new Set([item.id]);let ancestor=parent;
      while(ancestor){if(visited.has(ancestor.id))invalid();visited.add(ancestor.id);const ancestorId=ancestor.parentId;ancestor=state.items.find(p=>p.id===ancestorId)!;}
    }
    if(!date(item.createdAt) || !string(item.topic) || item.history.some(entry=>!entry || !string(entry.title) || !string(entry.description) || !date(entry.at)))invalid();
    if(item.proposedTopics!==undefined && (!Array.isArray(item.proposedTopics) || item.proposedTopics.some(topic=>!topic || !string(topic.title) || !topic.title.trim() || !string(topic.description))))invalid();
    if(item.topicPlacementReason!==undefined && !string(item.topicPlacementReason))invalid();
    if(![item.topicIds,item.goalIds,item.directionIds].every(stringIds))invalid();
    if(item.topicIds?.some(id=>!state.topics?.some(t=>t.id===id)) || item.goalIds?.some(id=>!state.items.some(i=>i.id===id && i.kind==="goal" && i.status==="confirmed" && !i.hidden && (i.directionType || "goal")==="goal")) || item.directionIds?.some(id=>!state.items.some(i=>i.id===id && i.kind==="goal" && i.status==="confirmed" && !i.hidden)))invalid();
    if(item.nextTaskId && !state.items.some(task=>task.id===item.nextTaskId && task.kind==="task" && task.status==="confirmed" && task.parentId===item.id && !task.done))invalid();
    if(item.sourceVersion!==undefined && (!item.sourceId || !Number.isInteger(item.sourceVersion) || !state.sources.some(source=>source.id===item.sourceId && (item.sourceVersion===(source.sourceVersion || 1) || source.versions?.some(version=>version.version===item.sourceVersion)))))invalid();
  }
  for(const link of state.links){
    if(!link || !endpoints.has(link.from) || !endpoints.has(link.to) || link.from===link.to || typeof link.label!=="string" || typeof link.reason!=="string" || !string(link.fromQuote) || !string(link.toQuote) || !["suggested","confirmed","irrelevant"].includes(link.status) || !Array.isArray(link.comments) || link.comments.some(comment=>!comment || !string(comment.text) || !date(comment.at)))invalid();
    if(link.history!==undefined && (!Array.isArray(link.history) || link.history.some(entry=>!entry || !string(entry.label) || !string(entry.reason) || !["suggested","confirmed","irrelevant"].includes(entry.status) || !date(entry.at))))invalid();
    for(const [endpoint,version] of [[link.from,link.fromVersion],[link.to,link.toVersion]] as const){
      if(version===undefined)continue;
      const source=endpointSource(state,endpoint),item=state.items.find(item=>item.id===endpoint);
      if(!Number.isInteger(version) || version<1 || (source?!((source.sourceVersion || 1)===version || source.versions?.some(snapshot=>snapshot.version===version)):!item || version>item.history.length+1))invalid();
    }
  }
  for(const thread of state.threads)if(!thread || !["reflecting","finished"].includes(thread.status) || typeof thread.title!=="string" || !date(thread.createdAt) || thread.busy!==undefined && typeof thread.busy!=="boolean")invalid();
  for(const batch of state.batches)if(!batch || !string(batch.title) || !date(batch.createdAt) || !Array.isArray(batch.sourceIds) || batch.sourceIds.some(id=>!sourceIds.has(id)))invalid();
  for(const recreation of state.recreations || [])if(!recreation || !state.items.some(i=>i.id===recreation.momentId && i.kind==="happy") || !["generating","ready","failed"].includes(recreation.status) || !string(recreation.scenario) || !string(recreation.prompt) || !date(recreation.createdAt) || recreation.status==="ready" && (!string(recreation.file) || !string(recreation.mimeType)))invalid();
  const ids=new Set<string>();
  for(const entry of [...state.sources,...state.items,...state.links,...state.threads,...state.batches,...state.topics || [],...state.recreations || []]){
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
  if(store.read().revision!==current.revision)throw new InputError("The workspace changed during restore. Your new saved changes are preserved.",409);
  for(const [path,bytes] of decoded){
    try{await writeFile(join(store.directory,path),bytes,{flag:"wx"});}
    catch(error){
      if((error as NodeJS.ErrnoException).code!=="EEXIST")throw error;
      if(digest(new Uint8Array(await Bun.file(join(store.directory,path)).arrayBuffer()))!==digest(bytes))throw new InputError("A restore file conflicts with an existing original. The workspace is preserved.",409);
    }
  }
  for(const source of state.sources)if(["saved","transcribing","analyzing"].includes(source.status)){source.status="failed";source.error="Backup processing was interrupted. Retry this saved source.";}
  for(const thread of state.threads)if(thread.busy){thread.busy=false;thread.error="Finish reflection again to retry.";}
  for(const recreation of state.recreations || [])if(recreation.status==="generating"){recreation.status="failed";recreation.error="Retry image generation.";}
  store.update(s=>{
    if(s.revision!==current.revision)throw new InputError("The workspace changed during restore. Your new saved changes are preserved; restore into an empty workspace after changes finish.",409);
    // The backup's revision describes its old workspace, never this active one.
    Object.assign(s,state,{revision:current.revision});
  });
  return {restored:true,sources:state.sources.length,originals:decoded.size};
}
