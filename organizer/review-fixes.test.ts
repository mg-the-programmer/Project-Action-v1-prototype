import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createApplication } from "./server";
import { ConfiguredMemory, type MemoryProvider } from "./memory";
import type { Providers } from "./providers";

const providers: Providers = { configured: true, analyze: async () => ({ items: [], links: [] }), transcribe: async () => ({ text: "", segments: [] }) };
const apps: ReturnType<typeof createApplication>[] = [], directories: string[] = [];
function setup(memory?: MemoryProvider,analysis:Providers=providers) {
  const directory = mkdtempSync(join(tmpdir(), "organizer-review-fixes-")); directories.push(directory);
  const app = createApplication(directory, analysis, { memory }); apps.push(app); return app;
}
async function api(app: ReturnType<typeof setup>, path: string, method = "GET", body?: unknown) {
  const response = await app.fetch(new Request("http://127.0.0.1:3011/api/" + path, { method, body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body), headers: body instanceof FormData ? undefined : { "Content-Type": "application/json" } }));
  return { status: response.status, body: await response.json() };
}
afterEach(async () => {
  for (const app of apps) { await app.app.idle(); app.store.close(); } apps.length = 0;
  for (const directory of directories) { if (!resolve(directory).startsWith(join(tmpdir(), "organizer-review-fixes-"))) throw new Error("Unsafe fixture path"); rmSync(directory, { recursive: true, force: true }); } directories.length = 0;
});

test("word timestamps omit hidden passage overlaps without removing repeated words from an unrelated cue",async()=>{
  const secret="I lost my wallet at the orchard.",useful="I found my wallet while watering at the orchard.";
  const secretWords=secret.split(" "),usefulWords=useful.split(" ");
  const segments=[...secretWords.map((text,index)=>({text,start:index,end:index+0.5})),{text:"unalignable provider token",start:8,end:9},...usefulWords.map((text,index)=>({text,start:20+index,end:20+index+0.5}))];
  let proposeCue=false;
  const app=setup({configured:true,rank:async(_,candidates)=>candidates.map(candidate=>({id:candidate.id,score:1}))},{...providers,analyze:async(sources)=>({items:proposeCue?[{kind:"cue",title:"Watering at the orchard",description:"A useful separate passage",sourceId:sources[0].id,quote:useful}]:[],links:[]})});
  const form=new FormData();form.set("mode","historical");form.append("files",new File([JSON.stringify({text:secret+"\n"+useful,segments})],"word-timing.json"));
  const source=(await api(app,"upload","POST",form)).body.sources[0];await app.app.idle();
  const example=(await api(app,"items","POST",{kind:"example",title:"Private wallet event",sourceId:source.id,quote:secret})).body;await api(app,`items/${example.id}`,"PATCH",{hidden:true});
  const context=(await api(app,"context?query=watering")).body,portable=JSON.parse(JSON.stringify(context));
  expect(portable.sources[0].segments.map((segment:any)=>segment.text)).toEqual(usefulWords);expect(portable.sources[0].segments[0].start).toBe(20);expect(portable.sources[0].text).not.toContain(secret);
  proposeCue=true;await api(app,`sources/${source.id}/retry`,"POST");await app.app.idle();
  const state=(await api(app,"workspace")).body;expect(state.items.find((item:any)=>item.kind==="cue").start).toBe(20);
  expect((await api(app,`sources/${source.id}`)).body.segments).toEqual(segments);
});

