import {get,put,del,BlobPreconditionFailedError} from "@vercel/blob";
import {makeService} from "./one-time.js";
const opts={access:"private",addRandomSuffix:false,contentType:"application/json",cacheControlMaxAge:60};
export const store={
  async create(path,data){await put(path,JSON.stringify(data),{...opts,allowOverwrite:false});},
  async read(path){
    const blob=await get(path,{access:"private",useCache:false});
    if(!blob)return null;
    if(blob.statusCode!==200||!blob.stream)throw Error("unexpected storage response");
    return {data:await new Response(blob.stream).json(),etag:blob.blob.etag};
  },
  async consume(path,etag){
    try{await put(path,JSON.stringify({used:true,consumedAt:new Date().toISOString()}),{...opts,allowOverwrite:true,ifMatch:etag});return true}
    catch(e){if(e instanceof BlobPreconditionFailedError)return false;throw e;}
  },
  async remove(path){await del(path);}
};
export const service=makeService(store);
