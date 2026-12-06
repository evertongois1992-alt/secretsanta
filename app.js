function draw(names, blocked, randomInt) {
  const n=names.length;
  const order=Array.from({length:n},(_,i)=>i);
  const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
  const allowed=order.map(i=>shuffle(order.filter(j=>j!==i&&!blocked.has(i+":"+j))));
  const matched=Array(n).fill(-1);
  function visit(i,seen){for(const j of allowed[i]){if(seen.has(j))continue;seen.add(j);if(matched[j]===-1||visit(matched[j],seen)){matched[j]=i;return true}}return false}
  for(const i of shuffle([...order]))if(!visit(i,new Set()))throw Error("Não existe sorteio possível com essas restrições. Revise as exclusões.");
  const result=Array(n);matched.forEach((i,j)=>result[i]={name:names[i],friend:names[j]});return result;
}
"use strict";
const $=id=>document.getElementById(id);
const clean=s=>s.trim().replace(/\s+/g," ");
const normalize=s=>clean(s).normalize("NFKC").toLocaleLowerCase("pt-BR");
const readNames=()=> $("names").value.split(/\r?\n/).map(clean).filter(Boolean);
const showError=(id,e)=>{ $(id).textContent=e instanceof Error?e.message:String(e);$(id).hidden=false; };
const hide=id=>{$(id).hidden=true};
const b64=bytes=>{let s="";for(const b of bytes)s+=String.fromCharCode(b);return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")};
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
const randomInt=max=>{const a=new Uint32Array(1),limit=Math.floor(4294967296/max)*max;do{crypto.getRandomValues(a)}while(a[0]>=limit);return a[0]%max};
async function makeLink(payload){
  const raw=crypto.getRandomValues(new Uint8Array(32)),iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt"]);
  const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(JSON.stringify(payload)));
  const url=new URL("./",location.href);url.hash="revelar="+[b64(raw),b64(iv),b64(new Uint8Array(cipher))].join(".");return url.href;
}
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
function message(item){return "Olá, "+item.name+"! 🎁 Seu link individual do Amigo Secreto IBAN está pronto. Abra somente o seu link: "+item.url}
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
function parseBlocked(names){
  const map=new Map(names.map((n,i)=>[normalize(n),i])),blocked=new Set();
  for(const line of $("restrictions").value.split(/\r?\n/).map(clean).filter(Boolean)){
    const a=line.split("|").map(normalize);
    if(a.length!==2||!map.has(a[0])||!map.has(a[1])||a[0]===a[1])throw Error("Restrição inválida: "+line+". Use dois nomes da lista, separados por |.");
    const i=map.get(a[0]),j=map.get(a[1]);blocked.add(i+":"+j);blocked.add(j+":"+i);
  }
  return blocked;
}
$("names").addEventListener("input",()=>{$("count").textContent=readNames().length+" nomes"});
$("form").addEventListener("submit",async e=>{
  e.preventDefault();hide("error");
  if(links.length&&!confirm("Gerar um novo sorteio? Os links anteriores continuarão abrindo o resultado antigo. Compartilhe apenas os novos links."))return;
  const button=$("generate");button.disabled=true;
  try{
    if(!crypto.subtle)throw Error("Abra o site pelo endereço HTTPS publicado no GitHub Pages.");
    const names=readNames();
    if(names.length<2||names.length>200)throw Error("Informe entre 2 e 200 participantes.");
    if(names.some(n=>n.length>120))throw Error("Use nomes de até 120 caracteres.");
    if(new Set(names.map(normalize)).size!==names.length)throw Error("Há nomes repetidos. Diferencie os participantes antes de sortear.");
    const pairs=draw(names,parseBlocked(names),randomInt);
    const event=clean($("event").value),date=$("date").value,budget=clean($("budget").value);
    const next=await Promise.all(pairs.map(async p=>({name:p.name,url:await makeLink({...p,event,date,budget})})));
    links=next;$("status").textContent="";display(links);
  }catch(e){showError("error",e)}finally{button.disabled=false}
});
$("save").addEventListener("click",()=>{
  const blob=new Blob([links.map(p=>p.name+"\n"+p.url).join("\n\n")],{type:"text/plain;charset=utf-8"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="amigo-secreto-iban-links.txt";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
async function recipient(){
  hide("organizer");$("recipient").hidden=false;
  try{
    const data=await openLink(location.hash.slice("#revelar=".length));
    $("greeting").textContent="Olá, "+data.name+"!";
    const date=typeof data.date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(data.date)?data.date.split("-").reverse().join("/"):"";
    $("eventInfo").textContent=[data.event,date,data.budget&&"Valor sugerido: "+data.budget].filter(Boolean).join(" • ");
    $("reveal").addEventListener("click",()=>{$("friendName").textContent=data.friend;hide("reveal");hide("revealInfo");$("friendBox").hidden=false});
  }catch{hide("reveal");hide("revealInfo");showError("revealError","Este link não é válido ou está incompleto. Peça ao organizador para enviá-lo novamente.")}
}
if(location.hash.startsWith("#revelar="))recipient();