test("a rejected pinned source event leaves another achievement from the same note eligible",async()=>{
  let enabled=false,sourceTarget="";
  const analysis:Providers={...providers,analyze:async(sources,_context,items,mode)=>({items:[],links:mode!=="recall"?[]:enabled?items.filter(item=>item.kind==="achievement").map(item=>({from:sources[0].id,to:item.id,label:"Earlier completion",reason:"Revisit this event if helpful",fromQuote:sources[0].text,toQuote:item.quote})):sourceTarget?[{from:sources[0].id,to:sourceTarget,label:"Earlier map",reason:"Revisit the map if helpful",fromQuote:sources[0].text,toQuote:"I shared my map with three growers."}]:[]})};
  const app=setup({configured:true,rank:async(_,candidates)=>candidates.map(candidate=>({id:candidate.id,score:1}))},analysis);
  const note=async(text:string)=>{const form=new FormData();form.set("mode","historical");form.append("files",new File([text],"Events aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.md"));const saved=(await api(app,"upload","POST",form)).body.sources[0];await app.app.idle();return saved;};
  const firstEvent="I shared my map with three growers.",secondEvent="I completed my first marathon.",source=await note(`# Events\n\n${firstEvent}\n${secondEvent}`);
  const first=(await api(app,"items","POST",{kind:"achievement",title:"Orchard map",sourceId:source.id,quote:firstEvent})).body;
  const second=(await api(app,"items","POST",{kind:"achievement",title:"First marathon",sourceId:source.id,quote:secondEvent})).body;
  const reflect=async(text:string)=>{const thread=(await api(app,"threads","POST",{title:"Current feeling"})).body;const form=new FormData();form.set("mode","current");form.set("threadId",thread.id);form.set("text",text);const journal=(await api(app,"upload","POST",form)).body.sources[0];await app.app.idle();return journal;};
  sourceTarget=source.id;await reflect("I feel I never finish anything.");
  const rejected=(await api(app,"workspace")).body.links[0];
  await api(app,`links/${rejected.id}`,"PATCH",{status:"irrelevant",comment:"Do not use the map event as encouragement."});
  await note("# Events\n\nI later helped organize a shorter race.");enabled=true;
  await reflect("I feel stuck finishing useful things today.");
  const state=(await api(app,"workspace")).body;expect(state.links).toHaveLength(2);expect(state.links.some((link:any)=>link.to===first.id)).toBe(false);expect(state.links[1].to).toBe(second.id);expect(state.links[0].toVersion).toBe(1);
});

test("retry masks excluded current and historical passages in retrieval, analysis and feedback while retaining useful text",async()=>{
  for(const mode of ["historical","current"]){
    const ranked:any[]=[],analyzed:any[]=[];
    const analysis:Providers={...providers,analyze:async(...args)=>{analyzed.push(args);return {items:[],links:[]};}};
    const app=setup({configured:true,rank:async(query,candidates)=>{ranked.push({query,candidates});return candidates.map(candidate=>({id:candidate.id,score:1}));}},analysis);
    const earlier=new FormData();earlier.set("mode","historical");earlier.set("text","Watering seedlings helped last week.");const older=(await api(app,"upload","POST",earlier)).body.sources[0];await app.app.idle();
    const thread=mode==="current"?(await api(app,"threads","POST",{title:"Current garden reflection"})).body:undefined;
    const phrase="I lost my wallet at the orchard.",form=new FormData();form.set("mode",mode);form.set("text",phrase+"\nWatering daily helped the garden.");if(thread)form.set("threadId",thread.id);
    const source=(await api(app,"upload","POST",form)).body.sources[0];await app.app.idle();if(thread)await api(app,`threads/${thread.id}/finish`,"POST",{manual:true});
    const example=(await api(app,"items","POST",{kind:"example",title:"Private event",sourceId:source.id,quote:phrase})).body;
    await api(app,`items/${example.id}`,"PATCH",{reuseEligible:false});
    const link=(await api(app,"links","POST",{from:source.id,to:older.id,label:phrase,reason:phrase})).body;
    await api(app,`links/${link.id}`,"PATCH",{status:"irrelevant",comment:phrase});ranked.length=0;analyzed.length=0;
    await api(app,`sources/${source.id}/retry`,"POST");await app.app.idle();
    expect(JSON.stringify(ranked)).not.toContain(phrase);expect(JSON.stringify(analyzed)).not.toContain(phrase);expect(JSON.stringify(analyzed)).toContain("Watering daily helped the garden.");
    const original=(await api(app,`sources/${source.id}`)).body;expect(original.status).toBe("ready");expect(original.text).toContain(phrase);expect((await api(app,"workspace")).body.links.find((entry:any)=>entry.id===link.id).comments[0].text).toBe(phrase);
  }
});

