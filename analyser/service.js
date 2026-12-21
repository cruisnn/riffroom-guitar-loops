import { AnalysisError, provider, readJson, validId } from "./magic.js";
import { normalize } from "./normalize.js";

const pages = "https://cruisnn.github.io";
const minute = 60000;
const wait = seconds => ({status:"processing", retryAfter:seconds});
const error = (code,retryAfter) => ({status:"error",code,retryAfter});

async function songTitle(id) {
  try {
    const url = new URL("https://www.youtube.com/oembed");
    url.searchParams.set("url","https://www.youtube.com/watch?v="+id);
    url.searchParams.set("format","json");
    const r = await fetch(url,{redirect:"error",credentials:"omit",signal:AbortSignal.timeout(4500)});
    if (r.ok) {
      const data = await readJson(r,32000);
      if (typeof data.title === "string") return data.title.replace(/[\u0000-\u001f]/g," ").slice(0,100);
    }
  } catch { /* Titles are optional. */ }
  return "";
}

// Single free instance. The guest budget applies to all visitors combined,
// independent of request headers, browser origin and claimed IP address.
export function createService({source=provider(), now=Date.now, title=songTitle, cloudOrigin=""}={}) {
  const jobs = new Map();
  let submissions=[], requests=[], reads=[], backoff=0;
  function cleanup(t) {
    for(const [id,job] of jobs) if(job.expires <= t) jobs.delete(id);
    submissions=submissions.filter(s=>s.time>t-60*minute);
    requests=requests.filter(s=>s.time>t-minute);
    reads=reads.filter(s=>s>t-minute);
  }
  function update(job,result,ttl) {
    job.result=result;
    job.expires=now()+ttl;
    delete job.check;
    return result;
  }
  function handleError(job,e) {
    const code=e instanceof AnalysisError ? e.code : "unavailable";
    if(code==="busy")backoff=now()+1000*e.retryAfter;
    if(job.check && ["busy","unavailable"].includes(code) && ++job.failures<=2){
      job.next=now()+1000*(e.retryAfter||12);
      return wait(e.retryAfter||12);
    }
    return update(job,error(code,e.retryAfter||undefined),minute);
  }
  async function progress(job,t) {
    if(job.result)return job.result;
    if(job.running||!job.check)return wait(6);
    if(Math.max(job.next,backoff)>t)return wait(Math.max(2,Math.ceil((Math.max(job.next,backoff)-t)/1000)));
    if(reads.length>=22)return wait(10);
    reads.push(t);
    job.running=true;
    try {
      const raw=await job.check();
      if(!raw){
        job.next=now()+6000;
        return wait(6);
      }
      const song=normalize(raw);
      if(!song)return update(job,error("no_chords"),5*minute);
      song.title=await job.title;
      return update(job,{status:"ready",song},60*minute);
    }catch(e){return handleError(job,e);}
    finally{job.running=false;}
  }
  async function analyse(id,poll,peer) {
    const t=now();
    if(jobs.has(id))return progress(jobs.get(id),t);
    if(poll)return error("expired");
    if(backoff>t)return error("busy",Math.ceil((backoff-t)/1000));
    if(submissions.length>=8)return error("budget",Math.ceil((submissions[0].time+60*minute-t)/1000));
    const recent=submissions.filter(s=>s.peer===peer&&s.time>t-10*minute);
    if(recent.length>=2)return error("budget",Math.ceil((recent[0].time+10*minute-t)/1000));
    if([...jobs.values()].filter(j=>!j.result).length>=2)return error("busy",30);
    submissions.push({time:t,peer});
    const job={expires:t+10*minute,next:t+6000,failures:0};
    jobs.set(id,job);
    try {
      job.check=await source.submit(id);
      job.title=Promise.resolve(title(id)).catch(()=>"");
      return wait(6);
    }catch(e){return handleError(job,e);}
  }
  return async function handle(request,peer="guest"){
    const url=new URL(request.url);
    const origin=cloudOrigin&&request.headers.get("origin")===cloudOrigin?cloudOrigin:pages;
    const headers={
      "Vary":"Origin",
      "Access-Control-Allow-Origin":origin, "Access-Control-Allow-Methods":"POST, OPTIONS",
      "Access-Control-Allow-Headers":"Content-Type", "Access-Control-Max-Age":"600",
      "Cache-Control":"no-store", "X-Content-Type-Options":"nosniff",
      "Content-Security-Policy":"default-src 'none'", "Referrer-Policy":"no-referrer"
    };
    const reply=(status,value)=>Response.json(value,{status,headers});
    if(request.method==="GET"&&url.pathname==="/health")return reply(200,{ok:true});
    if(url.pathname!=="/v1/loops"||url.search)return reply(404,error("path"));
    if(request.headers.get("origin")!==origin)return reply(403,error("origin"));
    if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
    if(request.method!=="POST"||request.headers.get("content-type")?.split(";")[0]!=="application/json")return reply(400,error("request"));
    const t=now();
    cleanup(t);
    if(requests.length>=100||requests.filter(r=>r.peer===peer).length>=32)return reply(429,error("busy",60));
    requests.push({time:t,peer});
    let body;
    try {body=await readJson(request,128);}catch{return reply(400,error("request"));}
    if(!validId(body?.id)||typeof body.poll!=="boolean"||Object.keys(body).length!==2)return reply(400,error("bad_id"));
    const result=await analyse(body.id,body.poll,peer);
    if(result.retryAfter)headers["Retry-After"]=String(result.retryAfter);
    return reply(result.status==="processing"?202:result.status==="ready"?200:
      result.code==="busy"||result.code==="budget"?429:result.code==="expired"?410:result.code==="unavailable"?503:422,result);
  };
}
