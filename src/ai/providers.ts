import type { AiInput } from './prompt';
import { AiError } from './types';

export type ProviderId = 'free' | 'local' | 'openrouter' | 'vercel' | 'openai' | 'claude';
export interface Provider { id: ProviderId; name: string; base: string; keyHint: string; model: string; note: string }
const PAID = '요금은 키 주인의 계정에 청구됩니다.';
export const PROVIDERS: Provider[] = [
  { id: 'free', name: '무료 AI', base: '', keyHint: '', model: '', note: '키 없이 하루에 정해진 횟수만큼 물어볼 수 있습니다. 질문은 이 사이트의 서버와 OpenRouter를 거쳐 DeepSeek 모델을 운영하는 회사로 갑니다.' },
  { id: 'local', name: '로컬 모델', base: '', keyHint: '', model: '', note: '같은 망에 있는 모델 서버로만 보냅니다. 이용료가 없습니다.' },
  { id: 'openrouter', name: 'OpenRouter', base: 'https://openrouter.ai/api/v1', keyHint: 'sk-or-...', model: 'deepseek/deepseek-v4.1-flash-1214', note: `질문은 OpenRouter를 거쳐 고른 모델의 회사로 갑니다. ${PAID}` },
  { id: 'vercel', name: 'Vercel', base: 'https://ai-gateway.vercel.sh/v1', keyHint: 'AI Gateway 키', model: '', note: `질문은 Vercel AI Gateway를 거쳐 고른 모델의 회사로 갑니다. ${PAID}` },
  { id: 'openai', name: 'OpenAI', base: 'https://api.openai.com/v1', keyHint: 'sk-...', model: '', note: `질문은 OpenAI로 갑니다. ${PAID}` },
  { id: 'claude', name: 'Claude', base: '', keyHint: 'sk-ant-...', model: 'claude-opus-5-6', note: `질문은 Anthropic으로 가며 최대 30일 보관됩니다. ${PAID}` },
];
export const providerOf = (id: ProviderId) => PROVIDERS.find((p) => p.id === id)!;

/** 이 사이트의 서버가 전달해 주는 로컬 모델 */
export interface LocalServer { id: string; name: string; needsKey: boolean }
/** 정적 호스팅에는 이 목록이 없다. 그때는 주소를 직접 적는다. */
export async function loadLocalServers(fetcher: typeof fetch = (...a) => fetch(...a)): Promise<LocalServer[]> {
  try {
    const r = await fetcher('./llm/servers');
    const l: unknown = r.ok ? await r.json() : [];
    return Array.isArray(l) ? l : [];
  } catch { return []; }
}

export interface Settings { provider: ProviderId; models: Record<string, string>; server: string; url: string }
export const DIRECT = 'direct';
/** 화면에 링크를 두지 않으므로 여는 법을 함께 알린다 */
const WHERE = 'AI 설정(주소 끝을 #/settings로 바꾸면 열립니다)';
const STORE = 'fortune.ai', KEY = 'fortune.key.';
/** https 화면에서는 브라우저가 같은 망의 http 모델 서버를 막는다 */
export const isHttps = () => typeof location !== 'undefined' && location.protocol === 'https:';
const fallback = (): Settings => ({ provider: isHttps() ? 'free' : 'local', models: {}, server: '', url: '' });
/** 공개 사이트는 늘 무료 AI를 쓴다. 그 밖에서는 숨은 설정 화면(#/settings)에서 고른 것을 쓴다. 키와 질문은 기기에 남기지 않는다. */
export function loadSettings(): Settings {
  if (isHttps()) return fallback();
  try {
    const s = { ...fallback(), ...JSON.parse(localStorage.getItem(STORE) ?? '{}') };
    return PROVIDERS.some((p) => p.id === s.provider) ? s : fallback();
  } catch { return fallback(); }
}
export const saveSettings = (s: Settings) => { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { /* 저장이 막혀 있으면 이번만 쓴다 */ } };
/** 키는 이 탭을 닫으면 사라지는 곳에만, 서비스마다 따로 둔다 */
export const slotOf = (s: Settings) => (s.provider === 'local' ? `local.${s.server || DIRECT}` : s.provider);
export const loadKey = (slot: string) => { try { return sessionStorage.getItem(KEY + slot) ?? ''; } catch { return ''; } };
export const saveKey = (slot: string, k: string) => { try { if (k) sessionStorage.setItem(KEY + slot, k); else sessionStorage.removeItem(KEY + slot); } catch { /* 저장이 막혀 있으면 이번만 쓴다 */ } };