test("hidden source headings and filename metadata stay local and never enter assistance candidates",async()=>{
  const ranked:any[]=[];
  const app=setup({configured:true,rank:async(query,candidates)=>{ranked.push({query,candidates});return candidates.map(candidate=>({id:candidate.id,score:1}));}});
  const phrase="I lost my wallet at the orchard.",form=new FormData();form.set("mode","historical");form.append("files",new File([`# ${phrase}\n\nWatering daily helped the garden.`],`${phrase}.md`));
  const source=(await api(app,"upload","POST",form)).body.sources[0];await app.app.idle();
  const example=(await api(app,"items","POST",{kind:"example",title:"Private orchard memory",sourceId:source.id,quote:`# ${phrase}`})).body;
  await api(app,`items/${example.id}`,"PATCH",{hidden:true});ranked.length=0;
  const context=(await api(app,"context?query=watering")).body;
  expect(JSON.stringify(context)).not.toContain(phrase);expect(JSON.stringify(ranked)).not.toContain(phrase);
  expect(context.sources[0].fileName).toBeUndefined();expect(context.sources[0].identityWarning).toBeUndefined();
  const original=(await api(app,`sources/${source.id}`)).body;expect(original.title).toBe(phrase);expect(original.fileName).toBe(`${phrase}.md`);expect(original.text).toContain(phrase);
});

test("rejected achievement encouragement survives owner edits and restart until its reminder is restored",async()=>{
  let achievementId="";
  const memory:MemoryProvider={configured:true,rank:async(_,candidates)=>candidates.filter(candidate=>candidate.id===achievementId).map(candidate=>({id:candidate.id,score:1}))};
  const analysis:Providers={...providers,analyze:async(sources,_context,items,mode)=>({items:[],links:mode==="recall"?items.filter(item=>item.kind==="achievement").map(item=>({from:sources[0].id,to:item.id,label:"Earlier completion",reason:"Revisit this event if helpful",fromQuote:sources[0].text,toQuote:item.event})):[]})};
  let app=setup(memory,analysis);
  const achievement=(await api(app,"items","POST",{kind:"achievement",title:"Orchard map",event:"I shared my map with three growers."})).body;achievementId=achievement.id;
  const reflect=async(text:string)=>{const thread=(await api(app,"threads","POST",{title:"Current feeling"})).body;const form=new FormData();form.set("mode","current");form.set("threadId",thread.id);form.set("text",text);await api(app,"upload","POST",form);await app.app.idle();};
  await reflect("I never finish anything today.");
  const reminder=(await api(app,"workspace")).body.links[0];
  await api(app,`links/${reminder.id}`,"PATCH",{status:"irrelevant",comment:"Please stop using this event as encouragement."});
  await api(app,`items/${achievement.id}`,"PATCH",{event:"I shared my map with four growers."});
  const directory=app.store.directory;app.store.close();apps.splice(apps.indexOf(app),1);app=createApplication(directory,analysis,{memory});apps.push(app);
  await reflect("I feel unable to finish useful work again.");
  expect((await api(app,"workspace")).body.links).toHaveLength(1);
  const distinct=(await api(app,"items","POST",{kind:"achievement",title:"Another finished garden plan",event:"I finished a new garden plan."})).body;
  achievementId=distinct.id;await reflect("I am worried about finishing the garden plan.");
  expect((await api(app,"workspace")).body.links[1].to).toBe(distinct.id);achievementId=achievement.id;
  await api(app,`links/${reminder.id}`,"PATCH",{status:"suggested",comment:"I would like to revisit this event."});
  await reflect("I feel stuck finishing another map.");
  const restored=(await api(app,"workspace")).body;expect(restored.links).toHaveLength(3);expect(restored.links[0].comments).toHaveLength(2);expect(restored.links[2].toQuote).toBe("I shared my map with four growers.");
});

test("concurrent distinct restores keep the first committed workspace and advance the active revision",async()=>{
  const target=setup(),before=(await api(target,"workspace")).body.revision;
  const backups=[];
  for(const title of ["First restoration thought","Second restoration thought"]){
    const fixture=setup();await api(fixture,"items","POST",{kind:"idea",title});
    const backup=(await api(fixture,"backup")).body;backup.workspace.revision=before-1;
    const bytes=Buffer.from(title),digest=new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
    backup.files=[{path:`originals/${backups.length}-restore.txt`,data:bytes.toString("base64"),digest}];backups.push(backup);
  }
  const results=await Promise.all(backups.map(backup=>api(target,"restore","POST",backup)));
  expect(results.map(result=>result.status).sort()).toEqual([201,409]);
  const winner=results.findIndex(result=>result.status===201),state=(await api(target,"workspace")).body;
  expect(state.revision).toBe(before+1);expect(state.items.map((item:any)=>item.title)).toEqual([backups[winner].workspace.items[0].title]);
});

