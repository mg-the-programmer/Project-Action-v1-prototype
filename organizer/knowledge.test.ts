import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createApplication } from "./server";
const apps: ReturnType<typeof createApplication>[]=[];
const dirs:string[]=[];
function setup(){const dir=mkdtempSync(join(tmpdir(),"action-knowledge-"));dirs.push(dir);const app=createApplication(dir,{configured:false,analyze:async()=>({items:[],links:[]}),transcribe:async()=>({text:"",segments:[]})});apps.push(app);return app;}
async function api(app:ReturnType<typeof setup>,path:string,method="GET",body?:unknown){const response=await app.fetch(new Request("http://127.0.0.1:3011/api/"+path,{method,headers:{"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)}));return {status:response.status,body:await response.json()};}
afterEach(async()=>{for(const app of apps){await app.app.idle();app.store.close();}for(const dir of dirs)rmSync(dir,{recursive:true,force:true});apps.length=0;dirs.length=0;});
test("one direct personal example keeps event, meaning and lesson while linked to multiple editable topics",async()=>{
 const app=setup();
 const first=(await api(app,"topics","POST",{title:"Gardening"})).body;
 const second=(await api(app,"topics","POST",{title:"Persistence"})).body;
 const saved=await api(app,"items","POST",{kind:"example",title:"My first harvest",event:"I harvested three tomatoes",meaning:"Small steps mattered",lesson:"Continue watering",eventDate:"2024-07-12",topicIds:[first.id,second.id],reuseEligible:true});
 expect(saved.status).toBe(201);
 expect(saved.body.event).toBe("I harvested three tomatoes");
 expect(saved.body.topicIds).toEqual([first.id,second.id]);
 await api(app,`topics/${first.id}`,"PATCH",{title:"Growing food"});
 await api(app,`items/${saved.body.id}`,"PATCH",{topicIds:[second.id],hidden:true});
 const state=(await api(app,"workspace")).body;
 expect(state.items).toHaveLength(1);
 expect(state.items[0].topicIds).toEqual([second.id]);
 expect(state.topics[0].title).toBe("Growing food");
 expect((await api(app,`items/${saved.body.id}`,"PATCH",{topicIds:["missing"]})).status).toBe(400);
 expect((await api(app,"items","POST",{kind:"example",title:"Future date",eventDate:"not-a-date"})).status).toBe(400);
});
