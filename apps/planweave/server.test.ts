import {test,expect} from "bun:test";
import {mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {app} from "./server";
import {connect} from "../opencode-plugin/planweave";
import {archive} from "./archive";
import {createStore} from "./store";

test("backup con WAL attivo e importazione su archivio vuoto preservano decisioni e fonti",async()=>{
  const dir=mkdtempSync(join(tmpdir(),"planweave-archive-"));
  const src=join(dir,"db");
  const store=createStore(src);
  try{
    const item=store.publish("demo",{...plan,request:"abc",session:"one"});
    store.annotate(item.id,"question",{text:"Dove?"});
    store.decide(item.id,"changes",{feedback:"Correggi"});
    await archive("backup",src,src+".backup");
    await archive("restore",src+".backup",src+".copy");
    await archive("export",src+".copy",src+".json");
    await archive("import",src+".json",src+".import");
    const copy=createStore(src+".import");
    try{
      expect(copy.get(item.id)).toEqual(store.get(item.id));
      expect(copy.pending("demo","one")).toEqual(store.pending("demo","one"));
    }finally{copy.db.close()}
    await expect(archive("import",src+".json",src)).rejects.toThrow();
  }finally{store.db.close();rmSync(dir,{recursive:true,force:true})}
});

async function fixture(run:(context:ReturnType<typeof start>)=>Promise<void>){
  const dir=mkdtempSync(join(tmpdir(),"planweave-"));
  const setup=start(dir);
  try{await run(setup)}finally{await setup.stop();rmSync(dir,{recursive:true,force:true})}
}
function start(dir:string){
  const origin="http://127.0.0.1:19440";
  const keys={one:crypto.randomUUID(),two:crypto.randomUUID()};
  const config={origin,keys,database:join(dir,"data.sqlite")};
  const settings={socket:join(dir,"agent.sock"),state:join(dir,"plugin"),projects:{[dir]:{project:"one",key:keys.one}}};
  let server=app(config);
  const agent=Bun.serve({unix:settings.socket,fetch:(req)=>server.plugin(req)});
  function web(path:string,data?:unknown,headers:Record<string,string>={}){
    return server.web(new Request(origin+path,{method:data?"POST":"GET",headers:{host:new URL(origin).host,origin,...headers},body:JSON.stringify(data)}));
  }
  const plugin=(session="first")=>connect(settings,dir,session);
  return {web,plugin,other:()=>connect({...settings,projects:{[dir]:{project:"two",key:keys.two}}},dir,"first"),
    invalid:()=>connect({...settings,projects:{[dir]:{project:"one",key:keys.two}}},dir,"first"),
    restart(){server.close();server=app(config)},async stop(){await agent.stop(true);server.close()}};
}
const plan={kind:"plan",title:"Piano",content:"# Piano\n\nTest di persistenza"};
test("secondo parere limitato alle fonti scelte nello stesso progetto",()=>fixture(async({web,plugin,other})=>{
  const first=plugin(),second=plugin("second");
  const record=await first.call<{id:string}>("/publish",{...plan,request:"plan"});
  const foreign=await other().call<{id:string}>("/publish",{...plan,request:"other"});
  await second.publish({...plan,title:"Secondo"});
  const path=`/r/${record.id}/action`;
  const request={action:"opinion",recipient:"second",text:"Quale modifica?"};
  expect((await web(path,{...request,sources:[foreign.id]})).status).toBe(403);
  expect((await web(path,{...request,sources:[]})).status).toBe(200);
  expect(await first.call("/events")).toEqual([]);
  await second.receive(async prompt=>{
    expect(prompt).not.toContain("Test di persistenza");
    return "Mostra il piano";
  });
  expect((await web(path,{...request,sources:[record.id]})).status).toBe(200);
  await second.receive(async prompt=>{
    expect(prompt).toContain("Test di persistenza");
    return "Verificato";
  });
  await expect(second.call("/read",{id:record.id})).rejects.toThrow();
}));
test("pubblicazione, riavvio, feedback offline e riconnessione su socket Unix",()=>fixture(async({web,plugin,restart})=>{
  const published=await plugin().publish(plan);
  const id=published.split("#")[1].split(" ")[0];
  expect(await plugin().publish(plan)).toBe(published);
  expect(await plugin().call("/list")).toHaveLength(1);
  const base=`/r/${id}`;
  expect((await web(base+"/api/draft",{annotations:["esempio"]},{"X-Draft-Version":"0"})).status).toBe(200);
  restart();
  expect((await (await web(base+"/api/plan")).json()).plan).toBe(plan.content);
  expect((await (await web(base+"/api/draft")).json()).annotations).toEqual(["esempio"]);
  expect((await web(base+"/api/draft",{annotations:[]},{"X-Draft-Version":"0"})).status).toBe(409);
  expect((await web(base+"/api/deny",{feedback:"Aggiungi test"})).status).toBe(200);
  restart();
  const [event]=await plugin().receive();
  expect(event.action).toBe("changes");
  expect(JSON.parse(event.body).feedback).toBe("Aggiungi test");
  expect(await plugin().call("/events")).toEqual([]);
  expect(await plugin().receive()).toHaveLength(1);
  expect((await web(base+"/api/approve",{})).status).toBe(409);
}));
test("isolamento fra progetti, sessioni e canali HTTP",()=>fixture(async({web,plugin,other,invalid})=>{
  const {id}=await plugin().call<{id:string}>("/publish",{...plan,request:"abc"});
  await expect(invalid().call("/list")).rejects.toThrow();
  await expect(other().call("/read",{id})).rejects.toThrow();
  await expect(plugin("different").call("/read",{id})).rejects.toThrow();
  await expect(other().call("/publish",{...plan,parent:id,request:"abc"})).rejects.toThrow();
  expect((await web("/publish",plan)).status).toBe(404);
  expect((await web(`/r/${id}/api/approve`,{},{origin:"https://other.invalid"})).status).toBe(403);
  expect((await web("/api/items",undefined,{host:"other.invalid"})).status).toBe(403);
  expect((await web(`/r/${id}/api/approve`,{})).status).toBe(200);
  expect(await other().call("/events")).toEqual([]);
  expect(await plugin("different").call("/events")).toEqual([]);
}));
test("versioni superate e concorrenza sulla decisione",()=>fixture(async({plugin,web})=>{
  const c=plugin();
  const v1=await c.call<{id:string}>("/publish",{...plan,request:"1"});
  await expect(c.call("/publish",{...plan,request:"1",content:"altro"})).rejects.toThrow();
  const v2=await c.call<{id:string}>("/publish",{...plan,request:"2",parent:v1.id,content:"seconda"});
  expect((await web(`/r/${v1.id}/api/approve`,{})).status).toBe(409);
  const results=await Promise.all(["approve","deny"].map(action=>web(`/r/${v2.id}/api/${action}`,{})));
  expect(results.map(r=>r.status).sort()).toEqual([200,409]);
  expect(await c.call("/events")).toHaveLength(1);
}));
test("domanda conservata fino al ritorno della sessione e risposta persistente",()=>fixture(async({web,plugin,restart})=>{
  const {id}=await plugin().call<{id:string}>("/publish",{...plan,request:"q"});
  const base=`/r/${id}`;
  await web(base+"/action",{action:"question",text:"Quale test?"});
  expect(await plugin().receive()).toHaveLength(0);
  restart();
  await plugin().receive(async prompt=>{expect(prompt).toContain("Quale test?");return "Riconnessione"});
  restart();
  const item=await (await web(base+"/detail")).json();
  expect(item.events.at(-1).answer).toBe("Riconnessione");
  expect(item.state).toBe("pending");
}));