/** 적은 주소를 '.../v1' 꼴로 맞춘다 */
export function localBase(raw: string): string {
  const t = raw.trim();
  if (!t) throw new AiError('모델 서버의 주소를 적어 주세요.');
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(t) ? t : `http://${t}`); } catch { throw new AiError('주소가 올바르지 않습니다. 예: http://192.168.0.10:11434'); }
  const path = u.pathname.replace(/\/+$/, '').replace(/\/(chat\/completions|models)$/, '');
  return `${u.origin}${path || '/v1'}`;
}
export function baseOf(s: Settings): string {
  if (s.provider !== 'local') return providerOf(s.provider).base;
  return s.server && s.server !== DIRECT ? `./llm/${s.server}` : localBase(s.url);
}

/**
 * 설정에서 고른 대로 보낼 곳을 정한다. 설정을 한 번도 열지 않았으면 이 사이트의 첫 로컬 서버를 쓴다.
 * 로컬 서버의 모델은 바뀔 수 있어, 고른 모델이 지금 없으면 켜져 있는 모델을 쓴다.
 */
export async function resolve(signal: AbortSignal, fetcher: typeof fetch = (...a) => fetch(...a)): Promise<{ settings: Settings; key: string; model: string }> {
  let s = loadSettings();
  if (s.provider === 'free') return { settings: s, key: '', model: '' };
  if (s.provider !== 'local') {
    const key = loadKey(slotOf(s));
    if (!key) throw new AiError(`${providerOf(s.provider).name} API 키가 없습니다. ${WHERE}에서 키를 넣어 주세요.`);
    const model = s.models[slotOf(s)] ?? providerOf(s.provider).model;
    if (!model) throw new AiError(`고른 모델이 없습니다. ${WHERE}에서 모델을 골라 주세요.`);
    return { settings: s, key, model };
  }
  let needsKey = false;
  if (s.server !== DIRECT) {
    const l = await loadLocalServers(fetcher), hit = l.find((x) => x.id === s.server) ?? l[0];
    if (hit) { s = { ...s, server: hit.id }; needsKey = hit.needsKey; } else s = { ...s, server: DIRECT };
  }
  if (s.server === DIRECT && !s.url.trim()) throw new AiError(`쓸 AI가 정해지지 않았습니다. ${WHERE}에서 골라 주세요.`);
  const key = loadKey(slotOf(s)), saved = s.models[slotOf(s)] ?? '';
  if (needsKey && !key) throw new AiError(`이 모델 서버는 키가 필요합니다. ${WHERE}에서 키를 넣어 주세요.`);
  if (s.server === DIRECT && saved) return { settings: s, key, model: saved };
  const { listModels } = await import('./openai');
  const list = await listModels({ base: baseOf(s), key, local: true }, signal, fetcher);
  const model = list.includes(saved) ? saved : list[0];
  if (!model) throw new AiError(`모델 서버에 쓸 수 있는 모델이 없습니다. ${WHERE}에서 다른 서버를 골라 주세요.`);
  return { settings: s, key, model };
}
/** 화면에 보일 지금의 AI 이름 */
export function currentAi(): string {
  const s = loadSettings(), p = providerOf(s.provider), m = s.models[slotOf(s)] || p.model;
  return m ? `${p.name} · ${m}` : p.name;
}

export async function ask(input: AiInput, s: Settings, key: string, model: string, onText: (d: string) => void, signal: AbortSignal): Promise<void> {
  if (s.provider === 'free') { const { askFree } = await import('./free'); return askFree(input, onText, signal); }
  if (s.provider !== 'local' && !key) throw new AiError('API 키를 먼저 넣어 주세요.');
  if (s.provider === 'claude') { const { askClaude } = await import('./claude'); return askClaude(input, key, onText, signal); }
  if (!model) throw new AiError('모델을 먼저 골라 주세요.');
  const { askOpenAi } = await import('./openai');
  return askOpenAi(input, { base: baseOf(s), key, model, local: s.provider === 'local' }, onText, signal);
}
