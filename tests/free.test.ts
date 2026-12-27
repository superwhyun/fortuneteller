import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DELETE, GET, POST } from '../api/ask';
import { askFree, FREE_LIMIT, freeStatus, resetFree } from '../src/ai/free';

const input = { topic: '타로', facts: ['지금: 별'], question: '이직할까요?' };
const SSE = `data: ${JSON.stringify({ choices: [{ delta: { content: '차분히' }, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`;
const db = new Map<string, number>(); let sent: { url: string; init: RequestInit }[] = [], upstream: () => Response, redisUp = true;
/** Upstash와 OpenRouter를 흉내 낸다 */
const net = async (u: RequestInfo | URL, init: RequestInit = {}) => {
  if (String(u) !== 'https://kv.test') { sent.push({ url: String(u), init }); return upstream(); }
  if (!redisUp) return new Response('', { status: 500 });
  const c = JSON.parse(String(init.body)) as (string | number)[], n = (k: unknown) => db.get(String(k)) ?? 0;
  if (c[0] === 'MGET') return Response.json({ result: c.slice(1).map((k) => (db.has(String(k)) ? String(n(k)) : null)) });
  if (c[0] === 'DEL') { db.delete(String(c[1])); return Response.json({ result: 1 }); }
  const [a, b] = [String(c[3]), String(c[4])];
  if (c.length === 5) { db.set(a, n(a) - 1); db.set(b, n(b) - 1); return Response.json({ result: 1 }); }
  if (n(a) >= Number(c[5])) return Response.json({ result: [0, n(a)] });
  if (n(b) >= Number(c[6])) return Response.json({ result: [-1, n(a)] });
  expect(Number(c[7])).toBeGreaterThan(0); expect(Number(c[7])).toBeLessThanOrEqual(86400);
  db.set(a, n(a) + 1); db.set(b, n(b) + 1); return Response.json({ result: [1, n(a)] });
};
const req = (ip = '1.2.3.4', body: unknown = input, h: Record<string, string> = {}) => new Request('https://site.test/api/ask', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { host: 'site.test', origin: 'https://site.test', 'content-type': 'application/json', 'x-forwarded-for': ip, ...h } });
const left = async (ip = '1.2.3.4') => (await (await GET(new Request('https://site.test/api/ask', { headers: { 'x-forwarded-for': ip } }))).json());

