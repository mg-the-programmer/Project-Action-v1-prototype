import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApplication } from "./server";
import { ConfiguredProviders } from "./providers";

const applications: ReturnType<typeof createApplication>[] = [];
const directories: string[] = [];
afterEach(async () => {
  for(const app of applications){await app.app.idle();app.store.close();}
  for(const directory of directories)rmSync(directory,{recursive:true,force:true});
  applications.length=0;directories.length=0;
});
const keys = ["OPENAI_API_KEY","OPENAI_BASE_URL","ELEVENLABS_API_KEY","OPENAI_TRANSCRIPTION_MODEL"] as const;
async function withConfiguration(openAIKey: string | undefined, work:()=>Promise<void>){
  const previous = Object.fromEntries(keys.map(key=>[key,process.env[key]]));
  if(openAIKey===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=openAIKey;
  process.env.OPENAI_BASE_URL="https://whisper-fixture.invalid/v1";
  process.env.ELEVENLABS_API_KEY="fixture-elevenlabs-key";
  process.env.OPENAI_TRANSCRIPTION_MODEL="old-overridden-model";
  try{await work();}finally{
    for(const key of keys){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key];}
  }
}
function setup(transport:(url:string,init?:RequestInit)=>Promise<Response>){
  const directory=mkdtempSync(join(tmpdir(),"action-whisper-"));directories.push(directory);
  const app=createApplication(directory,new ConfiguredProviders(transport),{memory:{configured:false,rank:async()=>[]}});applications.push(app);
  return app;
}
async function upload(app:ReturnType<typeof setup>){
  const form=new FormData();form.append("files",new File(["fictional original audio"],"fictional-recording.wav",{type:"audio/wav"}));
  const response=await app.fetch(new Request("http://127.0.0.1:3011/api/upload",{method:"POST",body:form}));
  return (await response.json() as any).sources[0];
}
async function workspace(app:ReturnType<typeof setup>){
  return await (await app.fetch(new Request("http://127.0.0.1:3011/api/workspace"))).json() as any;
}

test("recording uses authenticated Whisper with the existing OpenAI key even when ElevenLabs and an old model override are configured",async()=>{
  await withConfiguration("fixture-openai-key",async()=>{
    let acceptedWhisper=false;
    const app=setup(async(url,init)=>{
      if(url.endsWith("/chat/completions"))return Response.json({choices:[{message:{content:'{"items":[],"links":[]}'}}]});
      const form=init?.body as FormData;
      acceptedWhisper=url==="https://whisper-fixture.invalid/v1/audio/transcriptions"
        && new Headers(init?.headers).get("Authorization")==="Bearer fixture-openai-key"
        && form.get("model")==="whisper-1" && form.get("response_format")==="verbose_json";
      return acceptedWhisper?Response.json({text:"A fictional orchard morning",segments:[{text:"A fictional orchard morning",start:2,end:6}]}):Response.json({error:{code:"unsupported_model"}},{status:400});
    });
    const source=await upload(app);await app.app.idle();
    const saved=await workspace(app);
    expect(saved.sources[0].status).toBe("ready");
    expect(acceptedWhisper).toBe(true);
    expect(saved.sources[0].text).toBe("A fictional orchard morning");
    expect(saved.sources[0].segments).toEqual([{text:"A fictional orchard morning",start:2,end:6}]);
    expect(saved.configuration.transcription).toBe(true);
    const original=await app.fetch(new Request(`http://127.0.0.1:3011/api/sources/${source.id}/audio`));
    expect(await original.text()).toBe("fictional original audio");
  });
});

test("an ElevenLabs key alone does not mark Whisper configured or send a transcription request",async()=>{
  await withConfiguration(undefined,async()=>{
    let externalRequests=0;
    const app=setup(async()=>{externalRequests++;throw new Error("private external transport details");});
    const source=await upload(app);await app.app.idle();
    const saved=await workspace(app);
    expect(saved.configuration.transcription).toBe(false);
    expect(externalRequests).toBe(0);
    expect(saved.sources[0].status).toBe("failed");
    expect(saved.sources[0].error).toContain("Your recording is saved");
    expect(saved.sources[0].error).not.toContain("fixture-elevenlabs-key");
    const original=await app.fetch(new Request(`http://127.0.0.1:3011/api/sources/${source.id}/audio`));
    expect(await original.text()).toBe("fictional original audio");
  });
});
