// Gemini navigation planner. No conversation text, symptoms, documents, IDs or
// authentication tokens are accepted or forwarded. The output is only menu IDs.
const TASKS = Object.freeze({
  start: 'start an educational case and answer the app questions',
  prescriptions: 'open the prescription registry and compare pharmacist-confirmed quotes',
  voice: 'find the microphone button and review the transcript',
  camera: 'attach or capture a document in My Case',
  samples: 'browse fictional sample cases',
  language: 'switch the interface between English and Bangla',
  methodology: 'open the safety and privacy information',
  impact: 'open the illustrative impact figures',
  login: 'find the account and guest access options'
});
const MODEL = 'gemini-3.5-flash-lite';
const own = (key) => typeof key === 'string' && Object.hasOwn(TASKS, key);
const MAX_TOPICS = 4;
const isValidPlan = (plan, topics) => Array.isArray(plan) && plan.length === topics.length &&
  new Set(plan).size === topics.length && plan.every(t => topics.includes(t));

export function makeGuideHandler({ getKey = () => process.env.GEMINI_API_KEY, request = fetch, now = Date.now } = {}) {
  // Per-instance cache + request pacing. Provider free-tier limits are the
  // ultimate quota boundary; this is not a distributed rate limiter.
  const cache = new Map(), pending = new Map(), recent = [];
  const send = (res, status, value) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(status).json(value);
  };
  return async function handler(req, res) {
    if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return send(res, 405, {error:'method'}); }
    // Browsers must make this request from this website; not a public CORS proxy.
    // This is not authentication; non-browser clients can spoof these headers.
    const host = req.headers?.host;
    const origin = req.headers?.origin;
    if (!host || origin !== 'https://' + host && !(host.startsWith('localhost:') && origin === 'http://' + host)) return send(res, 403, {error:'origin'});
    if (!/^application\/json(?:\s*;|$)/i.test(String(req.headers?.['content-type'] || ''))) return send(res, 415, {error:'content_type'});
    if (Number(req.headers?.['content-length'] || 0) > 512) return send(res, 413, {error:'too_large'});
    let body = req.body;
    try { if (typeof body === 'string' || Buffer.isBuffer(body)) body = JSON.parse(String(body)); } catch { return send(res, 400, {error:'invalid'}); }
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1 ||
        !Array.isArray(body.topics) || body.topics.length < 1 || body.topics.length > MAX_TOPICS ||
        !body.topics.every(own) || new Set(body.topics).size !== body.topics.length) return send(res, 400, {error:'invalid'});
    const key = getKey();
    if (typeof key !== 'string' || !key.trim()) return send(res, 503, {error:'not_configured'});
    const topics = [...body.topics];
    const cacheKey = topics.join('|');
    const t = now();
    const hit = cache.get(cacheKey);
    if (hit && t - hit.time < 3600000) return send(res, 200, {plan:hit.plan, engine:'gemini'});
    let promise = pending.get(cacheKey);
    if (!promise) {
      while (recent.length && recent[0] <= t - 60000) recent.shift();
      if (recent.length >= 10) return send(res, 429, {error:'busy'});
      recent.push(t);
      promise = (async () => {
        // These are only fixed app menu labels; no user question or personal data.
        const input = topics.map(id => ({id, description:TASKS[id]}));
        const response = await request('https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent', {
          method:'POST', headers:{'Content-Type':'application/json','x-goog-api-key':key},
          signal:AbortSignal.timeout(12000),
          body:JSON.stringify({
            systemInstruction:{parts:[{text:'You are a navigation planner for a fictional adult demo of Med&Co. This is NOT a medical task. Order only the provided public app-navigation task IDs into a sensible beginner walkthrough. Keep every ID exactly once. If a language change is requested, do it first; if voice/camera and start are both requested, explain opening the case first. Return only the JSON plan; no free-text explanations, diagnoses, medical advice, patient information, or medicine recommendations.'}]},
            contents:[{role:'user',parts:[{text:JSON.stringify(input)}]}],
            generationConfig:{responseMimeType:'application/json',responseJsonSchema:{type:'object',properties:{plan:{type:'array',items:{type:'string',enum:topics},minItems:topics.length,maxItems:topics.length}},required:['plan']},maxOutputTokens:512,temperature:0.1,thinkingConfig:{thinkingLevel:'minimal'}}
          })
        });
        if (!response.ok) throw new Error(response.status === 429 ? 'busy' : 'unavailable');
        const result = await response.json();
        const candidate = result.candidates?.[0];
        if (!candidate || candidate.finishReason !== 'STOP') throw new Error('unavailable');
        const content = candidate.content?.parts?.filter(p => !p.thought && typeof p.text === 'string').map(p=>p.text).join('');
        const parsed = JSON.parse(content);
        if (Object.keys(parsed).length !== 1 || !isValidPlan(parsed.plan, topics)) throw new Error('unavailable');
        // Only public enumerated task IDs survive model output validation.
        if (cache.size >= 128) cache.delete(cache.keys().next().value);
        cache.set(cacheKey,{time:now(),plan:parsed.plan});
        return parsed.plan;
      })();
      pending.set(cacheKey,promise);
    }
    try { return send(res, 200, {plan:await promise,engine:'gemini'}); }
    catch (e) { return send(res, e?.message === 'busy' ? 429 : 503, {error:e?.message === 'busy' ? 'busy' : 'unavailable'}); }
    finally { if (pending.get(cacheKey) === promise) pending.delete(cacheKey); }
  };
}

export default makeGuideHandler();
