import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { askOpenAi, listModels, type Endpoint } from '../src/ai/openai';
import { baseOf, loadLocalServers, localBase, resolve, saveKey, saveSettings } from '../src/ai/providers';
import { createApp } from '../server/serve.mjs';

const input = { topic: '타로', facts: ['지금: 별'], question: '이직할까요?' };
const ep: Endpoint = { base: 'https://x.test/v1', key: 'k', model: 'm', local: false };
const chunk = (o: object) => `data: ${JSON.stringify(o)}\n\n`;
const say = (t: string, finish: string | null = null) => chunk({ choices: [{ index: 0, delta: { content: t }, finish_reason: finish }] });
/** 글자 중간에서 끊긴 조각으로 보낸다 */
const stream = (s: string, size = 7) => { const b = new TextEncoder().encode(s); return new Response(new ReadableStream({ start(c) { for (let i = 0; i < b.length; i += size) c.enqueue(b.slice(i, i + size)); c.close(); } })); };
const run = async (res: () => Response, e = ep) => { let text = '', init: RequestInit = {}, url = ''; await askOpenAi(input, e, (d) => { text += d; }, new AbortController().signal, async (u, i) => { url = String(u); init = i!; return res(); }); return { text, init, url }; };

describe('OpenAI 호환 호출', () => {
  it('조각난 글을 이어 붙인다', async () => {
    const r = await run(() => stream(': 준비 중\n\n' + chunk({ choices: [{ delta: { role: 'assistant', reasoning_content: '생각' } }] }) + say('차분히 ') + say('준비하세요.', 'stop') + chunk({ choices: [], usage: {} }) + 'data: [DONE]\n\n'));
    expect(r.text).toBe('차분히 준비하세요.'); expect(r.url).toBe('https://x.test/v1/chat/completions');
    expect(r.init.headers).toMatchObject({ authorization: 'Bearer k' }); expect(r.init.referrerPolicy).toBe('no-referrer');
    expect(JSON.parse(String(r.init.body))).toMatchObject({ model: 'm', stream: true });
  });
  it('끊김, 거절, 오류를 알린다', async () => {
    await expect(run(() => stream(say('가', 'length')))).rejects.toThrow('중간에 끊겼습니다');
    await expect(run(() => stream(say('', 'content_filter')))).rejects.toThrow('답하지 않았습니다');
    await expect(run(() => stream(say('가')))).rejects.toThrow('연결이 끊겼습니다');
    await expect(run(() => stream('data: [DONE]\n\n'))).rejects.toThrow('빈 답');
    await expect(run(() => stream(say('가') + chunk({ error: { message: 'x' } })))).rejects.toThrow('만들다 멈췄습니다');
    for (const [s, m] of [[401, '키가 없거나'], [402, '잔액'], [404, '모델 이름'], [429, '한도'], [500, '오류 500']] as const) await expect(run(() => new Response('{}', { status: s }))).rejects.toThrow(m);
    await expect(run(() => { throw new TypeError('x'); }, { ...ep, local: true })).rejects.toThrow('모델 서버에 연결할 수 없습니다');
  });
  it('대화 모델만 고른다', async () => {
    const data = [{ id: 'b/chat' }, { id: 'a/chat', type: 'language' }, { id: 'v', type: 'video' }, { id: 'i', architecture: { output_modalities: ['image'] } }, { id: 'text-embedding-9' }, { id: 'openai/x:batch' }, { id: 'local', type: 'model' }];
    expect(await listModels(ep, new AbortController().signal, async () => Response.json({ data }))).toEqual(['a/chat', 'b/chat', 'local']);
  });
  it('직접 적은 주소를 다듬는다', () => {
    expect(localBase('192.168.0.10:11434')).toBe('http://192.168.0.10:11434/v1');
    expect(localBase('http://a:1/v1/')).toBe('http://a:1/v1'); expect(localBase('http://a:1/v1/chat/completions')).toBe('http://a:1/v1');
    expect(() => localBase('')).toThrow('주소를 적어'); expect(baseOf({ provider: 'local', models: {}, server: 'ds', url: '' })).toBe('./llm/ds');
  });
});

