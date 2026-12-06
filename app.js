"use strict";
const $=id=>document.getElementById(id);
const clean=s=>s.trim().replace(/\s+/g," ");
const normalize=s=>clean(s).normalize("NFKC").toLocaleLowerCase("pt-BR");
const readNames=()=> $("names").value.split(/\r?\n/).map(clean).filter(Boolean);
const showError=(id,e)=>{ $(id).textContent=e instanceof Error?e.message:String(e);$(id).hidden=false; };
const hide=id=>{$(id).hidden=true};
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
async function openLink(token){
  if(token.length>20000)throw Error("Link inválido.");
  const parts=token.split(".");if(parts.length!==3)throw Error("Link inválido.");
  const [raw,iv,cipher]=parts.map(unb64);
  const key=await crypto.subtle.importKey("raw",raw,"AES-GCM",false,["decrypt"]);
  const data=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv},key,cipher)));
  if(!data||typeof data.name!=="string"||typeof data.friend!=="string")throw Error("Link inválido.");return data;
}
function copy(text){
  if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(text);
  const el=document.createElement("textarea");el.value=text;el.style.position="fixed";el.style.opacity="0";document.body.append(el);el.select();const ok=document.execCommand("copy");el.remove();return ok?Promise.resolve():Promise.reject(Error("Não foi possível copiar."));
}
let links=[];
function message(item){return "Olá, "+item.name+"! 🎁 Seu link individual do Amigo Secreto IBAN está pronto. Revele apenas quando estiver preparado: só é possível revelar uma vez. "+item.url}
function display(items){
  const container=$("links");container.replaceChildren();
  for(const item of items){
    const row=document.createElement("div");row.className="person";const name=document.createElement("strong");name.textContent=item.name;
    const actions=document.createElement("div");actions.className="actions";
    const btn=document.createElement("button");btn.type="button";btn.className="secondary";btn.textContent="Copiar link";btn.addEventListener("click",async()=>{try{await copy(item.url);$("status").textContent="Link de "+item.name+" copiado."}catch{window.prompt("Copie o link individual:",item.url)}});
    const share=document.createElement("a");share.className="share";share.textContent="WhatsApp";share.href="https://wa.me/?text="+encodeURIComponent(message(item));share.target="_blank";share.rel="noopener noreferrer";
    actions.append(btn,share);row.append(name,actions);container.append(row);
  }
  $("results").hidden=false;$("results").scrollIntoView({behavior:"smooth",block:"start"});
}
$("names").addEventListener("input",()=>{$("count").textContent=readNames().length+" nomes"});
$("form").addEventListener("submit",async e=>{
  e.preventDefault();hide("error");
  if(links.length&&!confirm("Gerar um novo sorteio? Os links anteriores não serão cancelados. Compartilhe apenas os novos links."))return;
  const button=$("generate");button.disabled=true;
  try{
    const names=readNames();
    if(names.length<2||names.length>200)throw Error("Informe entre 2 e 200 participantes.");
    if(names.some(n=>n.length>120))throw Error("Use nomes de até 120 caracteres.");
    if(new Set(names.map(normalize)).size!==names.length)throw Error("Há nomes repetidos. Diferencie os participantes antes de sortear.");
    const event=clean($("event").value),date=$("date").value,budget=clean($("budget").value);
    const data=await request("/api/draw",{names,event,date,budget,restrictions:$("restrictions").value});
    const next=data.links.map(item=>{const url=new URL("./",location.href);url.hash="presente="+item.token;return {name:item.name,url:url.href}});
    links=next;$("status").textContent="";display(links);
  }catch(e){showError("error",e)}finally{button.disabled=false}
});
$("save").addEventListener("click",()=>{
  const blob=new Blob([links.map(p=>p.name+"\n"+p.url).join("\n\n")],{type:"text/plain;charset=utf-8"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="amigo-secreto-iban-links.txt";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});

async function request(path,body){
  const response=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify(body)});
  let data;try{data=await response.json()}catch{throw Error("Serviço temporariamente indisponível. Tente novamente.")}
  if(!response.ok){const e=Error(data.error||"Não foi possível concluir.");e.status=response.status;throw e;}return data;
}
function showDetails(data){
  $("greeting").textContent="Olá, "+data.name+"!";
  const date=typeof data.date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(data.date)?data.date.split("-").reverse().join("/"):"";
  $("eventInfo").textContent=[data.event,date,data.budget&&"Valor sugerido: "+data.budget].filter(Boolean).join(" • ");
}
function consumed(){
  hide("reveal");hide("revealInfo");hide("friendBox");$("friendName").textContent="";
  $("greeting").textContent="Presente já revelado!";$("eventInfo").textContent="";
  document.querySelector(".gift").textContent="🔒";
  showError("revealError","Este amigo secreto já foi revelado. Para preservar o sigilo do sorteio, não é possível visualizar o resultado novamente.");
}
function unavailable(e){hide("reveal");hide("revealInfo");showError("revealError",e.message||"Este link não é válido ou está incompleto.");}
async function recipient(){
  hide("organizer");$("recipient").hidden=false;
  const token=location.hash.slice("#presente=".length),button=$("reveal");
  try{
    const data=await request("/api/link",{token,action:"status"});showDetails(data);button.disabled=false;
  }catch(e){if(e.status===410)consumed();else unavailable(e);return}
  button.addEventListener("click",async()=>{
    if(!confirm("Você só poderá revelar uma vez. Está pronto para ver o nome e anotá-lo?"))return;
    button.disabled=true;hide("revealError");
    try{
      const data=await request("/api/link",{token,action:"reveal"});
      $("friendName").textContent=data.friend;hide("reveal");hide("revealInfo");$("friendBox").hidden=false;
    }catch(e){if(e.status===410)consumed();else if(e.status===404)unavailable(e);else{showError("revealError",e.message);button.disabled=false;}}
  });
  window.addEventListener("pagehide",()=>{if(!$("friendBox").hidden)consumed();});
  window.addEventListener("pageshow",event=>{if(event.persisted)location.reload();});
}
async function legacyRecipient(){
  hide("organizer");$("recipient").hidden=false;
  try{
    const data=await openLink(location.hash.slice("#revelar=".length));showDetails(data);
    $("revealInfo").textContent="Link antigo: foi criado antes da proteção de uso único. Solicite um novo sorteio para usar a proteção.";
    $("reveal").disabled=false;
    $("reveal").addEventListener("click",()=>{$("friendName").textContent=data.friend;hide("reveal");hide("revealInfo");$("friendBox").querySelector("p:last-child").textContent="Este link antigo não possui bloqueio de uso único."; $("friendBox").hidden=false;});
  }catch{unavailable(Error("Este link não é válido ou está incompleto."));}
}
if(location.hash.startsWith("#presente="))recipient();
else if(location.hash.startsWith("#revelar="))legacyRecipient();
