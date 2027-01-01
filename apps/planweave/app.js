"use strict";
import {templates,renderMap} from "./map.js";
let partId="";
const $=s=>document.querySelector(s);
const kinds={plan:"Piani",document:"Documenti",review:"Code Review",architecture:"Architettura",requirement:"Requisiti",decision:"Decisioni",task:"Attività",guide:"Guide"};
const states={pending:"In attesa",approved:"Approvato",changes:"Modifiche richieste",cancelled:"Annullato",superseded:"Superato",answered:"Risposto"};
const events={...states,published:"Pubblicato",link:"Collegamento",comment:"Commento",question:"Ask this session",opinion:"Parere AI",handoff:"Passaggio di consegne",task:"Attività",done:"Completata",reopen:"Riaperta",archive:"Archivio",bookmark:"Segnalibro"};
const mobile=matchMedia("(max-width:960px)");
let rows=[],current,projects=[],filter="inbox",pin="",timer,requestNumber=0,editParent="";
const dom=(tag,label)=>{const n=document.createElement(tag);n.textContent=label;return n};
const button=(label,fn)=>{const b=dom("button",label);b.onclick=fn;return b};
function options(el,entries,value) {
  el.replaceChildren(...entries.map(([key,label])=>new Option(label,key)));
  if(value!==undefined) el.value=value;
}
function notify(message){
  clearTimeout(timer);$("output").textContent=message;$("output").hidden=false;
  timer=setTimeout(()=>$("output").hidden=true,5500);
}
window.addEventListener("unhandledrejection",e=>notify(e.reason.message));
async function api(url,body) {
  const res=await fetch(url,body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{});
  const result=await res.json();
  if(!res.ok) throw new Error(result.error||"Errore di rete");
  return result;
}
function draw(){
  const list=$("#items"), project=$("#projects").value;
  list.replaceChildren();
  for(const item of rows){
    if(project && item.project!==project) continue;
    if(filter==="archive"?!item.archived:item.archived) continue;
    if(filter==="inbox" && item.state!=="pending") continue;
    if(filter==="star" && !item.bookmark)continue;
    if(kinds[filter] && item.kind!==filter)continue;
    const b=button((item.bookmark?"★ ":"")+item.title,()=>{location.hash=item.id;if(mobile.matches)$("nav").hidden=true});
    b.classList.toggle("active",item.id===current?.id);
    b.append(dom("small",`${item.project} · ${kinds[item.kind]} · v${item.version}`),dom("small",states[item.state]));
    list.append(b);
  }
  if(!list.children.length)list.append(dom("p","Nessun elemento in questa vista."));
  for(const b of $("#filters").children)b.classList.toggle("active",b.dataset.filter===filter);
}
async function refresh(){
  const ticket=++requestNumber;
  const data=await api("/api/items?q="+encodeURIComponent($("#search").value));
  if(ticket!==requestNumber)return;
  rows=data.items;projects=data.projects;
  options($("#projects"),[["","Tutti i progetti"],...projects.map(p=>[p,p])],$("#projects").value);
  draw();
}
function frame(id){
  const child=dom("iframe","");child.title="Revisione "+id;child.src=`/r/${id}/editor`;return child;
}
async function openItem(){
  const [id,part]=location.hash.slice(1).split("/");
  if(!id){current=null;$("#toolbar").hidden=$("aside").hidden=true;$("#panes").replaceChildren();draw();return}
  if(!/^[a-f0-9-]+$/.test(id))return;
  const item=await api(`/r/${id}/detail`);
  if(location.hash.split("/")[0]!=="#"+id)return;
  if(current?.id!==id){
    if(current?.project!==item.project)pin="";
    partId="";$("#selection").replaceChildren();
    $("#map").textContent="Mappa";$("#mode").value="comment";$("#context").hidden=true;
    $("#panes").replaceChildren(...(pin && pin!==id?[frame(pin)]:[]),frame(id));
    if(mobile.matches)$("nav").hidden=true;
    $("#message textarea").value=localStorage.getItem("note:"+id)||"";
  }
  current=item;
  $("#map").hidden=!item.content.includes("```plannotator-diagram");
  if(part && !$("#map").hidden && partId!==decodeURIComponent(part))await showMap(decodeURIComponent(part));
  $("#toolbar").hidden=false;$("#title").textContent=item.title;$("#state").textContent=states[item.state];
  $("#star").textContent=item.bookmark?"★":"☆";
  $("#split").textContent=pin?"Chiudi confronto":"Affianca";
  options($("#versions"),item.versions.map(v=>[v.id,"v"+v.version]),id);
  $("#actions").replaceChildren(button(item.archived?"Ripristina":"Archivia",()=>action("archive",{value:!item.archived})),
    button("Esporta",()=>download(item)),button("Sorgente",()=>compose(item,true)));
  if(item.session==="operator" && item.version===item.versions.length)$("#actions").append(button("Nuova versione",()=>compose(item)));
  if(item.state==="pending")$("#actions").append(button("Annulla revisione",async()=>{
    if(confirm("Annullare questa revisione?")){await api(`/r/${id}/cancel`,{});await sync()}
  }));
  $("#links").replaceChildren(...item.links.map(l=>button(`${l.title} · v${l.version}`,()=>location.hash=l.id)));
  options($("#related"),rows.filter(r=>r.project===item.project && r.id!==id).map(r=>[r.id,`${r.title} · v${r.version}`]));
  $("#timeline").replaceChildren(dom("small",[item.project,item.branch,item.base].filter(Boolean).join(" · ")));
  for(const e of item.events){
    const data=JSON.parse(e.body);
    const entry=dom("article","");
    entry.append(dom("small",`${events[e.action]} · ${new Date(e.created).toLocaleString()}`));
    entry.append(dom("div",data.text||data.feedback||data.notes||""));
    if(data.part)entry.append(button(data.part,()=>showMap(data.part)));
    if(e.answer)entry.append(dom("p",e.answer));
    if(data.recipient)entry.append(dom("small",`${data.recipient} · ${e.delivered?"Ricevuto":"In attesa della sessione"}`));
    for(const source of data.sources??[])entry.append(button("Fonte "+source.slice(0,8),()=>location.hash=source));
    if(e.action==="task"){
      const last=item.events.findLast(other=>JSON.parse(other.body).task===e.seq);
      const done=last?.action==="done";
      entry.append(button(done?"✓ Riapri":"Completa",()=>action(done?"reopen":"done",{task:e.seq,text:data.text})));
    }
    $("#timeline").append(entry);
  }
  $("#mode option[value=question]").disabled=item.session==="operator";
  if(item.session==="operator")$("#mode").value="comment";
  draw();
}
async function showMap(selected){
  const id=current.id;
  const data=await api(`/r/${id}/diagram`);
  if(current.id!==id)return;
  const map=renderMap(data,(part,edges)=>{
    partId=part?.id||"";
    history.replaceState(null,"","#"+id+(partId?"/"+encodeURIComponent(partId):""));
    const box=$("#selection");box.replaceChildren();
    if(!part)return;
    $("aside").hidden=false;
    box.append(dom("strong",part.title),dom("small"," · "+part.id));
    for(const edge of edges)box.append(dom("div",`${edge.from} → ${edge.to}: ${edge.title}`));
    for(const ref of part.refs){
      box.append(dom("div",ref.kind==="file"?`${ref.path}:${ref.start||1}`:ref.title));
    }
    box.append(button("Analizza impatto",()=>{
      $("#message textarea").value=`Quali effetti avrebbe una modifica a ${part.title}? Distingui le prove dalle ipotesi e indica i test coinvolti.`;
      $("#mode").value=current.session!=="operator"?"question":"opinion";
      prepareContext();
      $("#message textarea").focus();
    }));
  },selected);
  $("#panes").lastElementChild.replaceWith(map);
  $("#map").textContent="Documento";
}
$("#map").onclick=()=>{
  if(!$("#panes .map"))return showMap();
  partId="";history.replaceState(null,"","#"+current.id);
  $("#panes .map").replaceWith(frame(current.id));$("#selection").replaceChildren();$("#map").textContent="Mappa";
};
function download(item){
  const a=dom("a","");a.download=item.id+".json";a.href=URL.createObjectURL(new Blob([JSON.stringify(item,null,2)],{type:"application/json"}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
async function sync(){await refresh();await openItem()}
async function action(action,body){await api(`/r/${current.id}/action`,{action,...body});await sync()}
function compose(item,read=false){
  const form=$("#compose"), fields=form.elements;
  editParent=item?.id||"";
  $("#preview").replaceChildren();$("#template").value="";$("#template").hidden=!!item;
  options(fields.project,projects.map(p=>[p,p]),item?.project||$("#projects").value||projects[0]);
  options(fields.kind,Object.entries(kinds),item?.kind||"document");
  fields.title.value=item?.title||"";fields.content.value=item?.content||"";
  fields.kind.disabled=fields.project.disabled=!!item;
  fields.content.readOnly=fields.title.readOnly=read;
  $("#compose h2").textContent=read?"Sorgente":item?"Nuova versione":"Nuovo contenuto";
  $("footer button:last-child").hidden=read;
  $("dialog").showModal();
}
$("#template").onchange=e=>{
  const key=e.target.value,f=$("#compose").elements;
  if(key && (!f.content.value || confirm("Sostituire la bozza con il modello?"))){
    f.content.value=templates[key];f.kind.value=key==="flow"?"architecture":key;
  }
};
$("#previewButton").onclick=async()=>{
  const data=await api("/api/preview",{content:$("#compose textarea").value});
  $("#preview").replaceChildren(renderMap(data));
};
$("#compose").onsubmit=async e=>{
  e.preventDefault();const f=e.target.elements;
  if(f.content.readOnly)return;
  const row=await api("/api/create",{project:f.project.value,title:f.title.value,kind:f.kind.value,content:f.content.value,parent:editParent,request:crypto.randomUUID()});
  $("dialog").close();location.hash=row.id;await refresh();
};
$("#message textarea").oninput=e=>localStorage.setItem("note:"+current.id,e.target.value);
function prepareContext(){
  const mode=$("#mode").value;
  $("#context").hidden=!["question","opinion","handoff"].includes(mode);
  if($("#context").hidden)return;
  const available=rows.filter(r=>r.project===current.project);
  const sessions=new Set(available.map(r=>r.session).filter(s=>s!=="operator"));
  const recipient=$("#recipient");
  options(recipient,mode==="question"?[[current.session,current.session]]:[["","Scegli una sessione…"],...[...sessions].map(s=>[s,s])]);
  recipient.disabled=mode==="question";
  const sources=$("#sources");sources.replaceChildren();
  function estimate(){
    const selected=[...sources.querySelectorAll("input:checked")];
    const size=selected.reduce((sum,n)=>sum+Number(n.dataset.chars),0);
    $("#estimate").textContent=`${selected.length} fonti · circa ${Math.ceil(size/4)} token`;
  }
  for(const item of [current,...available.filter(r=>r.id!==current.id)]){
    const label=dom("label",""),check=dom("input","");
    check.type="checkbox";check.value=item.id;check.checked=item.id===current.id;
    check.dataset.chars=item.chars??item.content.length;check.onchange=estimate;
    label.append(check,`${item.title} · v${item.version}`);sources.append(label);
  }
  estimate();
}
$("#mode").onchange=prepareContext;
$("#message").onsubmit=async e=>{
  e.preventDefault();const field=$("#message textarea"),id=current.id,value=field.value;
  const data={text:value,part:partId};
  if(!$("#context").hidden){
    data.recipient=$("#recipient").value;
    if(!data.recipient)return notify("Scegli la sessione del progetto a cui inviare il messaggio");
    data.sources=[...$("#sources input:checked")].map(n=>n.value);
  }
  await action($("#mode").value,data);
  if(current.id===id && field.value===value){field.value="";localStorage.removeItem("note:"+id)}
};
$("#create").onclick=()=>compose();
$("#dismiss").onclick=()=>$("dialog").close();
$("#star").onclick=()=>action("bookmark",{value:!current.bookmark});
$("#link").onclick=()=>action("link",{target:$("#related").value});
$("#split").onclick=()=>{
  if(pin){pin="";$("#panes").replaceChildren(frame(current.id))}
  else{pin=current.id;$("nav").hidden=false;notify("Scegli una seconda revisione dello stesso progetto")}
  $("#split").textContent=pin?"Chiudi confronto":"Affianca";
};
$("#details").onclick=()=>{$("aside").hidden=!$("aside").hidden;if(mobile.matches)$("nav").hidden=true};
$("#menu").onclick=()=>{$("nav").hidden=!$("nav").hidden;if(mobile.matches)$("aside").hidden=true};
$("#versions").onchange=e=>location.hash=e.target.value;
$("#projects").onchange=draw;
for(const [id,label] of Object.entries({inbox:"Inbox",all:"Tutti",...kinds,star:"Preferiti",archive:"Archivio"})){
  const b=button(label,()=>{filter=id;draw()});b.dataset.filter=id;$("#filters").append(b);
}
$("#search").oninput=()=>{filter="all";$("nav").hidden=false;refresh()};
window.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();$("#search").focus()}};
$("#theme").onclick=()=>{document.documentElement.style.colorScheme=localStorage.theme=getComputedStyle(document.documentElement).colorScheme==="dark"?"light":"dark"};
document.documentElement.style.colorScheme=localStorage.theme||"light dark";
window.onmessage=e=>{
  if(e.origin!==location.origin || ![...document.querySelectorAll("iframe")].some(f=>f.contentWindow===e.source))return;
  if(e.data?.id){notify(e.data.conflict?"Versione in conflitto. Conserva la bozza prima di ricaricare.":"Decisione salvata");sync()}
};
window.onhashchange=openItem;
sync();
setInterval(()=>{if(!document.hidden && !$("dialog").open && !["INPUT","TEXTAREA","SELECT"].includes(document.activeElement.tagName))sync()},15000);
