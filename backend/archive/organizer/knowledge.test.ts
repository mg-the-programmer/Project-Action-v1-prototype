import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createApplication } from "./server";
const apps: ReturnType<typeof createApplication>[]=[];
const dirs:string[]=[];
function setup(options:any={}){const dir=mkdtempSync(join(tmpdir(),"action-knowledge-"));dirs.push(dir);const app=createApplication(dir,{configured:false,analyze:async()=>({items:[],links:[]}),transcribe:async()=>({text:"",segments:[]})},options);apps.push(app);return app;}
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
test("Ask and portable memory exclude hidden source passages while retaining a relevant learning from the same source",async()=>{
 const app=setup();
 const upload=new FormData();upload.set("mode","historical");upload.append("files",new File(["The private orchard picnic.\nWatering plants daily improved the tomato harvest."],"garden.txt"));
 const response=await app.fetch(new Request("http://127.0.0.1:3011/api/upload",{method:"POST",body:upload}));
 const source=(await response.json() as any).sources[0];await app.app.idle();
 const example=(await api(app,"items","POST",{kind:"example",title:"Private orchard picnic",sourceId:source.id,quote:"The private orchard picnic."})).body;
 const learning=(await api(app,"items","POST",{kind:"learning",title:"Watering tomatoes",description:"Water daily",sourceId:source.id,quote:"Watering plants daily improved the tomato harvest."})).body;
 await api(app,`items/${example.id}`,"PATCH",{hidden:true});
 const context=await api(app,"context?query=orchard%20tomato%20watering");
 expect(context.status).toBe(200);
 expect(context.body.items.map((i:any)=>i.id)).toContain(learning.id);
 expect(JSON.stringify(context.body)).not.toContain("The private orchard picnic.");
 const answer=await api(app,"ask","POST",{question:"How can I improve watering tomatoes in my orchard?"});
 expect(answer.status).toBe(200);
 expect(answer.body.noPersonalExample).toBe(true);
 expect(answer.body.citations.map((c:any)=>c.itemId)).toContain(learning.id);
 await api(app,`items/${example.id}`,"PATCH",{hidden:false});
 expect((await api(app,"context?query=orchard%20picnic")).body.items.map((i:any)=>i.id)).toContain(example.id);
});
test("semantic recall considers more than eight sources and excludes a hidden example without rejecting remaining evidence",async()=>{
 const dir=mkdtempSync(join(tmpdir(),"action-semantic-"));dirs.push(dir);
 const providers={configured:true,transcribe:async()=>({text:"",segments:[]}),analyze:async(sources:any[],context:any[],_items:any[],mode:string)=>({items:[],links:mode==="recall" && context.length?[{from:sources[0].id,to:context[0].id,label:"Developing a gardening lesson",reason:"Remember your tomato watering lesson?",fromQuote:sources[0].text,toQuote:"Watering plants daily improved the tomato harvest."}]:[]})};
 const app=createApplication(dir,providers,{memory:{configured:true,rank:async(_query,candidates)=>candidates.filter(c=>c.text.includes("tomato harvest")).map(c=>({id:c.id,score:0.9}))}});apps.push(app);
 for(let n=0;n<12;n++){
  const upload=new FormData();upload.set("mode","historical");upload.append("files",new File([n===0?"The private orchard picnic.\nWatering plants daily improved the tomato harvest.":`Unrelated telescope observation ${n}.`],`history-${n}.txt`));
  await app.fetch(new Request("http://127.0.0.1:3011/api/upload",{method:"POST",body:upload}));
 }
 await app.app.idle();
 const older=(await api(app,"workspace")).body.sources[0];
 const example=(await api(app,"items","POST",{kind:"example",title:"Private picnic",sourceId:older.id,quote:"The private orchard picnic."})).body;
 await api(app,`items/${example.id}`,"PATCH",{reuseEligible:false});
 const thread=(await api(app,"threads","POST",{title:"Tamil gardening reflection"})).body;
 const current=new FormData();current.set("mode","current");current.set("threadId",thread.id);current.set("text","தினமும் செடிகளுக்கு தண்ணீர் ஊற்றுவது நல்லது.");
 const saved=await app.fetch(new Request("http://127.0.0.1:3011/api/upload",{method:"POST",body:current}));
 const source=(await saved.json() as any).sources[0];await app.app.idle();
 const state=(await api(app,"workspace")).body;
 expect(state.sources.find((s:any)=>s.id===source.id).status).toBe("ready");
 expect(state.links[0].to).toBe(older.id);
 expect(state.links[0].toQuote).toBe("Watering plants daily improved the tomato harvest.");
 expect((await api(app,"context?query=watering")).body.coverage.method).toBe("semantic memory");
});
test("example reuse exclusions respect original whitespace and do not leak through a learning quoting the same passage",async()=>{
 const app=setup();const upload=new FormData();upload.set("mode","historical");upload.append("files",new File(["The private\norchard picnic.\nWatering daily helped."],"private.txt"));
 const source=(await (await app.fetch(new Request("http://127.0.0.1:3011/api/upload",{method:"POST",body:upload}))).json() as any).sources[0];await app.app.idle();
 const example=(await api(app,"items","POST",{kind:"example",title:"Private picnic",sourceId:source.id,quote:"The private orchard picnic."})).body;
 await api(app,"items","POST",{kind:"learning",title:"Picnic memory",sourceId:source.id,quote:"The private orchard picnic."});
 await api(app,`items/${example.id}`,"PATCH",{hidden:true});
 const context=(await api(app,"context?query=orchard%20picnic%20watering")).body;
 expect(context.items).toHaveLength(0);
 expect(JSON.stringify(context).replace(/\\n/g," ")).not.toContain("The private orchard picnic.");
});
