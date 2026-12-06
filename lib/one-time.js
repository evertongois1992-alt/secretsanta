import {createHash, randomBytes, randomInt} from "node:crypto";

export class HttpError extends Error {
  constructor(status,message){super(message);this.status=status;}
}
export const clean=s=>s.trim().replace(/\s+/g," ");
const norm=s=>clean(s).normalize("NFKC").toLocaleLowerCase("pt-BR");
const checkString=(s,max,label)=>{if(typeof s!=="string"||s.length>max)throw new HttpError(400,label+" inválido.");return clean(s);};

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

export function validateDraw(body){
  if(!body||typeof body!=="object"||!Array.isArray(body.names)||body.names.length<2||body.names.length>200)throw new HttpError(400,"Informe entre 2 e 200 participantes.");
  const names=body.names.map(n=>checkString(n,120,"Nome"));
  if(names.some(n=>!n)||new Set(names.map(norm)).size!==names.length)throw new HttpError(400,"Use nomes diferentes e não vazios.");
  const event=checkString(body.event??"",100,"Evento"),budget=checkString(body.budget??"",60,"Valor"),date=checkString(body.date??"",10,"Data");
  if(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new HttpError(400,"Data inválida.");
  const restrictions=body.restrictions??"";
  if(typeof restrictions!=="string"||restrictions.length>18000)throw new HttpError(400,"Restrições inválidas.");
  const map=new Map(names.map((n,i)=>[norm(n),i])),blocked=new Set();
  for(const line of restrictions.split(/\r?\n/).map(clean).filter(Boolean)){
    const a=line.split("|").map(norm);
    if(a.length!==2||!map.has(a[0])||!map.has(a[1])||a[0]===a[1])throw new HttpError(400,"Restrição inválida: "+line+". Use dois nomes da lista, separados por |.");
    const i=map.get(a[0]),j=map.get(a[1]);blocked.add(i+":"+j);blocked.add(j+":"+i);
  }
  let pairs;try{pairs=draw(names,blocked,randomInt)}catch(e){throw new HttpError(400,e.message)}
  return {pairs,event,date,budget};
}
const pathFor=token=>"links/v2/"+createHash("sha256").update(token).digest("hex")+".json";
function validateToken(token){if(typeof token!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(token))throw new HttpError(404,"Link inválido ou incompleto.");return pathFor(token);}
export function makeService(store){
  return {
    async create(body){
      const {pairs,event,date,budget}=validateDraw(body),entries=pairs.map(p=>({name:p.name,token:randomBytes(32).toString("base64url"),data:{...p,event,date,budget,used:false}})),written=[];
      try {
        for(let i=0;i<entries.length;i+=12){
          const results=await Promise.allSettled(entries.slice(i,i+12).map(async item=>{const path=pathFor(item.token);await store.create(path,item.data);written.push(path);}));
          if(results.some(r=>r.status==="rejected"))throw Error("storage write failed");
        }
      }catch(e){await Promise.allSettled(written.map(path=>store.remove(path)));throw new HttpError(503,"Não foi possível salvar o sorteio. Tente novamente.");}
      return {links:entries.map(({name,token})=>({name,token}))};
    },
    async access(token,action){
      const path=validateToken(token);
      if(action!=="status"&&action!=="reveal")throw new HttpError(400,"Ação inválida.");
      const record=await store.read(path);
      if(!record)throw new HttpError(404,"Link inválido ou incompleto.");
      if(record.data.used)throw new HttpError(410,"Este amigo secreto já foi revelado.");
      const {name,event,date,budget,friend}=record.data;
      if(action==="status")return {name,event,date,budget};
      // Commit the consume marker BEFORE returning the name. CAS protects against simultaneous clicks.
      if(!record.etag)throw Error("missing storage etag");
      const won=await store.consume(path,record.etag);
      if(!won)throw new HttpError(410,"Este amigo secreto já foi revelado.");
      return {name,event,date,budget,friend};
    }
  };
}
