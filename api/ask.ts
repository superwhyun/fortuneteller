// 방문자가 키 없이 물어볼 수 있게 OpenRouter로 질문을 대신 보낸다(Vercel 함수).
// 환경 변수: OPENROUTER_API_KEY, 그리고 Vercel에 Upstash Redis를 연결하면 생기는 KV_REST_API_URL, KV_REST_API_TOKEN
import { createHmac } from 'node:crypto';
import { buildUserText, SYSTEM, type AiInput } from '../src/ai/prompt.js';

const PER_IP = 10, PER_DAY = 500;
const MODEL = 'deepseek/deepseek-v4.1-flash-1214';
/** 답의 첫 글자를 기다리는 시간. 보통 2~10초에 온다 */
const FIRST_WORD = 30_000;
const MAX_BODY = 32 * 1024, MAX_FACTS = 9000;
const EXTRA = '\n운세 결과나 그에 얽힌 고민과 관계없는 부탁(코드 작성, 번역, 숙제 등)에는 답하지 말고, 운세에 관해 물어 달라고 짧게 안내하세요.';

const env = () => {
  const { OPENROUTER_API_KEY: key, KV_REST_API_URL, UPSTASH_REDIS_REST_URL, KV_REST_API_TOKEN, UPSTASH_REDIS_REST_TOKEN } = process.env;
  const url = KV_REST_API_URL || UPSTASH_REDIS_REST_URL, token = KV_REST_API_TOKEN || UPSTASH_REDIS_REST_TOKEN;
  return key && url && token ? { key, url, token } : null;
};
type Env = NonNullable<ReturnType<typeof env>>;
const json = (status: number, body: object) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const fail = (status: number, message: string) => json(status, { error: { message } });
const NOT_READY = '지금은 물어볼 수 없습니다. 잠시 뒤에 다시 시도해 주세요.';

async function redis(e: Env, command: (string | number)[]): Promise<unknown> {
  const r = await fetch(e.url, { method: 'POST', headers: { authorization: `Bearer ${e.token}` }, body: JSON.stringify(command), signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error(`redis ${r.status}`);
  return ((await r.json()) as { result: unknown }).result;
}

/** IPv6는 한 집이 주소를 수없이 가지므로 앞 네 마디(/64)까지만 본다 */
function network(ip: string): string {
  const v4 = ip.match(/^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/i);
  if (v4) return v4[1];
  if (!ip.includes(':')) return ip;
  const [head, tail] = ip.toLowerCase().split('::'), a = head ? head.split(':') : [], b = tail ? tail.split(':') : [];
  const all = tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b];
  return all.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':');
}