test("backup rejects malformed nested records and nonexistent evidence versions",async()=>{
  const app=setup(),project=(await api(app,"items","POST",{kind:"project",title:"Orchard plan"})).body,topic=(await api(app,"topics","POST",{title:"Gardening"})).body;
  const link=(await api(app,"links","POST",{from:project.id,to:topic.id,label:"Applies learning"})).body;
  const valid=(await api(app,"backup")).body;
  const variants=[
    {...valid.workspace,links:[{...link,comments:[null]}]},
    {...valid.workspace,links:[{...link,fromVersion:99}]},
    {...valid.workspace,items:[{...project,topicIds:"missing"}]},
    {...valid.workspace,items:[{...project,proposedTopics:[{title:null,description:null}]}]},
  ];
  for(const workspace of variants){const target=setup();expect((await api(target,"restore","POST",{...valid,workspace})).status).toBe(400);expect((await api(target,"workspace")).body.items).toHaveLength(0);}
  const target=setup();expect((await api(target,"restore","POST",valid)).status).toBe(201);
});

test("AI learning placement receives the topic catalog and proposes correctable existing and new topics",async()=>{
  let suppliedCatalog:any[]=[];
  const analysis:Providers={...providers,analyze:async(sources,_context,_items,_mode,_feedback,catalog)=>{
    suppliedCatalog=catalog || [];
    return {items:[{kind:"learning",title:"Water regularly",description:"Keep a daily watering habit",sourceId:sources[0].id,quote:sources[0].text,topic:"Gardening",topicIds:suppliedCatalog.map(topic=>topic.id),proposedTopics:[{title:"Consistency",description:"Steady habits over time"}],topicPlacementReason:"The saved Gardening topic fits this practical lesson; Consistency captures the habit."}],links:[]};
  }};
  const app=setup(undefined,analysis), gardening=(await api(app,"topics","POST",{title:"Gardening",description:"Growing plants"})).body;
  const form=new FormData();form.set("mode","historical");form.set("text","Watering daily helped the tomato garden.");await api(app,"upload","POST",form);await app.app.idle();
  const state=(await api(app,"workspace")).body,proposal=state.items[0];
  expect(suppliedCatalog[0].id).toBe(gardening.id);expect(proposal.topicIds).toEqual([gardening.id]);expect(proposal.topicPlacementReason).toContain("Gardening");expect(proposal.proposedTopics[0].title).toBe("Consistency");expect(state.topics).toHaveLength(1);
  const accepted=await api(app,`items/${proposal.id}`,"PATCH",{status:"confirmed",topicIds:[gardening.id],newTopicTitles:["Consistency"]});expect(accepted.status).toBe(200);
  const final=(await api(app,"workspace")).body;expect(final.topics).toHaveLength(2);expect(accepted.body.topicIds).toEqual([gardening.id,final.topics[1].id]);
});

test("ongoing reflection exposes semantic recall degradation without failing saved journals",async()=>{
 const app=setup({configured:true,rank:async()=>{throw new Error("private upstream failure");}});
 const prior=new FormData();prior.set("mode","historical");prior.set("text","Watering helped my tomato garden.");await api(app,"upload","POST",prior);await app.app.idle();
 const thread=(await api(app,"threads","POST",{title:"Garden reflection"})).body;
 const current=new FormData();current.set("mode","current");current.set("threadId",thread.id);current.set("text","Watering the garden today.");
 const source=(await api(app,"upload","POST",current)).body.sources[0];await app.app.idle();
 const saved=(await api(app,"workspace")).body.sources.find((entry:any)=>entry.id===source.id);
 expect(saved.status).toBe("ready");expect(saved.memoryCoverage.method).toBe("word matches");expect(saved.memoryCoverage.error).toContain("Cross-language coverage may be incomplete");expect(JSON.stringify(saved)).not.toContain("private upstream failure");
});

