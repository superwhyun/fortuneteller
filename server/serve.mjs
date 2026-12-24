// 완성된 화면(dist)을 내주고, 같은 망의 로컬 모델 서버로 AI 요청을 전달한다. 외부 패키지를 쓰지 않는다.
import { createReadStream, readFileSync, statSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const MAX_BODY = 64 * 1024;

export function createApp({ dist, models = [], hosts = [] }) {
  const byId = new Map(models.map((m) => [m.id, m]));
  const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
  const fail = (res, code, message) => json(res, code, { error: { message } });

  // 다른 웹사이트가 방문자의 브라우저를 거쳐 모델을 몰래 쓰지 못하게 한다
  const allowed = (req) => {
    const host = (req.headers.host ?? '').toLowerCase(), name = host.replace(/:\d+$/, '');
    const known = /^(\d{1,3}\.){3}\d{1,3}$/.test(name) || name.startsWith('[') || name === 'localhost' || hosts.some((h) => name === h || name.endsWith(`.${h}`));
    if (!known) return false;
    if (!req.headers.origin) return !['cross-site', 'same-site'].includes(req.headers['sec-fetch-site']);
    try { return new URL(req.headers.origin).host === host; } catch { return false; }
  };

  const relay = (req, res, model, path) => {
    const url = new URL(model.url.replace(/\/+$/, '') + path);
    const headers = { accept: req.headers.accept ?? '*/*' };
    if (req.headers.authorization) headers.authorization = req.headers.authorization;
    const send = (body) => {
      if (body) { headers['content-type'] = 'application/json'; headers['content-length'] = body.length; }
      const up = (url.protocol === 'https:' ? https : http).request(url, { method: req.method, headers }, (r) => {
        clearTimeout(timer);
        res.writeHead(r.statusCode ?? 502, { 'content-type': r.headers['content-type'] ?? 'application/json', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
        r.on('error', () => res.destroy());
        r.pipe(res);
      });
      // 목록은 빨리 포기하고, 답은 모델이 오래 생각할 수 있으니 넉넉히 기다린다
      const timer = setTimeout(() => up.destroy(new Error('timeout')), body ? 300_000 : 6_000);
      up.on('error', () => { clearTimeout(timer); if (res.headersSent) res.destroy(); else fail(res, 502, '모델 서버에 연결할 수 없습니다'); });
      res.on('close', () => { clearTimeout(timer); up.destroy(); });
      up.end(body);
    };
    if (req.method === 'GET') { send(); return; }
    const chunks = []; let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size <= MAX_BODY) chunks.push(c);
      else if (!res.headersSent) { res.setHeader('connection', 'close'); fail(res, 413, '내용이 너무 깁니다'); }
    });
    req.on('end', () => { if (size <= MAX_BODY) send(Buffer.concat(chunks)); });
  };

  const file = (req, res, path) => {
    let name;
    try { name = normalize(decodeURIComponent(path)); } catch { fail(res, 400, '잘못된 주소입니다'); return; }
    const full = join(dist, name === sep ? 'index.html' : name);
    let size;
    try { const s = statSync(full); if (!full.startsWith(dist.replace(/[\\/]+$/, '') + sep) || !s.isFile()) throw new Error(); size = s.size; } catch { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end('없는 주소입니다'); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(full)] ?? 'application/octet-stream', 'content-length': size, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': name.startsWith(`${sep}assets${sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache' });
    if (req.method === 'HEAD') res.end(); else createReadStream(full).on('error', () => res.destroy()).pipe(res);
  };

  return http.createServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    if (path === '/healthz') { json(res, 200, { ok: true }); return; }
    if (path === '/llm' || path.startsWith('/llm/')) {
      if (!allowed(req)) { fail(res, 403, '이 사이트 안에서만 쓸 수 있습니다'); return; }
      if (path === '/llm/servers' && req.method === 'GET') { json(res, 200, models.map(({ id, name, needsKey }) => ({ id, name, needsKey: !!needsKey }))); return; }
      const m = path.match(/^\/llm\/([\w-]+)(\/models|\/chat\/completions)$/), model = m && byId.get(m[1]);
      if (!model) { fail(res, 404, '없는 모델 서버입니다'); return; }
      if (req.method !== (m[2] === '/models' ? 'GET' : 'POST')) { fail(res, 405, '쓸 수 없는 방식입니다'); return; }
      if (req.method === 'POST' && !/^application\/json\b/.test(req.headers['content-type'] ?? '')) { fail(res, 415, 'JSON만 받습니다'); return; }
      relay(req, res, model, m[2]);
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') { fail(res, 405, '쓸 수 없는 방식입니다'); return; }
    file(req, res, path);
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let models = [];
  try { models = JSON.parse(readFileSync(process.env.LOCAL_LLMS ?? join(here, 'local-llms.json'), 'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') throw e; console.log('로컬 모델 목록이 없어 화면만 제공합니다'); }
  const port = Number(process.env.PORT ?? 8798), host = process.env.HOST ?? '127.0.0.1';
  const hosts = (process.env.ALLOWED_HOSTS ?? '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
  createApp({ dist: join(here, '..', 'dist'), models, hosts }).listen(port, host, () => console.log(`http://${host}:${port} · 로컬 모델 ${models.length}개`));
}