describe('앱 서버', () => {
  const seen: http.IncomingHttpHeaders[] = []; let up: http.Server, app: http.Server, base = '', port = 0;
  const listen = (s: http.Server) => new Promise<number>((ok) => s.listen(0, '127.0.0.1', () => ok((s.address() as AddressInfo).port)));
  /** Host와 Origin을 마음대로 바꿔 보낸다 */
  const raw = (path: string, headers: Record<string, string>, method = 'GET', body = '') => new Promise<{ status: number; text: string }>((ok, no) => { const r = http.request({ host: '127.0.0.1', port, path, method, headers }, (s) => { let t = ''; s.on('data', (d) => { t += d; }); s.on('end', () => ok({ status: s.statusCode!, text: t })); }); r.on('error', no); r.end(body); });
  beforeAll(async () => {
    up = http.createServer((q, s) => { seen.push(q.headers); if (q.url === '/v1/models') { s.end('{"data":[{"id":"m1"}]}'); return; } s.writeHead(200, { 'content-type': 'text/event-stream' }); s.end(say('안녕', 'stop')); });
    const root = mkdtempSync(join(tmpdir(), 'fortune-')); mkdirSync(join(root, 'dist/assets'), { recursive: true });
    writeFileSync(join(root, 'dist/index.html'), '<p>운세첩'); writeFileSync(join(root, 'dist/assets/a.js'), '1'); writeFileSync(join(root, 'secret.txt'), 'secret');
    app = createApp({ dist: join(root, 'dist'), hosts: ['myhost'], models: [{ id: 'ds', name: 'DS', url: `http://127.0.0.1:${await listen(up)}/v1` }, { id: 'off', name: 'OFF', url: 'http://127.0.0.1:1/v1', needsKey: true }] });
    port = await listen(app); base = `http://127.0.0.1:${port}`;
  });
  afterAll(() => { up.close(); app.close(); });
  it('화면을 주고 바깥 파일은 막는다', async () => {
    expect((await raw('/', {})).text).toContain('운세첩'); expect((await raw('/assets/a.js', {})).status).toBe(200);
    for (const p of ['/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/assets/', '/none', '/%']) expect((await raw(p, {})).status, p).not.toBe(200);
  });
  it('모델 목록과 답을 전달하고 주소는 숨긴다', async () => {
    const l = await loadLocalServers((u, i) => fetch(new URL(String(u), base), i));
    expect(l).toEqual([{ id: 'ds', name: 'DS', needsKey: false }, { id: 'off', name: 'OFF', needsKey: true }]);
    const e = { base: `${base}/llm/ds`, key: 'mykey', model: 'm1', local: true };
    expect(await listModels(e, new AbortController().signal)).toEqual(['m1']);
    let t = ''; await askOpenAi(input, e, (d) => { t += d; }, new AbortController().signal); expect(t).toBe('안녕');
    expect(seen.at(-1)).toMatchObject({ authorization: 'Bearer mykey' }); expect(seen.at(-1)!.origin).toBeUndefined(); expect(seen.at(-1)!.cookie).toBeUndefined();
    await expect(listModels({ ...e, base: `${base}/llm/off` }, new AbortController().signal)).rejects.toThrow('꺼져 있거나');
  });
  it('다른 사이트와 정해지지 않은 요청을 막는다', async () => {
    const j = { 'content-type': 'application/json' }, chat = '/llm/ds/chat/completions', n = seen.length;
    expect((await raw(chat, { ...j, host: 'fortune.myhost', origin: 'http://evil.test' }, 'POST', '{}')).status).toBe(403);
    expect((await raw(chat, { ...j, host: 'evil.test', origin: 'http://evil.test' }, 'POST', '{}')).status).toBe(403);
    expect((await raw('/llm/servers', { host: '192.168.0.2', 'sec-fetch-site': 'cross-site' })).status).toBe(403);
    expect((await raw(chat, { 'content-type': 'text/plain' }, 'POST', '{}')).status).toBe(415);
    expect((await raw('/llm/ds/embeddings', j, 'POST', '{}')).status).toBe(404); expect((await raw('/llm/none/models', {})).status).toBe(404);
    expect((await raw(chat, j, 'POST', 'x'.repeat(70000))).status).toBe(413); expect(seen.length).toBe(n);
    expect((await raw(chat, { ...j, host: 'fortune.myhost', origin: 'http://fortune.myhost' }, 'POST', '{}')).status).toBe(200);
  });
});

describe('설정대로 보내기', () => {
  const box = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }; };
  beforeEach(() => { vi.stubGlobal('localStorage', box()); vi.stubGlobal('sessionStorage', box()); });
  afterEach(() => { vi.unstubAllGlobals(); });
  const net = (servers: object[]): typeof fetch => async (u) => (String(u).endsWith('/servers') ? Response.json(servers) : Response.json({ data: [{ id: 'new' }, { id: 'old' }] }));
  const go = (servers: object[] = [{ id: 'ds', name: 'DS', needsKey: false }]) => resolve(new AbortController().signal, net(servers));
  const base = { provider: 'local' as const, models: {}, server: '', url: '' };
  it('설정을 열지 않았으면 첫 로컬 서버의 켜진 모델을 쓴다', async () => {
    expect(await go()).toMatchObject({ settings: { server: 'ds' }, model: 'new' });
    saveSettings({ ...base, server: 'ds', models: { 'local.ds': 'old' } }); expect((await go()).model).toBe('old');
    saveSettings({ ...base, server: 'ds', models: { 'local.ds': 'gone' } }); expect((await go()).model).toBe('new');
  });
  it('https 사이트에서는 로컬 대신 OpenRouter가 기본이다', async () => {
    vi.stubGlobal('location', { protocol: 'https:' }); await expect(go([])).rejects.toThrow('OpenRouter API 키가 없습니다');
  });
  it('빠진 것이 있으면 설정으로 안내한다', async () => {
    await expect(go([])).rejects.toThrow('AI 설정에서 골라');
    await expect(go([{ id: 's', name: 'S', needsKey: true }])).rejects.toThrow('키가 필요');
    saveSettings({ ...base, provider: 'openai' }); await expect(go()).rejects.toThrow('OpenAI API 키가 없습니다');
    saveKey('openai', 'k'); await expect(go()).rejects.toThrow('모델을 골라');
    saveSettings({ ...base, provider: 'openai', models: { openai: 'm' } }); expect(await go()).toMatchObject({ key: 'k', model: 'm' });
  });
});
