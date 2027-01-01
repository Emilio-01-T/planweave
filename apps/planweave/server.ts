import { chmodSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { timingSafeEqual } from "node:crypto";
import { createStore, Problem, requireThat, text, type Item } from "./store";
import {openPackedApp,packedAppResponse,type PackedApp} from "../../packages/shared/packed-app";
import {architecture} from "./architecture";

type Settings = { origin: string; database: string; keys: Record<string,string> };
const json = Response.json;
const ok = () => json({ok:true});
const root=import.meta.dir;
const shell= Bun.file(`${root}/index.html`);
const policy = "default-src 'self'; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; frame-src 'self' blob:; frame-ancestors 'self'; object-src 'none'; base-uri 'none'; form-action 'self'";

// Keep the native single-page bundles isolated: each frame has its own draft,
// fetch namespace and React state, even in a two-pane review.
const bundles=new Map<string,PackedApp>();
async function editor(item:Item) {
  const file=item.kind==="review"?"review":"index";
  if(!bundles.has(file)) {
    const html=await Bun.file(`${root}/../hook/dist/${file}.html`).text();
    bundles.set(file,openPackedApp(html));
  }
  const script=`<script>
    const nativeFetch=window.fetch.bind(window);
    let generation=${item.generation};
    window.fetch=async (input,init)=>{
      const url=new URL(input instanceof Request?input.url:input,location.href);
      if(url.origin!==location.origin || !url.pathname.startsWith('/api/')) return nativeFetch(input,init);
      const path=url.pathname;
      url.pathname='/r/${item.id}'+path;
      const opts=input instanceof Request?{method:input.method,headers:input.headers,signal:input.signal,
        ...(input.body?{body:await input.arrayBuffer()}:{}),...init}:init;
      const scoped=new Request(url,opts);
      if(path==='/api/draft') scoped.headers.set('X-Draft-Version',String(generation));
      const res=await nativeFetch(scoped);
      const current=res.headers.get('X-Draft-Version');
      if(current!==null) generation=Number(current);
      if(res.status===409 || (res.ok && ['/api/approve','/api/deny','/api/feedback'].includes(path)))
        parent.postMessage({id:'${item.id}',conflict:res.status===409},location.origin);
      return res;
    };
  </script>`;
  return new Response(bundles.get(file)!.page().replace("<head>",`<head>${script}`),{headers:{"Content-Type":"text/html;charset=utf-8"}});
}

export function app(config:Settings) {
  const store=createStore(config.database);
  const {db,get}=store;
  db.exec(`CREATE TABLE IF NOT EXISTS preferences(id INTEGER PRIMARY KEY, data TEXT NOT NULL)`);
  const visible=new Set(Object.keys(config.keys));
  function authorize(project:string,req:Request) {
    requireThat(visible.has(project),403);
    const supplied=Buffer.from(req.headers.get("authorization")??"");
    const expected=Buffer.from("Bearer "+config.keys[project]);
    requireThat(supplied.length===expected.length && timingSafeEqual(supplied,expected),403);
  }
  async function plugin(req:Request) {
    requireThat(req.method==="POST",405);
    const body=await req.json();
    const project=text(body.project), session=text(body.session);
    authorize(project,req);
    switch(new URL(req.url).pathname) {
      case "/publish": {
        const row=store.publish(project,body);
        return json({id:row.id,version:row.version,state:row.state,url:`${config.origin}/#${row.id}`});
      }
      case "/events": return json(store.pending(project,session));
      case "/ack": store.acknowledge(project,session,Number(body.seq),body.answer);return ok();
      case "/read": {
        const row=get(text(body.id));
        requireThat(row.project===project && row.session===session,403);
        return json({title:row.title,version:row.version,kind:row.kind,content:row.content,state:row.state,decision:row.decision});
      }
      case "/list": return json(db.query("SELECT id,title,kind,state,version,created FROM items WHERE project=? AND session=? ORDER BY created DESC").all(project,session));
      default:throw new Problem(404,"Operazione assente");
    }
  }
  async function web(req:Request) {
    const url=new URL(req.url), path=url.pathname, read=req.method==="GET";
    requireThat(req.headers.get("host")===new URL(config.origin).host,403);
    requireThat(req.headers.get("sec-fetch-site")!=="cross-site" || (read && path==="/"),403);
    if(!read) requireThat(req.headers.get("origin")===config.origin,403);
    if(path==="/" && read) return new Response(shell);
    if(path==="/api/external-annotations/stream" && read) return new Response(null,{status:204});
    if(path==="/plannotator-themes.js" && read) return new Response("",{headers:{"Content-Type":"application/javascript"}});
    if(path.startsWith("/assets/") && read) {
      for(const bundle of bundles.values()){
        const response=await packedAppResponse(bundle,req,path,true);
        if(response.ok)return response;
      }
      throw new Problem(404,"Asset assente");
    }
    if(path==="/app.js" && read) return new Response(Bun.file(`${root}/app.js`));
    if(path==="/map.js" && read) return new Response(Bun.file(`${root}/map.js`));
    if(path==="/api/preview" && req.method==="POST")return json(await architecture(text((await req.json()).content,1024*1024)));
    if(path==="/style.css" && read) return new Response(Bun.file(`${root}/style.css`));
    if(path==="/api/items" && read) {
      const query=(url.searchParams.get("q")??"").toLowerCase();
      const rows=db.query<{project:string},[string]>(`SELECT id,project,title,kind,series,version,state,created,branch,base,archived,bookmark,session,length(content) AS chars
        FROM items WHERE instr(lower(title||' '||project||' '||content),?1)>0 OR EXISTS
        (SELECT 1 FROM events WHERE item=items.id AND instr(lower(body||coalesce(answer,'')),?1)>0)
        ORDER BY bookmark DESC,created DESC`).all(query);
      return json({projects:[...visible],items:rows.filter(r=>visible.has(r.project))});
    }
    if(path==="/api/create" && req.method==="POST") {
      const body=await req.json();
      requireThat(visible.has(body.project),403);
      if(body.parent) requireThat(get(text(body.parent)).session==="operator",403);
      const row=store.publish(body.project,{...body,session:"operator"});
      return json({id:row.id});
    }
    const match=path.match(/^\/r\/([a-f0-9-]+)(\/.*)?$/);
    requireThat(match,404);
    const row=get(match[1]), target=match[2];
    requireThat(visible.has(row.project),403);
    const {id,series,version,project,title,content}=row;
    const versions=()=>db.query("SELECT id,version,created AS timestamp,state FROM items WHERE series=? ORDER BY version").all(series);
    if(read) switch(target) {
      case "/editor":return editor(row);
      case "/diagram":{
        const previous=db.query<{content:string},[string,number]>("SELECT content FROM items WHERE series=? AND version=?").get(series,version-1);
        return json(await architecture(content,previous?.content));
      }
      case "/detail":return json({...row,versions:versions(),events:db.query("SELECT * FROM events WHERE item=? ORDER BY seq").all(id),
        links:db.query("SELECT id,title,version FROM items JOIN links ON (items.id=a OR items.id=b) WHERE (a=? OR b=?) AND id<>?").all(id,id,id)});
      case "/api/plan": {
        const previous=db.query<{content:string},[string,number]>("SELECT content FROM items WHERE series=? AND version=?").get(series,version-1);
        return json({plan:content,origin:"opencode",sharingEnabled:false,approvalNotesSupported:true,serverSession:id,
          ...(row.kind==="plan"?{}:{mode:"annotate",filePath:title+".md",fileName:title+".md"}),
          previousPlan:previous?.content,versionInfo:{project,version,totalVersions:versions().length}});
      }
      case "/api/plan/versions":return json({project,slug:series,versions:versions()});
      case "/api/plan/version":{
        const result=db.query("SELECT content AS plan,version FROM items WHERE series=? AND version=?").get(series,Number(url.searchParams.get("v")));
        requireThat(result,404);return json(result);
      }
      case "/api/diff":return json({rawPatch:content,sourceKind:"patch",snapshotId:id,serverSession:id,title,origin:"opencode",gitRef:row.base||"HEAD",sharingEnabled:false,aiEnabled:false,approvalNotesSupported:true});
      case "/api/draft":return new Response(row.draft,{status:row.draft?200:204,headers:{"Content-Type":"application/json","Plannotator-Draft-Key":id,"X-Draft-Version":String(row.generation)}});
      case "/api/agents":return json({agents:[]});
      case "/api/open-in/apps":return json({available:false,apps:[]});
      case "/api/live/state":return json({enabled:false});
      case "/api/review-progress":return json({available:false});
      case "/api/guides":return json({guides:[]});
      case "/api/skills":
      case "/api/reference/skills":return json({skills:[]});
      case "/api/external-annotations":return json({annotations:[],version:0});
      case "/api/ai/capabilities":
      case "/api/ai/status":return json({enabled:false});
      case "/api/config":return json(JSON.parse(db.query<{data:string},[]>("SELECT data FROM preferences WHERE id=1").get()?.data??"{}"));
      default:throw new Problem(404,"Risorsa non disponibile");
    }
    if(target==="/api/draft" && (req.method==="POST" || req.method==="DELETE")) {
      const draft=req.method==="DELETE"?null:JSON.stringify(await req.json());
      requireThat(req.headers.has("X-Draft-Version") && db.run("UPDATE items SET draft=?,generation=generation+1 WHERE id=? AND generation=? AND state='pending'",
        [draft,id,Number(req.headers.get("X-Draft-Version"))]).changes,409,"Bozza modificata in un'altra vista");
      return json({ok:true},{headers:{"X-Draft-Version":String(get(id).generation)}});
    }
    requireThat(req.method==="POST",405);
    if(target==="/api/star-ask/claim" || target==="/api/launch-switch/claim")return json({show:false,can_star:false});
    const data=await req.json();
    requireThat(data && typeof data==="object" && !Array.isArray(data));
    switch(target) {
      case "/api/config":
        db.run("INSERT INTO preferences(id,data) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET data=json_patch(data,excluded.data)",[JSON.stringify(data)]);
        return ok();
      case "/action":store.annotate(id,text(data.action),data);return ok();
      case "/api/doc/exists":return json({exists:{}});
      case "/cancel":store.decide(id,"cancelled",data);break;
      case "/api/approve":store.decide(id,"approved",data);break;
      case "/api/deny":store.decide(id,data.answersOnly?"answered":"changes",data);break;
      case "/api/feedback":
        if(data.exit) return ok();
        store.decide(id,data.approved===true?"approved":"changes",data);break;
      default:throw new Problem(404,"Operazione assente");
    }
    return json({ok:true,success:true});
  }
  function wrap(handler:(req:Request)=>Promise<Response>) {
    return async (req:Request)=>{
      try {
        const res=await handler(req);
        res.headers.set("Cache-Control","no-store");
        res.headers.set("Content-Security-Policy",policy);
        res.headers.set("Referrer-Policy","no-referrer");
        res.headers.set("X-Content-Type-Options","nosniff");
        return res;
      } catch(e) {
        if(e instanceof Problem) return json({error:e.message},{status:e.status});
        if(e instanceof SyntaxError) return json({error:"JSON non valido"},{status:400});
        return json({error:"Operazione non riuscita"},{status:500});
      }
    };
  }
  return {web:wrap(web),plugin:wrap(plugin),close:()=>db.close()};
}

if(import.meta.main) {
  process.umask(0o077);
  const dir=resolve(process.env.PLANWEAVE_DATA??".planweave");
  mkdirSync(dir,{recursive:true,mode:0o700});
  const socket=resolve(process.env.PLANWEAVE_SOCKET??`${dir}/agent.sock`);
  const port=Number(process.env.PLANWEAVE_PORT??19440);
  const origin=process.env.PLANWEAVE_ORIGIN??`http://127.0.0.1:${port}`;
  const keys=await Bun.file(process.env.PLANWEAVE_KEYS??`${dir}/projects.json`).json();
  requireThat(Object.keys(keys).length && Object.values(keys).every(k=>typeof k==="string" && k.length>=32) &&
    new Set(Object.values(keys)).size===Object.keys(keys).length,400,"Configurare una chiave distinta per progetto");
  const instance=app({origin,database:`${dir}/reviews.sqlite`,keys});
  const limits={maxRequestBodySize:12*1024*1024};
  const agent=Bun.serve({...limits,unix:socket,fetch:instance.plugin});
  chmodSync(socket,0o600);
  const web=Bun.serve({...limits,hostname:"127.0.0.1",port,fetch:instance.web});
  const gatewayPath=process.env.PLANWEAVE_WEB_SOCKET;
  const gateway=gatewayPath?Bun.serve({...limits,unix:gatewayPath,fetch:instance.web}):undefined;
  if(gatewayPath)chmodSync(gatewayPath,0o660);
  console.log(`Planweave: ${origin}`);
  const stop=async()=>{await Promise.all([agent.stop(true),web.stop(true),gateway?.stop(true)]);instance.close();};
  process.once("SIGINT",stop);process.once("SIGTERM",stop);
}
