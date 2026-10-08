import {expect,test} from "bun:test";
import {mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {startApplication} from "./server";
test("a local address conflict leaves a running workspace untouched and restart preserves saved work",async()=>{
 const directory=mkdtempSync(join(tmpdir(),"action-startup-"));
 const providers={configured:false,analyze:async()=>({items:[],links:[]}),transcribe:async()=>({text:"",segments:[]})};
 let running=startApplication({directory,port:0,providers});
 try{
  const saved=await fetch(new URL("/api/items",running.server.url),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"project",title:"Plant orchard"})});
  const project=await saved.json() as any;
  const before=await (await fetch(new URL("/api/workspace",running.server.url))).json() as any;
  expect(()=>startApplication({directory,port:running.server.port!,providers})).toThrow("local address is already in use");
  const after=await (await fetch(new URL("/api/workspace",running.server.url))).json() as any;
  expect(after.revision).toBe(before.revision);
  const foreign=await fetch(new URL("/api/items",running.server.url),{method:"POST",headers:{Origin:"https://unrelated.example","Content-Type":"application/json"},body:JSON.stringify({kind:"idea",title:"Untrusted"})});
  expect(foreign.status).toBe(403);
  running.server.stop(true);await running.application.app.idle();running.application.store.close();
  running=startApplication({directory,port:0,providers});
  const restarted=await (await fetch(new URL("/api/workspace",running.server.url))).json() as any;
  expect(restarted.items.find((i:any)=>i.id===project.id).title).toBe("Plant orchard");
 }finally{running.server.stop(true);await running.application.app.idle();running.application.store.close();rmSync(directory,{recursive:true,force:true});}
});