beforeEach(() => { db.clear(); sent = []; redisUp = true; upstream = () => new Response(SSE); vi.stubGlobal('fetch', net); vi.stubEnv('OPENROUTER_API_KEY', 'secret-key'); vi.stubEnv('KV_REST_API_URL', 'https://kv.test'); vi.stubEnv('KV_REST_API_TOKEN', 't'); vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe('무료 AI', () => {
  it('한 IP는 하루 10번까지만 묻는다', async () => {
    for (let i = 9; i >= 0; i--) { const r = await POST(req()); expect(r.status).toBe(200); expect(r.headers.get('x-free-left')).toBe(String(i)); }
    const r = await POST(req()); expect(r.status).toBe(429); expect((await r.json()).error.message).toContain('10번을 모두');
    expect(sent).toHaveLength(10); expect((await left()).left).toBe(0); expect((await POST(req('5.6.7.8'))).status).toBe(200);
  });
  it('리셋하면 내 횟수만 처음으로 돌아가고 전체 횟수는 그대로다', async () => {
    const del = (ip = '1.2.3.4', origin = 'https://site.test') => DELETE(new Request('https://site.test/api/ask', { method: 'DELETE', headers: { host: 'site.test', origin, 'x-forwarded-for': ip } }));
    for (let i = 0; i < 10; i++) await POST(req());
    await POST(req('5.6.7.8')); const all = [...db.keys()].find((k) => k.endsWith(':all'))!;
    expect((await del('1.2.3.4', 'https://evil.test')).status).toBe(403); expect((await left()).left).toBe(0);
    expect(await (await del()).json()).toMatchObject({ ready: true, left: 10, full: false });
    expect((await left('5.6.7.8')).left).toBe(9); expect(db.get(all)).toBe(11); expect((await POST(req())).status).toBe(200);
    db.set(all, 500); expect(await (await del()).json()).toMatchObject({ left: 0, full: true });
    redisUp = false; expect((await del()).status).toBe(503); expect(await resetFree(async () => new Response('', { status: 503 }))).toBeNull();
  });
  it('안내한 횟수와 실제 제한이 같다', async () => { expect((await left()).limit).toBe(FREE_LIMIT); });
  it('사이트 전체 한도를 넘기지 않는다', async () => {
    await POST(req()); const all = [...db.keys()].find((k) => k.endsWith(':all'))!; db.set(all, 500);
    expect((await POST(req('9.9.9.9'))).status).toBe(429); expect(sent).toHaveLength(1); expect((await left('9.9.9.9')).left).toBe(0);
  });
  it('IPv6는 같은 집이면 하나로 세고, IP를 그대로 저장하지 않는다', async () => {
    await POST(req('2001:db8:1:2::1')); await POST(req('2001:0db8:1:2:aaaa:bbbb:cccc:dddd')); await POST(req('::ffff:1.2.3.4')); await POST(req('1.2.3.4'));
    expect((await left('2001:db8:1:2::9')).left).toBe(8); expect((await left('2001:db8:1:3::9')).left).toBe(10); expect((await left()).left).toBe(8);
    expect([...db.keys()].join()).not.toMatch(/2001|1\.2\.3\.4/);
  });
  it('정한 모델로만 보내고 키를 밖에 내보내지 않는다', async () => {
    const r = await POST(req('1.2.3.4', { ...input, model: 'x/expensive', max_tokens: 99999 })), b = JSON.parse(String(sent[0].init.body));
    expect(sent[0].url).toBe('https://openrouter.ai/api/v1/chat/completions'); expect(b).toMatchObject({ model: 'deepseek/deepseek-v4.1-flash-1214', max_tokens: 4000, provider: { data_collection: 'deny' } });
    expect(b.messages[1].content).toContain('이직할까요?'); expect(JSON.stringify([...r.headers]) + (await r.text())).not.toContain('secret-key');
  });
  it('다른 사이트와 잘못된 내용은 세지 않고 막는다', async () => {
    const no: Request[] = [req('1.2.3.4', input, { origin: 'https://evil.test' }), req('1.2.3.4', input, { 'content-type': 'text/plain' }), req('1.2.3.4', '{'), req('1.2.3.4', 'null'), req('1.2.3.4', { ...input, question: 'ㄱ'.repeat(1001) }), req('1.2.3.4', { ...input, facts: [1] }), req('1.2.3.4', { ...input, facts: ['ㄱ'.repeat(9001)] })];
    expect(await Promise.all(no.map(async (q) => (await POST(q)).status))).toEqual([403, 415, 400, 400, 400, 400, 400]); expect(sent).toHaveLength(0); expect(db.size).toBe(0);
  });
  it('OpenRouter가 실패하면 횟수를 돌려주고, 셀 수 없으면 보내지 않는다', async () => {
    upstream = () => new Response('{}', { status: 402 }); expect((await POST(req())).status).toBe(502); expect((await left()).left).toBe(10);
    redisUp = false; sent = []; expect((await POST(req())).status).toBe(503); expect(sent).toHaveLength(0); expect((await left()).ready).toBe(false);
    vi.stubEnv('OPENROUTER_API_KEY', ''); expect((await POST(req())).status).toBe(503);
  });
  it('답이 30초 안에 시작되지 않거나 빈 답이면 횟수를 돌려준다', async () => {
    const enc = new TextEncoder(), line = (o: object) => enc.encode(`data: ${JSON.stringify(o)}\n\n`), word = (content: string) => line({ choices: [{ delta: { content } }] });
    // 대기 신호와 빈 조각만 오고 멈춘 경우
    let closed = false; upstream = () => new Response(new ReadableStream({ start(c) { c.enqueue(enc.encode(': PROCESSING\n\n')); c.enqueue(word('')); }, cancel() { closed = true; } }));
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const p = POST(req()); await vi.waitFor(() => expect(sent).toHaveLength(1)); await vi.advanceTimersByTimeAsync(30_000);
      const r = await p; expect(r.status).toBe(504); expect((await r.json()).error.message).toContain('횟수에 넣지 않았습니다'); expect(closed).toBe(true); expect((await left()).left).toBe(10);
    } finally { vi.useRealTimers(); }
    upstream = () => new Response(line({ error: { message: 'x' } })); expect((await POST(req())).status).toBe(502); expect((await left()).left).toBe(10);
    // 조각이 줄 중간에서 끊겨 와도 처음부터 빠짐없이 전달한다
    const all = `: PROCESSING\n\n${SSE}`, bytes = enc.encode(all);
    upstream = () => new Response(new ReadableStream({ start(c) { for (let i = 0; i < bytes.length; i += 7) c.enqueue(bytes.slice(i, i + 7)); c.close(); } }));
    expect(await (await POST(req())).text()).toBe(all); expect((await left()).left).toBe(9);
  });
  it('화면은 답과 안내를 그대로 보여 준다', async () => {
    let t = ''; const go = (r: Response) => askFree(input, (d) => { t += d; }, new AbortController().signal, async () => r);
    await go(new Response(SSE)); expect(t).toBe('차분히');
    await expect(go(Response.json({ error: { message: '다 썼습니다' } }, { status: 429 }))).rejects.toThrow('다 썼습니다'); await expect(go(new Response('<html>', { status: 404 }))).rejects.toThrow('지금은 물어볼 수 없습니다');
    expect(await freeStatus(async () => new Response('', { status: 404 }))).toBeNull(); expect(await freeStatus(async () => Response.json({ ready: true, left: 3, limit: 10 }))).toMatchObject({ left: 3 });
  });
});
