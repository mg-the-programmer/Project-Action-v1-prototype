import { afterEach, expect, spyOn, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApplication } from "./server";
import { ConfiguredProviders } from "./providers";

const applications: ReturnType<typeof createApplication>[] = [];
const directories: string[] = [];
afterEach(async () => {
  for (const app of applications) { await app.app.idle(); app.store.close(); }
  for (const directory of directories) rmSync(directory, { recursive: true, force: true });
  applications.length = 0; directories.length = 0;
});

test("failed transcription reports safe HTTP guidance and stage logs, and saved audio can retry", async () => {
  let fail = true;
  const output: string[] = [];
  const logging = spyOn(console, "log").mockImplementation((value) => output.push(String(value)));
  const directory = mkdtempSync(join(tmpdir(), "action-diagnostics-"));
  directories.push(directory);
  const providers = new ConfiguredProviders(async (url) => url.endsWith("/chat/completions")
    ? Response.json({choices:[{message:{content:"{\"items\":[],\"links\":[]}"}}]})
    : fail ? Response.json({error:{code:"model_not_found",param:"model",message:"secret provider credential and private journal"}}, {status:400})
    : Response.json({text:"A fictional orchard morning",segments:[]}));
  providers.configured = true;
  const app = createApplication(directory, providers, {memory:{configured:false,rank:async()=>[]}});
  applications.push(app);
  const previous = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = "fixture-key";
  try {
    const form = new FormData();
    form.append("files", new File(["fictional audio"], "private-title.wav", {type:"audio/wav"}));
    const response = await app.fetch(new Request("http://127.0.0.1:3011/api/upload?secret-query", {method:"POST",body:form}));
    const source = (await response.json() as any).sources[0];
    await app.app.idle();
    const workspace = await (await app.fetch(new Request("http://127.0.0.1:3011/api/workspace"))).json() as any;
    expect(workspace.sources[0].status).toBe("failed");
    expect(workspace.sources[0].error).toContain("HTTP 400");
    expect(workspace.sources[0].error).toContain("transcription model");
    expect(workspace.sources[0].error).not.toContain("secret provider");
    const original = await app.fetch(new Request(`http://127.0.0.1:3011/api/sources/${source.id}/audio`));
    expect(await original.text()).toBe("fictional audio");
    const events = output.map(line => JSON.parse(line));
    expect(events.some(event => event.event === "source.queued" && event.sourceId === source.id)).toBe(true);
    expect(events.some(event => event.event === "source.stage" && event.stage === "transcribing")).toBe(true);
    expect(events.some(event => event.event === "source.failed" && event.httpStatus === 400 && event.reason === "model")).toBe(true);
    expect(events.some(event => event.event === "request.completed" && event.route === "/api/upload" && event.status === 201)).toBe(true);
    fail = false;
    await app.fetch(new Request(`http://127.0.0.1:3011/api/sources/${source.id}/retry`, {method:"POST"}));
    await app.app.idle();
    const recovered = await (await app.fetch(new Request("http://127.0.0.1:3011/api/workspace"))).json() as any;
    expect(recovered.sources[0].status).toBe("ready");
    expect(recovered.sources[0].error).toBeUndefined();
    expect(output.some(line => JSON.parse(line).event === "source.completed")).toBe(true);
    const logs = output.join("\n");
    for (const secret of ["private-title", "secret-query", "secret provider", "fictional audio", "orchard", "fixture-key"])
      expect(logs).not.toContain(secret);
  } finally {
    if(previous === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previous;
    logging.mockRestore();
  }
});

test("unknown provider errors and failed API requests are logged without private content, while reflection retry recovers", async () => {
  const output: string[] = [];
  const logging = spyOn(console, "log").mockImplementation(value => output.push(String(value)));
  const directory = mkdtempSync(join(tmpdir(), "action-diagnostics-"));
  directories.push(directory);
  let fail = false;
  const providers = {configured:true,transcribe:async()=>{throw new Error("secret transcription body");},analyze:async()=>{
    if(fail)throw new Error("secret credential and private reflection body");
    return {items:[],links:[]};
  }};
  const app = createApplication(directory, providers, {memory:{configured:false,rank:async()=>[]}});
  applications.push(app);
  async function request(path: string, method="GET", body?: unknown) {
    return app.fetch(new Request("http://127.0.0.1:3011/api/"+path,{method,headers:{"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)}));
  }
  try {
    const thread = await (await request("threads","POST",{title:"private thread name"})).json() as any;
    const form = new FormData();form.set("mode","current");form.set("threadId",thread.id);form.set("text","A private reflection in the orchard");
    await app.fetch(new Request("http://127.0.0.1:3011/api/upload", {method:"POST",body:form}));
    await app.app.idle();
    fail = true;
    await request(`threads/${thread.id}/finish`,"POST",{});
    await app.app.idle();
    let workspace = await (await request("workspace")).json() as any;
    expect(workspace.threads[0].busy).toBe(false);
    expect(workspace.threads[0].error).toContain("Your journals are saved");
    expect(JSON.stringify(workspace)).not.toContain("secret credential");
    expect(output.some(line => {
      const event = JSON.parse(line);
      return event.event === "thread.failed" && event.reason === "unknown" && event.stage === "analyzing";
    })).toBe(true);
    const beforePolling = output.length;
    await request("workspace");
    expect(output.length).toBe(beforePolling);
    expect((await request("private-filename?private-query")).status).toBe(404);
    expect(output.some(line => {
      const event = JSON.parse(line);
      return event.event === "request.failed" && event.status === 404 && event.route === "/api/unknown";
    })).toBe(true);
    fail = false;
    await request(`threads/${thread.id}/finish`,"POST",{});
    await app.app.idle();
    workspace = await (await request("workspace")).json() as any;
    expect(workspace.threads[0].error).toBeUndefined();
    expect(output.some(line => JSON.parse(line).event === "thread.completed")).toBe(true);
    const audio = new FormData();audio.append("files",new File(["secret audio"],"private-recording.wav",{type:"audio/wav"}));
    await app.fetch(new Request("http://127.0.0.1:3011/api/upload", {method:"POST",body:audio}));
    await app.app.idle();
    workspace = await (await request("workspace")).json() as any;
    expect(workspace.sources.find((source:any)=>source.audioFile).error).toContain("Your recording is saved");
    const logs = output.join("\n");
    for(const secret of ["private", "secret", "orchard"])
      expect(logs).not.toContain(secret);
  } finally { logging.mockRestore(); }
});

test("an M4A recording named MP4 transcribes with a byte-backed M4A request while preserving its stored original", async () => {
  const directory = mkdtempSync(join(tmpdir(), "action-diagnostics-"));directories.push(directory);
  const bytes = Buffer.concat([Buffer.from([0,0,0,24]),Buffer.from("ftypM4A "),Buffer.from("fictional M4A audio bytes")]);
  const providers = new ConfiguredProviders(async (url, init) => {
    if(url.endsWith("/chat/completions")) return Response.json({choices:[{message:{content:'{"items":[],"links":[]}'}}]});
    const serialized = new Request(url,init);
    const wire = await serialized.clone().text();
    const multipart = await serialized.formData();
    const file = multipart.get("file") as File;
    if(!file.name.endsWith(".m4a") || !wire.includes("Content-Type: audio/mp4\r\n") || !Buffer.from(await file.arrayBuffer()).equals(bytes))
      return Response.json({error:{code:"unsupported_format",message:"secret provider format details"}},{status:400});
    return Response.json({text:"A fictional orchard morning",words:[]});
  });
  providers.configured = true;
  const app = createApplication(directory,providers,{memory:{configured:false,rank:async()=>[]}});applications.push(app);
  const previous = process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY="fixture-key";
  try {
    const form = new FormData();form.append("files",new File([bytes],"private-recording.mp4",{type:"video/mp4"}));
    const saved = await app.fetch(new Request("http://127.0.0.1:3011/api/upload",{method:"POST",body:form}));
    const source = (await saved.json() as any).sources[0];
    await app.app.idle();
    const workspace = await (await app.fetch(new Request("http://127.0.0.1:3011/api/workspace"))).json() as any;
    expect(workspace.sources[0].status).toBe("ready");
    expect(workspace.sources[0].text).toBe("A fictional orchard morning");
    expect(workspace.sources[0].fileName).toBe("private-recording.mp4");
    expect(workspace.sources[0].audioType).toBe("video/mp4");
    const original = await app.fetch(new Request(`http://127.0.0.1:3011/api/sources/${source.id}/audio`));
    expect(original.status).toBe(200);
    expect(Buffer.from(await original.arrayBuffer()).equals(bytes)).toBe(true);
  } finally {
    if(previous===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=previous;
  }
});

test("a timed out transcription keeps its recording and reports a safe retry reason", async () => {
  const directory=mkdtempSync(join(tmpdir(),"action-timeout-"));directories.push(directory);
  const output:string[]=[];
  const logging=spyOn(console,"log").mockImplementation(value=>output.push(String(value)));
  let timeout=true;
  const providers=new ConfiguredProviders(async(url)=>{
    if(url.endsWith("/chat/completions"))return Response.json({choices:[{message:{content:'{"items":[],"links":[]}'}}]});
    if(timeout)throw new DOMException("secret provider body and credentials","TimeoutError");
    return Response.json({text:"A fictional orchard morning",segments:[]});
  });
  providers.configured=true;
  const app=createApplication(directory,providers,{memory:{configured:false,rank:async()=>[]}});applications.push(app);
  const previous=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY="fixture-key";
  try{
    const form=new FormData();form.append("files",new File(["fictional original audio"],"private-recording.wav",{type:"audio/wav"}));
    const response=await app.fetch(new Request("http://127.0.0.1:3011/api/upload",{method:"POST",body:form}));
    const source=(await response.json() as any).sources[0];await app.app.idle();
    const failed=await (await app.fetch(new Request("http://127.0.0.1:3011/api/workspace"))).json() as any;
    expect(failed.sources[0].status).toBe("failed");
    expect(failed.sources[0].error).toContain("Transcription timed out");
    expect(failed.sources[0].error).toContain("Your recording is saved");
    expect(failed.sources[0].error).toContain("retry");
    expect(failed.sources[0].error).not.toContain("secret provider");
    expect(output.some(line=>{
      const event=JSON.parse(line);return event.event==="source.failed" && event.reason==="timeout" && event.stage==="transcribing";
    })).toBe(true);
    const original=await app.fetch(new Request(`http://127.0.0.1:3011/api/sources/${source.id}/audio`));
    expect(await original.text()).toBe("fictional original audio");
    timeout=false;
    await app.fetch(new Request(`http://127.0.0.1:3011/api/sources/${source.id}/retry`,{method:"POST"}));await app.app.idle();
    const recovered=await (await app.fetch(new Request("http://127.0.0.1:3011/api/workspace"))).json() as any;
    expect(recovered.sources[0].status).toBe("ready");
    expect(recovered.sources[0].error).toBeUndefined();
    for(const secret of ["secret provider","private-recording","fictional original audio","fixture-key"])
      expect(output.join("\n")).not.toContain(secret);
  }finally{
    if(previous===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=previous;
    logging.mockRestore();
  }
});
