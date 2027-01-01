import {renderDiagram,type DiagramSpec} from "../../packages/diagrams/dist/index.js";
import { Problem,requireThat } from "./store";

export function spec(source:string):DiagramSpec {
  const json=source.match(/```plannotator-diagram\s*\n([\s\S]*?)\n```/)?.[1]??source;
  const data=JSON.parse(json);
  requireThat(data && typeof data==="object" && typeof data.title==="string");
  return data;
}
function parts(data:DiagramSpec) {
  const all=[...(data.columns??[]).flat(),...data.panels??[],...data.center??[],...data.ring??[],...data.groups??[],...data.links??[]];
  const result=new Map<string,string>();
  for(const entry of all){
    if(!entry.id)continue;
    const attributes=Object.entries(entry).filter(([key])=>!["x","y","width","via_x","via_y","lane","start","end","tone"].includes(key));
    result.set(entry.id,JSON.stringify(Object.fromEntries(attributes.sort(([a],[b])=>a.localeCompare(b)))));
  }
  return result;
}
export async function architecture(content:string,previous?:string) {
  try{
    const diagram=spec(content);
    const rendered=await renderDiagram(diagram);
    const current=parts(diagram);
    let before:Map<string,string>|undefined;
    if(previous)try{before=parts(spec(previous))}catch{/* Versione precedente in un altro formato. */}
    return {svg:rendered.svg,width:rendered.width,height:rendered.height,problems:rendered.problems,
      parts:rendered.parts.map(({points,...p})=>({...p,change:!before||!current.has(p.id)?"":!before.has(p.id)?"aggiunto":current.get(p.id)!==before.get(p.id)?"modificato":""})),
      removed:before?[...before.keys()].filter(id=>!current.has(id)):[]};
  }catch{throw new Problem(422,"Verifica il sorgente JSON del diagramma nativo. Per Mermaid usa la vista documento.")}
}
