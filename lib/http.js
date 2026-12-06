import {HttpError} from "./one-time.js";
export function endpoint(fn){
  return async function(req,res){
    res.setHeader("Cache-Control","no-store, private, max-age=0");
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("Referrer-Policy","no-referrer");
    if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"Método não permitido."});}
    if(!String(req.headers["content-type"]??"").startsWith("application/json"))return res.status(415).json({error:"Formato inválido."});
    const length=Number(req.headers["content-length"]??0);
    if(length>100000)return res.status(413).json({error:"Solicitação muito grande."});
    try {
      let body=req.body;if(typeof body==="string")body=JSON.parse(body);
      if(!body||typeof body!=="object"||Array.isArray(body))throw new HttpError(400,"Solicitação inválida.");
      if(Buffer.byteLength(JSON.stringify(body),"utf8")>100000)throw new HttpError(413,"Solicitação muito grande.");
      return res.status(200).json(await fn(body));
    }catch(e){
      if(e instanceof HttpError)return res.status(e.status).json({error:e.message});
      if(e instanceof SyntaxError)return res.status(400).json({error:"Solicitação inválida."});
      // Never log names, draw results, tokens or credentials.
      return res.status(503).json({error:"Serviço temporariamente indisponível. Se o link já tiver sido revelado, ele não poderá ser aberto novamente."});
    }
  };
}
