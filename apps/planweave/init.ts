import { randomBytes } from "node:crypto";
import { mkdirSync,realpathSync,writeFileSync,existsSync } from "node:fs";
import { resolve } from "node:path";

process.umask(0o077);
const args=process.argv.slice(2);
if(!args.length || args.length%2)throw Error("Uso: bun apps/planweave/init.ts progetto /percorso/workspace [progetto2 /percorso2]");
const dir=resolve(process.env.PLANWEAVE_DATA??".planweave");
const socket=resolve(process.env.PLANWEAVE_SOCKET??`${dir}/agent.sock`);
mkdirSync(dir,{recursive:true,mode:0o700});
const keys:Record<string,string>=Object.create(null);
const projects:Record<string,{project:string;key:string}>=Object.create(null);
for(let i=0;i<args.length;i+=2){
  const project=args[i],root=realpathSync(args[i+1]);
  if(!project.trim() || project.length>256 || keys[project] || projects[root])throw Error("Progetto o directory non valido o duplicato");
  keys[project]=randomBytes(32).toString("base64url");
  projects[root]={project,key:keys[project]};
}
const files=[`${dir}/projects.json`,`${dir}/plugin.json`];
if(files.some(f=>existsSync(f)))throw Error("Configurazione già presente: nessuna chiave sostituita");
writeFileSync(files[0],JSON.stringify(keys,null,2),{flag:"wx",mode:0o600});
writeFileSync(files[1],JSON.stringify({socket,state:`${dir}/client`,projects},null,2),{flag:"wx",mode:0o600});
console.log("Configurazione privata creata. Conservare separatamente dati e chiavi.");
