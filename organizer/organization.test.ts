import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createApplication } from "./server";
const directories:string[]=[];const apps:ReturnType<typeof createApplication>[]=[];
function setup(){const dir=mkdtempSync(join(tmpdir(),"action-organization-"));directories.push(dir);const app=createApplication(dir,{configured:false,analyze:async()=>({items:[],links:[]}),transcribe:async()=>{throw new Error("unavailable");}});apps.push(app);return app;}
async function api(app:ReturnType<typeof setup>,path:string,method="GET",body?:unknown){const r=await app.fetch(new Request("http://127.0.0.1:3011/api/"+path,{method,headers:{"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)}));return {status:r.status,body:await r.json()};}
afterEach(async()=>{for(const app of apps){await app.app.idle();app.store.close();}for(const dir of directories)rmSync(dir,{recursive:true,force:true});directories.length=0;apps.length=0;});
test("a reviewed recall cue and direct clip keep supported timing; partial historical readiness does not prevent capture",async()=>{
 const app=setup();const batch=new FormData();batch.set("mode","historical");
 batch.append("files",new File([JSON.stringify({text:"The orchard was peaceful. I completed the first harvest.",segments:[{text:"The orchard was peaceful.",start:4},{text:"I completed the first harvest.",start:14}]})],"history.json"));
 batch.append("files",new File(["audio"],"failed.wav",{type:"audio/wav"}));
 await app.fetch(new Request("http://127.0.0.1:3011/api/upload",{method:"POST",body:batch}));await app.app.idle();
 const state=(await api(app,"workspace")).body;const source=state.sources.find((s:any)=>s.fileName==="history.json");
 const cue=await api(app,"items","POST",{kind:"cue",title:"The first harvest",sourceId:source.id,quote:"I completed the first harvest."});
 expect(cue.status).toBe(201);expect(cue.body.start).toBe(14);
 const clip=await api(app,"items","POST",{kind:"example",title:"The first harvest",sourceId:source.id,quote:"I completed the first harvest."});
 expect(clip.body.start).toBe(14);
 const coverage=await api(app,"baseline");expect(coverage.body.indexed).toBe(1);expect(coverage.body.failed).toBe(1);
 expect((await api(app,"baseline","PATCH",{ready:true})).body.ready).toBe(true);
 expect((await api(app,"threads","POST",{title:"New reflection with partial history"})).status).toBe(201);
});