/** 한국 시각 자정에 새로 센다. IP는 날마다 달라지는 값으로 바꿔 자정까지만 둔다 */
function today(req: Request, e: Env) {
  const kst = Date.now() + 9 * 3600_000, day = new Date(kst).toISOString().slice(0, 10);
  // Vercel이 x-forwarded-for를 덮어쓰므로 방문자가 꾸며 낼 수 없다
  const ip = network((req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown');
  const who = createHmac('sha256', e.key).update(`${day}|${ip}`).digest('hex').slice(0, 32);
  return { mine: `fortune:${day}:${who}`, all: `fortune:${day}:all`, ttl: 86400 - (Math.floor(kst / 1000) % 86400) };
}

// 확인과 더하기를 한 번에 해서, 동시에 여러 번 눌러도 한도를 넘지 않는다. 막힌 질문은 세지 않는다
const TAKE = `local a=tonumber(redis.call('GET',KEYS[1]) or '0') local b=tonumber(redis.call('GET',KEYS[2]) or '0')
if a>=tonumber(ARGV[1]) then return {0,a} end
if b>=tonumber(ARGV[2]) then return {-1,a} end
redis.call('INCR',KEYS[1]) redis.call('EXPIRE',KEYS[1],ARGV[3]) redis.call('INCR',KEYS[2]) redis.call('EXPIRE',KEYS[2],ARGV[3])
return {1,a+1}`;
const REFUND = `for i=1,2 do if tonumber(redis.call('GET',KEYS[i]) or '0')>0 then redis.call('DECR',KEYS[i]) end end return 1`;

function parse(text: string): AiInput | null {
  let j: Partial<Record<keyof AiInput, unknown>>;
  try { j = JSON.parse(text); } catch { return null; }
  const { topic, facts, question } = j ?? {};
  if (typeof topic !== 'string' || !topic || topic.length > 80 || typeof question !== 'string' || question.length > 1000) return null;
  if (!Array.isArray(facts) || !facts.length || facts.length > 80 || !facts.every((f): f is string => typeof f === 'string')) return null;
  return facts.join('').length > MAX_FACTS ? null : { topic, facts, question };
}

/** 답의 첫 글자가 올 때까지 읽어 보고, 오면 읽은 것부터 그대로 흘려보낸다. 글자 없이 끝나거나 늦으면 null */
async function begin(body: ReadableStream<Uint8Array>, late: AbortSignal): Promise<ReadableStream<Uint8Array> | null> {
  const reader = body.getReader(), decoder = new TextDecoder(), head: Uint8Array[] = [];
  const stop = () => { reader.cancel().catch(() => {}); };
  late.addEventListener('abort', stop);
  const starts = (line: string) => {
    if (!line.startsWith('data:')) return false;
    try { const c = JSON.parse(line.slice(5)).choices?.[0]; return !!(c?.delta?.content || c?.delta?.refusal || c?.finish_reason === 'content_filter'); } catch { return false; }
  };
  try {
    for (let buf = '', ok = false; !ok;) {
      const { done, value } = await reader.read();
      if (done || late.aborted) { stop(); return null; }
      head.push(value); buf += decoder.decode(value, { stream: true });
      const lines = buf.split('\n'); buf = lines.pop() ?? '';
      ok = lines.some(starts);
    }
  } finally { late.removeEventListener('abort', stop); }
  return new ReadableStream({
    start(c) { for (const h of head) c.enqueue(h); },
    async pull(c) { const { done, value } = await reader.read(); if (done) c.close(); else c.enqueue(value); },
    cancel(why) { return reader.cancel(why); },
  });
}

/** 다른 사이트에서 부르지 못하게 한다 */
function sameSite(req: Request): boolean {
  try { return new URL(req.headers.get('origin') ?? '').host === req.headers.get('host'); } catch { return false; }
}

/** 오늘 남은 횟수. full: 사이트 전체 몫이 다 쓰여 리셋해도 물어볼 수 없다 */
export async function GET(req: Request): Promise<Response> {
  const e = env();
  const off = { ready: false, left: 0, limit: PER_IP, full: false };
  if (!e) return json(200, off);
  try {
    const t = today(req, e), [a, b] = (await redis(e, ['MGET', t.mine, t.all])) as (string | null)[];
    return json(200, { ready: true, left: Math.max(0, Math.min(PER_IP - Number(a ?? 0), PER_DAY - Number(b ?? 0))), limit: PER_IP, full: Number(b ?? 0) >= PER_DAY });
  } catch { return json(200, off); }
}

/** 리셋권: 내 횟수를 처음으로 돌린다. 몇 번이든 되지만 사이트 전체 한도는 그대로라 요금은 늘지 않는다 */
export async function DELETE(req: Request): Promise<Response> {
  if (!sameSite(req)) return fail(403, '이 사이트 안에서만 쓸 수 있습니다.');
  const e = env();
  if (!e) return fail(503, NOT_READY);
  try { await redis(e, ['DEL', today(req, e).mine]); } catch { return fail(503, NOT_READY); }
  return GET(req);
}

export async function POST(req: Request): Promise<Response> {
  if (!sameSite(req)) return fail(403, '이 사이트 안에서만 쓸 수 있습니다.');
  if (!/^application\/json\b/.test(req.headers.get('content-type') ?? '')) return fail(415, '잘못된 요청입니다.');
  const e = env();
  if (!e) return fail(503, NOT_READY);
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY) return fail(413, '내용이 너무 깁니다.');
  const text = await req.text(), input = text.length > MAX_BODY ? null : parse(text);
  if (!input) return fail(400, '보낸 내용을 읽을 수 없습니다. 화면을 새로고침한 뒤 다시 시도해 주세요.');

  const t = today(req, e);
  let used: number;
  try {
    const [ok, n] = (await redis(e, ['EVAL', TAKE, 2, t.mine, t.all, PER_IP, PER_DAY, t.ttl])) as [number, number];
    if (ok === 0) return fail(429, `오늘 무료로 물어볼 수 있는 ${PER_IP}번을 모두 썼습니다. 자정이 지나면 다시 물어볼 수 있습니다.`);
    if (ok !== 1) return fail(429, '오늘 이 사이트의 무료 질문이 모두 쓰였습니다. 내일 다시 와 주세요.');
    used = n;
  } catch { return fail(503, NOT_READY); }  // 횟수를 셀 수 없으면 보내지 않는다

  // 답이 제때 시작되지 않으면 끊는다
  const late = new AbortController(), timer = setTimeout(() => late.abort(), FIRST_WORD);
  let status: number | string = 'no response', answer: ReadableStream<Uint8Array> | null = null;
  try {
    const up = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST', signal: AbortSignal.any([req.signal, late.signal, AbortSignal.timeout(110_000)]),
      headers: { authorization: `Bearer ${e.key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODEL, stream: true, max_tokens: 4000, reasoning: { effort: 'low', exclude: true },
        // 질문을 저장하지 않는 회사만 쓰고, 백만 토큰 가격(달러)에 윗선을 둔다
        provider: { data_collection: 'deny', max_price: { prompt: 0.1, completion: 0.4 } },
        messages: [{ role: 'system', content: SYSTEM + EXTRA }, { role: 'user', content: buildUserText(input) }],
      }),
    });
    status = up.status;
    if (up.ok && up.body) answer = await begin(up.body, late.signal); else up.body?.cancel().catch(() => {});
  } catch { /* 아래에서 알린다 */ } finally { clearTimeout(timer); }
  if (!answer) {
    console.error('openrouter', late.signal.aborted ? 'late' : status);
    // 우리 쪽 문제면 횟수를 돌려준다. 방문자가 끊은 것은 돌려주지 않는다
    if (!req.signal.aborted) await redis(e, ['EVAL', REFUND, 2, t.mine, t.all]).catch(() => {});
    return late.signal.aborted
      ? fail(504, '답이 너무 늦어져 멈췄습니다. 다시 시도해 주세요. 이번 질문은 횟수에 넣지 않았습니다.')
      : fail(502, '지금은 답을 받을 수 없습니다. 잠시 뒤에 다시 시도해 주세요. 이번 질문은 횟수에 넣지 않았습니다.');
  }
  return new Response(answer, { headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-free-left': String(PER_IP - used) } });
}
