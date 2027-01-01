import {Database} from "bun:sqlite";
import {existsSync,chmodSync,renameSync,rmSync} from "node:fs";
import {resolve} from "node:path";
import {createStore,requireThat} from "./store";

// The JSON file contains application data only. No plugin keys or paths.
const tables={
  items:["id","project","session","series","version","title","kind","content","state","created","base","branch","request","decision","draft","generation","archived","bookmark"],
  events:["seq","item","action","body","created","delivered","answer"],
  links:["a","b"],
  assignments:["seq","recipient"]
};
function verify(db:Database){
  requireThat(db.query("PRAGMA foreign_key_check").all().length===0);
  requireThat((db.query("PRAGMA integrity_check").get() as {integrity_check:string}).integrity_check==="ok");
  requireThat(!db.query("SELECT 1 FROM items a JOIN items b ON a.series=b.series WHERE a.project<>b.project OR a.session<>b.session").get());
  requireThat(!db.query("SELECT 1 FROM links JOIN items x ON x.id=a JOIN items y ON y.id=b WHERE x.project<>y.project").get());
}
export async function archive(operation:string,src:string,dest:string){
  requireThat(["backup","export","import","restore"].includes(operation) && src && dest);
  requireThat(existsSync(src) && !existsSync(dest) && !existsSync(dest+"-wal") && !existsSync(dest+"-shm"),409,"Verifica origine e destinazione: il ripristino richiede un percorso libero");
  const tmp=dest+"."+crypto.randomUUID();
  try{
    if(operation==="import"){
      const data=await Bun.file(src).json();
      requireThat(data.format==="planweave/1");
      const {db}=createStore(tmp);
      try{
        db.transaction(()=>{
          for(const [name,columns] of Object.entries(tables)){
            requireThat(Array.isArray(data[name]));
            const insert=db.prepare(`INSERT INTO ${name}(${columns.join(",")}) VALUES (${columns.map(()=>"?").join(",")})`);
            for(const row of data[name])insert.run(...columns.map(c=>row[c]));
          }
          verify(db);
        })();
        db.run("PRAGMA wal_checkpoint(TRUNCATE)");
      }finally{db.close()}
    }else{
      const db=new Database(src,{readonly:true});
      try{
        verify(db);
        if(operation==="export"){
          const snapshot=db.transaction(()=>Object.fromEntries(Object.keys(tables).map(name=>[name,db.query(`SELECT * FROM ${name}`).all()])))();
          await Bun.write(tmp,JSON.stringify({format:"planweave/1",...snapshot}));
        }else{
          db.run("VACUUM INTO ?",[tmp]);
          const copy=new Database(tmp,{readonly:true});
          try{verify(copy)}finally{copy.close()}
        }
      }finally{db.close()}
    }
    chmodSync(tmp,0o600);
    if(existsSync(dest))throw Error("Destinazione già occupata");
    renameSync(tmp,dest);
  }finally{for(const suffix of ["","-wal","-shm"])rmSync(tmp+suffix,{force:true})}
}
if(import.meta.main){
  process.umask(0o077);
  const [op,src,dest]=process.argv.slice(2);
  if(!src||!dest)throw Error("Uso: archive.ts backup|restore|export|import origine destinazione");
  await archive(op,resolve(src),resolve(dest));
  console.log("Archivio completato");
}
