import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApplication } from "./server";
import type { Providers } from "./providers";

const offline: Providers = {configured:false, analyze:async()=>({items:[],links:[]}), transcribe:async()=>{throw new Error("offline")}};
const applications: ReturnType<typeof createApplication>[] = [];
const directories: string[] = [];
function setup(options: any = {}) {
  const directory = mkdtempSync(join(tmpdir(), "action-runtime-"));
  directories.push(directory);
  const app = createApplication(directory, offline, options);
  applications.push(app);
  return app;
}
async function api(app: ReturnType<typeof setup>, path: string, method="GET", body?: unknown) {
  const response = await app.fetch(new Request("http://127.0.0.1:3011/api/"+path, {method,headers:{"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)}));
  return {status:response.status,body:await response.json()};
}
afterEach(async()=>{
  for(const app of applications) {await app.app.idle(); app.store.close();}
  for(const directory of directories) rmSync(directory,{recursive:true,force:true});
  applications.length=0; directories.length=0;
});
test("a confirmed happy moment retains its original when recreation fails and can retry with corrected scenario",async()=>{
  let fail=true;
  const app=setup({images:{configured:true,generate:async()=>{if(fail)throw new Error("secret provider token");return {bytes:Buffer.from("tiny fixture image"),mimeType:"image/png"};}}});
  const moment=(await api(app,"items","POST",{kind:"happy",title:"Orchard sunrise",description:"A morning in the orchard"})).body;
  const generated=await api(app,`moments/${moment.id}/recreate`,"POST",{scenario:"A quiet sunrise over an orchard"});
  expect(generated.status).toBe(202);
  await app.app.idle();
  let workspace=(await api(app,"workspace")).body;
  expect(workspace.recreations[0].status).toBe("failed");
  expect(JSON.stringify(workspace)).not.toContain("secret provider token");
  expect(workspace.items.find((i:any)=>i.id===moment.id).description).toBe("A morning in the orchard");
  fail=false;
  await api(app,`moments/${moment.id}/recreate`,"POST",{scenario:"A warm sunrise and trees, an AI recreation"});
  await app.app.idle();
  workspace=(await api(app,"workspace")).body;
  const ready=workspace.recreations.find((r:any)=>r.status==="ready");
  expect(ready.momentId).toBe(moment.id);
  expect(ready.scenario).toBe("A warm sunrise and trees, an AI recreation");
  const image=await app.fetch(new Request(`http://127.0.0.1:3011/api/recreations/${ready.id}/image`));
  expect(await image.text()).toBe("tiny fixture image");
  expect((await api(app,"items","POST",{kind:"achievement",title:"Harvest completed"})).status).toBe(201);
  expect(workspace.items.length).toBe(1);
});

test("a complete backup restores decisions and original audio into an empty workspace, invalid or occupied restores preserve data",async()=>{
  const app=setup();
  const upload=new FormData();upload.set("mode","historical");upload.append("files",new File(["original audio bytes"],"orchard.wav",{type:"audio/wav"}));
  const saved=await app.fetch(new Request("http://127.0.0.1:3011/api/upload",{method:"POST",body:upload}));
  const source=(await saved.json() as any).sources[0];
  await app.app.idle();
  const project=(await api(app,"items","POST",{kind:"project",title:"Map orchard",lane:"Now"})).body;
  const backup=await api(app,"backup");
  expect(backup.status).toBe(200);
  expect(backup.body.format).toBe("project-action-complete-backup");
  const destination=setup();
  expect((await api(destination,"restore","POST",backup.body)).status).toBe(201);
  const restored=(await api(destination,"workspace")).body;
  expect(restored.items.find((i:any)=>i.id===project.id).lane).toBe("Now");
  const audio=await destination.fetch(new Request(`http://127.0.0.1:3011/api/sources/${source.id}/audio`));
  expect(await audio.text()).toBe("original audio bytes");
  expect((await api(destination,"restore","POST",backup.body)).status).toBe(409);
  const invalid=structuredClone(backup.body);invalid.files[0].data="broken";
  const empty=setup();
  expect((await api(empty,"restore","POST",invalid)).status).toBe(400);
  expect((await api(empty,"workspace")).body.items).toHaveLength(0);
});
test("restore rejects malformed records and missing originals before changing an empty workspace",async()=>{
 const app=setup();const project=(await api(app,"items","POST",{kind:"project",title:"Harvest"})).body;
 const backup=(await api(app,"backup")).body;
 const malformed=structuredClone(backup);malformed.workspace.items[0].kind="unknown-category";
 const empty=setup();
 expect((await api(empty,"restore","POST",malformed)).status).toBe(400);
 expect((await api(empty,"workspace")).body.items).toHaveLength(0);
 const dangling=structuredClone(backup);dangling.workspace.items[0].parentId="missing-parent";
 expect((await api(empty,"restore","POST",dangling)).status).toBe(400);
 expect((await api(app,"workspace")).body.items[0].id).toBe(project.id);
});
