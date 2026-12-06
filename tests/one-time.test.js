import test from "node:test";
import assert from "node:assert/strict";
import {makeService} from "../lib/one-time.js";
function fixture(){
  const map=new Map();let version=0;
  const store={
    async create(path,data){assert(!map.has(path));map.set(path,{data:structuredClone(data),etag:String(++version)});},
    async read(path){const r=map.get(path);return r?structuredClone(r):null;},
    async consume(path,etag){const r=map.get(path);if(!r||r.etag!==etag)return false;map.set(path,{data:{used:true},etag:String(++version)});return true;},
    async remove(path){map.delete(path);}
  };
  return {svc:makeService(store),map,store};
}
const group={names:["Ana","João","Maria","Pedro"],event:"Teste",date:"2026-12-20",budget:"R$ 50",restrictions:"Ana | João"};
test("organizer only receives opaque tokens, never pairings; opening status twice does not consume",async()=>{
  const {svc}=fixture(),r=await svc.create(group);assert.equal(r.links.length,4);
  for(const l of r.links){assert.deepEqual(Object.keys(l).sort(),["name","token"]);assert.match(l.token,/^[A-Za-z0-9_-]{43}$/);for(let i=0;i<2;i++){const s=await svc.access(l.token,"status");assert.equal(s.name,l.name);assert(!Object.hasOwn(s,"friend"));}}
});
test("no self-pairing, no duplicate recipients, both exclusion directions honored",async()=>{
  for(let i=0;i<30;i++){const {svc}=fixture(),r=await svc.create(group);const draws=await Promise.all(r.links.map(l=>svc.access(l.token,"reveal")));assert.equal(new Set(draws.map(x=>x.friend)).size,4);for(const p of draws){assert.notEqual(p.name,p.friend);assert(!(p.name==="Ana"&&p.friend==="João"));assert(!(p.name==="João"&&p.friend==="Ana"));}}
});
test("simultaneous clicks: only one result ever succeeds; marker contains no names",async()=>{
  const {svc,map}=fixture(),r=await svc.create(group),token=r.links[0].token;
  const tries=await Promise.allSettled(Array.from({length:30},()=>svc.access(token,"reveal")));
  assert.equal(tries.filter(x=>x.status==="fulfilled").length,1);
  assert.equal(tries.filter(x=>x.status==="rejected"&&x.reason.status===410).length,29);
  await assert.rejects(svc.access(token,"status"),{status:410});await assert.rejects(svc.access(token,"reveal"),{status:410});
  assert.equal([...map.values()].filter(x=>x.data.used).length,1);assert.deepEqual([...map.values()].find(x=>x.data.used).data,{used:true});
});
test("invalid and unknown tokens fail; impossible draw and duplicates are rejected",async()=>{
  const {svc}=fixture();await assert.rejects(svc.access("bad","reveal"),{status:404});await assert.rejects(svc.access("a".repeat(43),"status"),{status:404});await assert.rejects(svc.create({names:["Ana","ana"]}),{status:400});await assert.rejects(svc.create({names:["A","B"],restrictions:"A | B"}),{status:400});
});
test("a failed write never returns partial links and cleans successful writes",async()=>{
  const {svc,map,store}=fixture(),create=store.create;let calls=0;store.create=async(...args)=>{if(++calls===2)throw Error("failure");return create(...args);};await assert.rejects(svc.create(group),{status:503});assert.equal(map.size,0);
});
