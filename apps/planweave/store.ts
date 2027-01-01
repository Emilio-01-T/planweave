import { Database } from "bun:sqlite";

export class Problem extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export function requireThat(value: unknown, status = 400, message = "Dati non validi"): asserts value {
  if (!value) throw new Problem(status, message);
}
export function text(value: unknown, max = 256): string {
  requireThat(typeof value === "string" && value.trim() && value.length <= max && !value.includes("\0"));
  return value;
}
export type Item = {
  id: string; project: string; session: string; series: string; version: number;
  title: string; kind: string; content: string; state: string; created: number;
  base: string; branch: string; decision: string | null; archived: number;
  draft: string | null; generation: number; bookmark: number;
};
export const kinds = ["plan", "document", "review", "architecture", "requirement", "decision", "task", "guide"];
export function createStore(path: string) {
  const db = new Database(path, { create: true, strict: true });
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;`);
  const version = db.query("PRAGMA user_version").get() as {user_version:number};
  requireThat(version.user_version <= 1, 500, "Archivio più recente del server");
  if (!version.user_version) db.transaction(() => db.exec(`
    CREATE TABLE items(
      id TEXT PRIMARY KEY, project TEXT NOT NULL, session TEXT NOT NULL, series TEXT NOT NULL,
      version INTEGER NOT NULL, title TEXT NOT NULL, kind TEXT NOT NULL, content TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'pending', created INTEGER NOT NULL, base TEXT NOT NULL, branch TEXT NOT NULL,
      request TEXT NOT NULL, decision TEXT, draft TEXT, generation INTEGER NOT NULL DEFAULT 0,
      archived INTEGER NOT NULL DEFAULT 0, bookmark INTEGER NOT NULL DEFAULT 0,
      UNIQUE(project,session,request), UNIQUE(series,version)
    );
    CREATE TABLE events(seq INTEGER PRIMARY KEY, item TEXT NOT NULL REFERENCES items(id),
      action TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL, delivered INTEGER, answer TEXT);
    CREATE INDEX by_item ON events(item,seq);
    CREATE TABLE links(a TEXT REFERENCES items(id), b TEXT REFERENCES items(id), PRIMARY KEY(a,b));
    PRAGMA user_version=1;
  `))();
  db.exec(`CREATE TABLE IF NOT EXISTS assignments(
    seq INTEGER PRIMARY KEY REFERENCES events(seq), recipient TEXT NOT NULL
  );`);
  function get(id: string) {
    const row = db.query<Item,[string]>("SELECT * FROM items WHERE id=?").get(id);
    requireThat(row, 404, "Revisione assente");
    return row;
  }
  function event(id:string, action:string, body:unknown) {
    return db.run("INSERT INTO events(item,action,body,created) VALUES(?,?,?,?)", [id,action,JSON.stringify(body),Date.now()]).lastInsertRowid;
  }
  const publish = db.transaction((project:string, input:Record<string,unknown>) => {
    const session = text(input.session), request = text(input.request), kind = text(input.kind);
    const title = text(input.title), content = text(input.content, 8*1024*1024);
    const base = input.base ? text(input.base) : "", branch = input.branch ? text(input.branch) : "";
    requireThat(kinds.includes(kind));
    const old = db.query<Item,[string,string,string]>("SELECT * FROM items WHERE project=? AND session=? AND request=?").get(project,session,request);
    if (old) {
      requireThat(old.kind===kind && old.content===content && old.title===title && old.base===base && old.branch===branch &&
        (input.parent ? get(text(input.parent)).series===old.series && get(text(input.parent)).version===old.version-1 : old.version===1),409,"Richiesta già utilizzata");
      return old;
    }
    const parent = input.parent ? get(text(input.parent)) : null;
    if (parent) {
      requireThat(parent.project===project && parent.session===session && parent.kind===kind,403);
      requireThat(!db.query("SELECT 1 FROM items WHERE series=? AND version>?").get(parent.series,parent.version),409,"Versione superata");
      if (parent.state==="pending") db.run("UPDATE items SET state='superseded' WHERE id=?",[parent.id]);
    }
    const id = crypto.randomUUID();
    db.run(`INSERT INTO items(id,project,session,series,version,title,kind,content,created,base,branch,request)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,[id,text(project),session,parent?.series??id,(parent?.version??0)+1,title,kind,content,Date.now(),base,branch,request]);
    event(id,"published",{parent:parent?.id});
    return get(id);
  });
  const decide = db.transaction((id:string,state:string,body:unknown) => {
    requireThat(["approved","changes","cancelled","answered"].includes(state));
    const changed = db.run("UPDATE items SET state=?,decision=? WHERE id=? AND state='pending'",[state,JSON.stringify(body),id]);
    requireThat(changed.changes,409,"Revisione già chiusa o superata");
    event(id,state,body);
  });
  const annotate = db.transaction((id:string,action:string,body:Record<string,unknown>) => {
    const item=get(id);
    if(action==="question" || action==="handoff" || action==="opinion"){
      const recipient=body.recipient?text(body.recipient):item.session;
      requireThat(recipient!=="operator" && db.query("SELECT 1 FROM items WHERE project=? AND session=?").get(item.project,recipient),403,"Sessione non disponibile per questo progetto");
      requireThat(action!=="question" || recipient===item.session,403);
      const ids=body.sources??[id];
      requireThat(Array.isArray(ids));
      const sources=[...new Set(ids.map(v=>text(v)))];
      for(const source of sources)requireThat(get(source).project===item.project,403);
      const seq=event(id,action,{text:text(body.text,32000),part:body.part?text(body.part):"",recipient,sources});
      db.run("INSERT INTO assignments VALUES(?,?)",[seq,recipient]);
      return;
    } else if(action==="link") {
      const target=get(text(body.target));
      requireThat(target.project===item.project && target.id!==id,403);
      const [a,b]=[id,target.id].sort();
      db.run("INSERT OR IGNORE INTO links VALUES(?,?)",[a,b]);
    } else if(action==="archive" || action==="bookmark") {
      const col=action==="archive"?"archived":"bookmark";
      db.run(`UPDATE items SET ${col}=? WHERE id=?`,[body.value?1:0,id]);
    } else {
      requireThat(["comment","question","task","done","reopen"].includes(action));
      text(body.text,32000);
      if(action==="done" || action==="reopen") requireThat(db.query("SELECT 1 FROM events WHERE item=? AND seq=? AND action='task'").get(id,Number(body.task)));
    }
    event(id,action,body);
  });
  function pending(project:string,session:string) {
    return db.query<{seq:number;item:string;action:string;body:string},[string,string]>(`SELECT e.seq,e.item,e.action,e.body,i.version,i.title,i.state FROM events e JOIN items i ON i.id=e.item
      LEFT JOIN assignments a ON a.seq=e.seq
      WHERE i.project=? AND coalesce(a.recipient,i.session)=? AND e.delivered IS NULL AND e.action IN ('approved','changes','cancelled','answered','question','comment','task','opinion','handoff') ORDER BY e.seq`).all(project,session).map(row=>{
        if(!["question","opinion","handoff"].includes(row.action))return row;
        const {sources}=JSON.parse(row.body);
        const context=(sources??[row.item]).map((id:string)=>{
          const item=get(id);
          requireThat(item.project===project,403);
          return {id,title:item.title,version:item.version,base:item.base,content:item.content};
        });
        return {...row,context};
      });
  }
  function acknowledge(project:string,session:string,seq:number,answer?:string) {
    const row=db.query<{action:string,delivered:number|null},[number,string,string]>(`SELECT action,delivered FROM events JOIN items ON items.id=events.item LEFT JOIN assignments a ON a.seq=events.seq WHERE events.seq=? AND project=? AND coalesce(a.recipient,session)=?`).get(seq,project,session);
    requireThat(row,404);
    if(row.delivered!==null) return;
    if(row.action==="question"||row.action==="opinion") text(answer,128000);
    else requireThat(answer===undefined);
    db.run("UPDATE events SET delivered=?,answer=? WHERE seq=? AND delivered IS NULL",[Date.now(),answer??null,seq]);
  }
  return {db,get,publish:publish.immediate,decide:decide.immediate,annotate:annotate.immediate,pending,acknowledge};
}
