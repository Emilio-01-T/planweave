const model={id:"system",title:"Architettura",columns:[
  {id:"client",title:"Client",tiles:["Interfaccia"]},
  {id:"api",title:"API",tiles:["Servizio"]},
  {id:"data",title:"Dati",tiles:["Archivio"]}],
  links:[{id:"request",from:"client",to:"api",label:"HTTPS"},{id:"write",from:"api",to:"data",label:"SQL"}]};
export const templates={
  architecture:"```plannotator-diagram\n"+JSON.stringify(model,null,2)+"\n```",
  flow:"```mermaid\nsequenceDiagram\n  Operatore->>Server: Richiesta\n  Server-->>Operatore: Risposta\n```",
  decision:"## Contesto\n\n## Alternative\n\n## Decisione\n\n## Conseguenze\n\n## Come verificare",
  requirement:"## Obiettivo\n\n## Criteri di accettazione\n- [ ] \n\n## Prove e test",
  plan:"## Obiettivo\n\n## Cambiamenti\n\n## Rischi\n\n## Verifiche\n- [ ] \n\n## Ripristino"
};
export function renderMap(data,select,selected){
  const container=document.createElement("section");container.className="map";
  const controls=document.createElement("div"), viewport=document.createElement("div"), canvas=document.createElement("div");
  container.append(controls,viewport);viewport.append(canvas);
  const img=new Image();
  img.alt="Diagramma architetturale";
  img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(data.svg);
  canvas.append(img);
  let zoom=100;
  for(const delta of [-25,25]){
    const button=document.createElement("button");button.type="button";button.textContent=delta<0?"−":"+";
    button.onclick=()=>{zoom=Math.min(400,Math.max(50,zoom+delta));canvas.style.width=zoom+"%"};
    controls.append(button);
  }
  const list=document.createElement("select");list.setAttribute("aria-label","Componente");
  list.append(new Option("Seleziona un elemento…",""));
  const buttons=new Map();
  function choose(id){
    list.value=id;
    for(const [key,b] of buttons)b.classList.toggle("chosen",key===id);
    select?.(data.parts.find(part=>part.id===id),data.parts.filter(p=>p.from===id||p.to===id));
  }
  list.onchange=()=>choose(list.value);controls.append(list);
  for(const part of data.parts){
    const label=part.title+(part.change?" · "+part.change:"");
    const box=part.labelBox??part;
    const b=document.createElement("button");b.type="button";b.title=label;b.className=part.change;
    b.setAttribute("aria-label",label);
    b.style.left=100*box.x/data.width+"%";b.style.top=100*box.y/data.height+"%";
    b.style.width=100*box.w/data.width+"%";b.style.height=100*box.h/data.height+"%";
    b.onclick=()=>choose(part.id);
    buttons.set(part.id,b);list.append(new Option(label,part.id));canvas.append(b);
  }
  if(data.removed.length)controls.append(" Rimossi: "+data.removed.join(", "));
  if(data.problems.length)controls.append(" Verificare layout: "+data.problems.length+" avvisi");
  if(selected)choose(selected);
  return container;
}