test("configured multilingual recall ranks faithful Tamil query matches without forcing unrelated anecdotes",async()=>{
  const transport:ConstructorParameters<typeof ConfiguredMemory>[0]=async(input,init)=>{
    const body=JSON.parse(String(init?.body));
    if(String(input).endsWith("/chat/completions"))return Response.json({choices:[{message:{content:JSON.stringify({queries:["I feel anxious about a presentation.","விளக்கக்காட்சி பற்றி பதற்றமாக உணர்கிறேன்."]})}}]});
    const vector=(text:string)=>text.includes("விளக்கக்காட்சி")?[0,1,0]:text.includes("Cooking")?[0.22,0,0.975]:[1,0,0];
    return Response.json({data:body.input.map((text:string,index:number)=>({index,embedding:vector(text)}))});
  };
  const app=setup(new ConfiguredMemory(transport,true));
  const presentation=(await api(app,"items","POST",{kind:"example",title:"விளக்கக்காட்சி",event:"நான் விளக்கக்காட்சி வழங்கினேன்."})).body;
  const cooking=(await api(app,"items","POST",{kind:"example",title:"Cooking",event:"I cooked dinner."})).body;
  const context=(await api(app,"context?query="+encodeURIComponent("I feel anxious about a presentation."))).body;
  expect(context.coverage.method).toBe("semantic memory");expect(context.items.map((item:any)=>item.id)).toContain(presentation.id);expect(context.items.map((item:any)=>item.id)).not.toContain(cooking.id);
});

test("duplicate recordings reject newly supplied transcript material before any batch saves",async()=>{
  const app=setup();
  const upload=(companion?:string,typed?:string,other=false)=>{const form=new FormData();form.set("mode","historical");if(other)form.append("files",new File(["New unrelated journal."],"new.txt"));form.append("files",new File(["same-audio-fixture"],"recording.wav"));if(companion)form.append("files",new File([companion],"recording.txt"));if(typed)form.set("text",typed);return form;};
  const first=(await api(app,"upload","POST",upload("Original supplied words."))).body.sources[0];await app.app.idle();
  expect((await api(app,"upload","POST",upload("Changed supplied words.",undefined,true))).status).toBe(409);
  expect((await api(app,"upload","POST",upload(undefined,"Changed typed words."))).status).toBe(409);
  const duplicate=await api(app,"upload","POST",upload("Original supplied words."));expect(duplicate.status).toBe(201);expect(duplicate.body.duplicates).toBe(1);
  const state=(await api(app,"workspace")).body;expect(state.sources).toHaveLength(1);expect(state.sources[0].text).toBe("Original supplied words.");
  const bare=setup();await api(bare,"upload","POST",upload());await bare.app.idle();
  const supplied=await api(bare,"upload","POST",upload("First transcript for the failed original."));expect(supplied.status).toBe(409);expect(supplied.body.detail).toContain("existing recording");
});

test("malformed optional backup records and dangling identities reject before restore changes",async()=>{
  const source=setup(); await api(source,"topics","POST",{title:"Gardening"});
  const valid=(await api(source,"backup")).body;
  const invalidBackups=[
    {...valid,workspace:{...valid.workspace,topics:[{id:"topic-invalid",title:null,description:null,createdAt:"2026-10-09T00:00:00Z"}]}},
    {...valid,workspace:{...valid.workspace,topics:{bad:true}}},
    {...valid,workspace:{...valid.workspace,recreations:{bad:true}}},
    {...valid,workspace:{...valid.workspace,topics:[valid.workspace.topics[0],valid.workspace.topics[0]]}},
    {...valid,workspace:{...valid.workspace,notion:{selected:[{id:"bad",type:"everything"}],syncOnOpen:true,busy:false}}},
  ];
  for(const backup of invalidBackups){const target=setup();expect((await api(target,"restore","POST",backup)).status).toBe(400);expect((await api(target,"workspace")).body.topics).toEqual([]);}
  const target=setup();expect((await api(target,"restore","POST",valid)).status).toBe(201);expect((await api(target,"workspace")).body.topics[0].title).toBe("Gardening");
});

test("linked Direction targets cannot lose their category, visibility or confirmation until unlinked",async()=>{
  const app=setup(), goal=(await api(app,"items","POST",{kind:"goal",title:"Finish the garden"})).body;
  const project=(await api(app,"items","POST",{kind:"project",title:"Plant seedlings",goalIds:[goal.id]})).body;
  for(const patch of [{kind:"belief"},{hidden:true},{status:"dismissed"},{directionType:"mission"}]){
    expect((await api(app,`items/${goal.id}`,"PATCH",patch)).status).toBe(400);
  }
  await api(app,`items/${project.id}`,"PATCH",{goalIds:[]});
  expect((await api(app,`items/${goal.id}`,"PATCH",{kind:"belief"})).status).toBe(200);
  const destination=setup(); expect((await api(destination,"restore","POST",(await api(app,"backup")).body)).status).toBe(201);
});

