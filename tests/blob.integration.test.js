import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {store,service} from "../lib/storage.js";

test("production private Blob: open twice, concurrent reveal, no repeat and cleanup", {skip: process.env.VERCEL_ENV!=="production"}, async()=>{
  assert.ok(process.env.BLOB_READ_WRITE_TOKEN || (process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN), "private storage is not connected");
  let links=[];
  try {
    ({links}=await service.create({names:["QA ficticio A","QA ficticio B"],event:"Teste automatizado"}));
    const token=links[0].token;
    for(let i=0;i<2;i++){const status=await service.access(token,"status");assert(!Object.hasOwn(status,"friend"));}
    const results=await Promise.allSettled(Array.from({length:8},()=>service.access(token,"reveal")));
    assert.equal(results.filter(x=>x.status==="fulfilled").length,1);
    assert.equal(results.filter(x=>x.status==="rejected"&&x.reason.status===410).length,7);
    await assert.rejects(service.access(token,"status"),{status:410});
    await assert.rejects(service.access(token,"reveal"),{status:410});
    const consumed=await store.read("links/v2/"+createHash("sha256").update(token).digest("hex")+".json");
    assert.equal(consumed.data.used,true);assert(!Object.hasOwn(consumed.data,"friend"));assert(!Object.hasOwn(consumed.data,"name"));
  } finally {
    await Promise.all(links.map(({token})=>store.remove("links/v2/"+createHash("sha256").update(token).digest("hex")+".json")));
  }
});
