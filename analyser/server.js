import { createServer } from "node:http";
import { isIP } from "node:net";
import { readFileSync } from "node:fs";
import { createService } from "./service.js";

const port = Number(process.env.PORT || 8787);
const hosted = process.env.RENDER === "true";
const cloudOrigin = hosted ? process.env.RENDER_EXTERNAL_URL || "" : "";
const publicRender = /^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(cloudOrigin);
const analyse = createService({cloudOrigin});
// Render serves just the interface. The large static audio/model bundle is
// fetched directly from GitHub Pages and verified by the browser.
const home = hosted ? readFileSync(new URL("../index.html",import.meta.url),"utf8")
  .replace('const songEndpoint="";','const songEndpoint="/v1/loops";') : null;
const server = createServer({ maxHeaderSize: 8192, requestTimeout: 12000, headersTimeout: 8000 }, async (req,res)=>{
  if(home && (req.method==="GET"||req.method==="HEAD") && (req.url==="/"||req.url==="/index.html")){
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"public, max-age=600","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"});
    res.end(req.method==="GET"?home:"");
    return;
  }
  if (!["GET","POST","OPTIONS"].includes(req.method) ||
      !["/health","/v1/loops"].includes(req.url) || Number(req.headers["content-length"]) > 128) {
    res.writeHead(400,{"Connection":"close"}).end();
    return;
  }
  try {
    const fwd = req.headers["x-forwarded-for"]?.split(",").at(-1).trim();
    const peer = hosted && isIP(fwd) ? fwd : req.socket.remoteAddress;
    const init={method:req.method,headers:{"content-type":req.headers["content-type"]||"",origin:req.headers.origin||""}};
    if(req.method==="POST"){
      const chunks=[];
      let size=0;
      for await (const chunk of req){
        size+=chunk.length;
        if(size>128){res.writeHead(413,{"Connection":"close"}).end();return;}
        chunks.push(chunk);
      }
      init.body=Buffer.concat(chunks);
    }
    const out=await analyse(new Request("https://service.invalid"+req.url,init),peer);
    res.writeHead(out.status,Object.fromEntries(out.headers));
    res.end(Buffer.from(await out.arrayBuffer()));
  } catch {res.writeHead(503,{"Connection":"close"}).end();}
});
server.maxConnections=80;
server.maxRequestsPerSocket=60;
server.listen(port,publicRender?"0.0.0.0":"127.0.0.1",()=>console.log("Riffroom analyser ready"));