test("bounded memory context retains the strongest ranked late record first",async()=>{
  const app=setup({configured:true,rank:async(_,candidates)=>candidates.map(c=>({id:c.id,score:c.text.includes("Strongest late lesson")?100:1}))});
  for(let n=0;n<21;n++)await api(app,"items","POST",{kind:"learning",title:`Earlier lesson ${n}`});
  const strongest=(await api(app,"items","POST",{kind:"learning",title:"Strongest late lesson"})).body;
  const context=(await api(app,"context?query=lesson")).body;
  expect(context.items).toHaveLength(20); expect(context.items[0].id).toBe(strongest.id);
});

test("assistance omits old item history containing an excluded example while local history is retained", async () => {
  const app = setup({configured:true,rank:async(_, candidates)=>candidates.map(c=>({id:c.id,score:1}))});
  const upload=new FormData(); upload.set("mode","historical"); upload.append("files",new File(["The private orchard picnic.\nWatering daily helped."],"history.txt"));
  const source=(await api(app,"upload","POST",upload)).body.sources[0]; await app.app.idle();
  const example=(await api(app,"items","POST",{kind:"example",title:"Picnic",sourceId:source.id,quote:"The private orchard picnic."})).body;
  const learning=(await api(app,"items","POST",{kind:"learning",title:"Watering",description:"The private orchard picnic.",sourceId:source.id,quote:"Watering daily helped."})).body;
  await api(app,`items/${learning.id}`,"PATCH",{description:"Water regularly"});
  await api(app,`items/${example.id}`,"PATCH",{hidden:true});
  const context=(await api(app,"context?query=watering")).body;
  expect(JSON.stringify(context)).not.toContain("The private orchard picnic.");
  expect(context.items.map((item:any)=>item.id)).toContain(learning.id);
  expect((await api(app,"workspace")).body.items.find((item:any)=>item.id===learning.id).history[0].description).toBe("The private orchard picnic.");
});

test("restore preserves a concurrent saved thought instead of replacing a changed workspace", async () => {
  const app = setup(), backup = (await api(app, "backup")).body;
  const bytes = Buffer.from("An unreferenced preserved original fixture.".repeat(50));
  const data = bytes.toString("base64"), digest = new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
  backup.files = Array.from({ length: 400 }, (_, index) => ({ path: `originals/fixture-${index}.txt`, data, digest }));
  const restoring = api(app, "restore", "POST", backup);
  await Bun.sleep(1);
  const created = await api(app, "items", "POST", { kind: "idea", title: "Keep the thought saved during restore" });
  expect(created.status).toBe(201);
  const restored = await restoring; expect(restored.status).toBe(409);
  const state = (await api(app, "workspace")).body;
  expect(state.items.map((item: { id: string }) => item.id)).toContain(created.body.id);
});

test("hiding a memory during answer generation excludes its answer, citations and portable context", async () => {
  let resume!: () => void, started!: () => void;
  const waiting = new Promise<void>(resolve => { resume = resolve; }), generation = new Promise<void>(resolve => { started = resolve; });
  const app = setup({ configured: true, rank: async (_, candidates) => candidates.map(candidate => ({ id: candidate.id, score: 1 })), answer: async (_, context) => { started(); await waiting; return { answer: "The orchard wallet incident explains your concern.", citationIds: context.citations.map(citation => citation.id) }; } });
  const example = (await api(app, "items", "POST", { kind: "example", title: "Orchard wallet incident", event: "I lost my wallet at the orchard." })).body;
  const pending = api(app, "ask", "POST", { question: "orchard" });
  try {
    await generation;
    await api(app, `items/${example.id}`, "PATCH", { hidden: true }); resume();
    const result = await pending; expect(result.status).toBe(200);
    expect(JSON.stringify(result.body)).not.toContain("wallet");
    expect(result.body.noPersonalExample).toBe(true); expect(result.body.context.items).toHaveLength(0); expect(result.body.citations).toHaveLength(0);
  } finally { resume(); }
});
