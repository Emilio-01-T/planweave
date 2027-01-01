import {mkdtempSync,mkdirSync,rmSync,writeFileSync,copyFileSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {app} from "./server";
import {startScriptedModel,lastMessage} from "../../tests/helpers/scripted-model";
import {strict as assert} from "node:assert";

const root=mkdtempSync(join(tmpdir(),"planweave-host-"));
const workspace=join(root,"workspace");
const location=join(workspace,".opencode/plugins/planweave");
mkdirSync(location,{recursive:true});
copyFileSync(join(import.meta.dir,"../opencode-plugin/dist/planweave.js"),join(location,"index.js"));
const keys={demo:crypto.randomUUID()};
const socket=join(root,"agent.sock");
const file=join(root,"plugin.json");
writeFileSync(file,JSON.stringify({socket,state:join(root,"client"),projects:{[workspace]:{project:"demo",key:keys.demo}}}),{mode:0o600});
const config={database:join(root,"data.sqlite"),origin:"http://127.0.0.1:19440",keys};
let instance=app(config);
const server=Bun.serve({unix:socket,fetch:req=>instance.plugin(req)});
const model=startScriptedModel(request=>{
  const {role,text}=lastMessage(request);
  if(request.tools.includes("submit_plan") && role==="user" && text==="Submit demo"){
    return {toolCall:{name:"submit_plan",arguments:{edits:[{start:1,content:"# Demo\n\nPersistenza"}]}}};
  }
  if(request.tools.includes("planweave") && role==="user" && text==="Read feedback"){
    return {toolCall:{name:"planweave",arguments:{action:"feedback"}}};
  }
  return {text:"Risposta dimostrativa"};
});
const auth=crypto.randomUUID();
const settings=JSON.stringify({providers:{scripted:{package:"@opencode/ai/providers/openai-compatible",settings:{apiKey:"scripted",baseURL:model.baseUrl},models:{scripted:{name:"Scripted"}}}},model:"scripted/scripted"});
const portProbe=Bun.serve({hostname:"127.0.0.1",port:0,fetch:()=>new Response("")});
const port=portProbe.port!;
await portProbe.stop(true);
function host(){
  return Bun.spawn([process.env.OPENCODE2_BIN??"opencode","serve","--hostname","127.0.0.1","--port",String(port)],{
    cwd:workspace,windowsHide:true,stdout:"ignore",stderr:"ignore",
    env:{HOME:root,PATH:process.env.PATH,XDG_CONFIG_HOME:join(root,"config"),XDG_DATA_HOME:join(root,"data"),XDG_CACHE_HOME:join(root,"cache"),XDG_STATE_HOME:join(root,"state"),
      OPENCODE_CONFIG_CONTENT:settings,OPENCODE_DB:join(root,"host.db"),OPENCODE_SERVER_PASSWORD:auth,OPENCODE_PASSWORD:auth,PLANWEAVE_PLUGIN_CONFIG:file},
  });
}
let child=host();
async function stop(){
  child.kill();
  const timeout=setTimeout(()=>child.kill("SIGKILL"),5000);
  await child.exited;clearTimeout(timeout);
}
async function api(route:string,body?:object){
  const response=await fetch(`http://127.0.0.1:${port}/api/${route}`,{method:body?"POST":"GET",headers:{
    authorization:"Basic "+Buffer.from(`opencode:${auth}`).toString("base64"),
    "x-opencode-directory":encodeURIComponent(workspace),"content-type":"application/json"
  },body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(10000)});
  assert.ok(response.ok,`OpenCode ${route}: ${response.status}`);
  return response.status===204?null:response.json();
}
async function until(label:string,condition:()=>Promise<boolean>|boolean){
  const start=Date.now();
  while(Date.now()-start<30000){
    if(child.exitCode!==null)throw Error(`OpenCode: processo terminato (${child.exitCode})`);
    if(await condition())return;
    await Bun.sleep(200);
  }
  throw Error(`Timeout: ${label}. Richieste modello: ${model.requests.length}, tool disponibile: ${model.requests.some(r=>r.tools.includes("submit_plan"))}`);
}
const ready=()=>until("caricamento plugin",async()=>{
  const list=await api("plugin").catch(()=>null);
  return list?.data?.some((p:{id:string;status:string})=>p.id==="planweave"&&p.status!=="failed");
});
const web=(path:string,data?:object)=>instance.web(new Request(config.origin+path,{headers:{host:new URL(config.origin).host,origin:config.origin},method:data?"POST":"GET",body:data?JSON.stringify(data):undefined}));
try {
  await ready();
  const session=(await api("session",{location:{directory:workspace}})).data.id;
  await api(`session/${session}/prompt`,{text:"Submit demo"});
  await until("pubblicazione",()=>model.requests.some(r=>lastMessage(r).text.includes(config.origin+"/#")));
  const [item]=(await (await web("/api/items")).json()).items;
  assert.equal(item.state,"pending");
  await stop();
  instance.close();instance=app(config);
  assert.equal((await web(`/r/${item.id}/api/deny`,{feedback:"Aggiungi test di ripristino"})).status,200);
  assert.equal((await web(`/r/${item.id}/action`,{action:"question",text:"Che verifica manca?"})).status,200);
  child=host();
  await ready();
  await api(`session/${session}/prompt`,{text:"Read feedback"});
  await until("consegna",()=>model.requests.some(r=>lastMessage(r).role==="tool"&&lastMessage(r).text.includes("Aggiungi test di ripristino")));
  await until("risposta",async()=> (await (await web(`/r/${item.id}/detail`)).json()).events.at(-1).answer==="Risposta dimostrativa");
  console.log("OK OpenCode: pubblicazione, arresto, decisione offline, feedback e domanda alla sessione");
}finally{
  await stop();model.stop();await server.stop(true);instance.close();rmSync(root,{recursive:true,force:true});
}
