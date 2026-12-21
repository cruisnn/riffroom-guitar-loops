// This module can call only the documented public music-analysis endpoints.
// Keep provider job handles off the page and discard everything except timing and notes.
export const validId = value => typeof value === "string" && /^[\w-]{11}$/.test(value);
export class AnalysisError extends Error {
  constructor(code, retryAfter = 0) {
    super(code);
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export async function readJson(message, limit) {
  if (!message.body || Number(message.headers.get("content-length")) > limit) throw new AnalysisError("bad_data");
  const reader = message.body.getReader();
  let size = 0;
  const chunks = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new AnalysisError("bad_data");
    }
    chunks.push(value);
  }
  try { return JSON.parse(await new Blob(chunks).text()); }
  catch { throw new AnalysisError("bad_data"); }
}

export function provider(request = fetch) {
  async function api(path, data) {
    let response;
    try {
      response = await request("https://magic-chords.dev/api/v1/" + path, {
        method: data ? "POST" : "GET",
        headers: data ? {"Content-Type":"application/json"} : {},
        body: data ? JSON.stringify(data) : undefined,
        redirect:"error", credentials:"omit", signal: AbortSignal.timeout(25000)
      });
    } catch { throw new AnalysisError("unavailable"); }
    if (response.status === 429) throw new AnalysisError("busy", Math.max(8, Math.min(3600, Number(response.headers.get("Retry-After")) || 60)));
    if (response.status === 404 || response.status === 410) throw new AnalysisError("expired");
    if (response.status === 409) return {status:"processing"};
    if (response.status === 400 || response.status === 422) throw new AnalysisError("unsupported");
    if (!response.ok) throw new AnalysisError("unavailable");
    return readJson(response, path.endsWith("/result") ? 8 * 1024 * 1024 : 32 * 1024);
  }
  return {
    async submit(id) {
      if (!validId(id)) throw new AnalysisError("bad_id");
      const job = await api("analyze/url", {url:"https://www.youtube.com/watch?v=" + id, beat_tracking:true});
      if (typeof job?.job_id !== "string" || !/^[a-z0-9_-]{6,160}$/i.test(job.job_id)) throw new AnalysisError("bad_data");
      const handle = "jobs/" + job.job_id;
      return async () => {
        const state = await api(handle);
        if (["error","failed","cancelled","canceled","expired"].includes(state?.status)) throw new AnalysisError("unsupported");
        if (!["success","complete","completed","ready","finished","done"].includes(state?.status)) return null;
        const result = await api(handle + "/result");
        return result?.status === "processing" ? null : result;
      };
    }
  };
}
