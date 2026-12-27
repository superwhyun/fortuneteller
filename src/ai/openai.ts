import { buildUserText, SYSTEM, type AiInput } from './prompt';
import { AiError } from './types';

/** OpenAI 호환 서버(로컬 모델, OpenRouter, Vercel, OpenAI)를 부르는 데 필요한 것 */
export interface Endpoint { base: string; key: string; model: string; local: boolean }
type Fetch = typeof fetch;

const headers = (key: string, json: boolean): HeadersInit => ({ ...(json ? { 'content-type': 'application/json' } : {}), ...(key ? { authorization: `Bearer ${key}` } : {}) });
// 어느 화면에서 불렀는지 상대 서비스에 알리지 않는다
const common = { referrerPolicy: 'no-referrer', credentials: 'same-origin' } as const;

async function call(url: string, init: RequestInit, local: boolean, fetcher: Fetch): Promise<Response> {
  let res: Response;
  try { res = await fetcher(url, { ...common, ...init }); } catch (e) {
    if (init.signal?.aborted) throw e;
    throw new AiError(local ? '모델 서버에 연결할 수 없습니다. 서버가 켜져 있는지, 주소가 맞는지, 이 사이트의 접속(CORS)을 허용하는지 확인해 주세요.'
      // Vercel은 키가 틀리면 브라우저가 읽지 못하는 응답을 보내 연결 실패처럼 보인다
      : url.includes('ai-gateway.vercel.sh') ? '연결하지 못했습니다. 키가 틀렸을 때도 이렇게 보일 수 있으니, API 키와 인터넷 연결을 함께 확인해 주세요.' : '인터넷 연결을 확인하고 다시 시도해 주세요.');
  }
  if (res.ok) return res;
  const s = res.status;
  if (s === 401) throw new AiError('API 키가 없거나 맞지 않습니다. 키를 확인해 주세요.');
  if (s === 402) throw new AiError('잔액이 부족합니다. 해당 서비스에서 충전한 뒤 다시 시도해 주세요.');
  if (s === 403) throw new AiError('이 키로는 쓸 수 없거나 서버가 접속을 막았습니다. 권한 설정을 확인해 주세요.');
  if (s === 404) throw new AiError('모델이나 주소를 찾을 수 없습니다. 모델 이름을 확인해 주세요.');
  if (s === 429) throw new AiError('사용 한도에 닿았습니다. 잠시 뒤에 다시 시도해 주세요.');
  if (s === 502 && local) throw new AiError('모델 서버가 꺼져 있거나 응답하지 않습니다. 다른 모델을 골라 보세요.');
  if (s === 400) throw new AiError(`요청이 받아들여지지 않았습니다. 다른 모델을 골라 보세요. ${await reason(res)}`.trim());
  throw new AiError(`AI 서비스에 문제가 있습니다. 잠시 뒤에 다시 시도해 주세요. (오류 ${s})`);
}
async function reason(res: Response): Promise<string> {
  try { const m = (await res.json())?.error?.message; return typeof m === 'string' ? `(${m.slice(0, 200)})` : ''; } catch { return ''; }
}

interface RawModel { id?: unknown; type?: unknown; architecture?: { output_modalities?: unknown } }
/** 글로 대화하는 모델만 남긴다 */
const chatOnly = (m: RawModel) => {
  if (typeof m.id !== 'string') return false;
  if (typeof m.type === 'string' && m.type !== 'language' && m.type !== 'model') return false;
  const out = m.architecture?.output_modalities;
  if (Array.isArray(out) && !out.includes('text')) return false;
  return !/embed|whisper|tts|dall-e|image|audio|realtime|transcribe|moderation|rerank|sora|:batch$/i.test(m.id);
};
export async function listModels(e: Omit<Endpoint, 'model'>, signal: AbortSignal, fetcher: Fetch = (...a) => fetch(...a)): Promise<string[]> {
  const res = await call(`${e.base}/models`, { headers: headers(e.key, false), signal }, e.local, fetcher);
  let list: unknown;
  try { list = (await res.json())?.data; } catch { list = null; }
  if (!Array.isArray(list)) throw new AiError('모델 목록을 읽을 수 없습니다. 모델 이름을 직접 적어 주세요.');
  return (list as RawModel[]).filter(chatOnly).map((m) => m.id as string).sort();
}

export async function askOpenAi(input: AiInput, e: Endpoint, onText: (delta: string) => void, signal: AbortSignal, fetcher: Fetch = (...a) => fetch(...a)): Promise<void> {
  const res = await call(`${e.base}/chat/completions`, {
    method: 'POST', signal, headers: headers(e.key, true),
    body: JSON.stringify({ model: e.model, stream: true, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: buildUserText(input) }] }),
  }, e.local, fetcher);
  return readAnswer(res, onText, signal);
}
/** 조각으로 오는 답을 읽는다 */
export async function readAnswer(res: Response, onText: (delta: string) => void, signal: AbortSignal): Promise<void> {
  if (!res.body) throw new AiError('답을 받지 못했습니다. 다시 시도해 주세요.');
  let finish = '', got = false, ended = false;
  const onData = (data: string) => {
    if (data === '[DONE]') { ended = true; return; }
    let j;
    try { j = JSON.parse(data); } catch { return; }
    if (j.error) throw new AiError('AI 서비스가 답을 만들다 멈췄습니다. 다시 시도하거나 다른 모델을 골라 보세요.');
    const c = j.choices?.[0];
    if (!c) return;
    if (typeof c.delta?.content === 'string' && c.delta.content) { got = true; onText(c.delta.content); }
    if (c.delta?.refusal) finish = 'content_filter';
    else if (c.finish_reason && finish !== 'content_filter') finish = c.finish_reason;
  };
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = '';
  try {
    while (!ended) {
      const { done, value } = await reader.read();
      buf += done ? '\n' : value;
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() ?? '';
      for (const l of lines) if (l.startsWith('data:')) onData(l.slice(5).trim());
      if (done) break;
    }
  } catch (x) {
    if (signal.aborted || x instanceof AiError) throw x;
    throw new AiError('답을 받다가 연결이 끊겼습니다. 다시 시도해 주세요.');
  } finally { reader.cancel().catch(() => {}); }
  if (finish === 'content_filter') throw new AiError('AI가 이 질문에는 답하지 않았습니다. 고민을 다른 말로 적어 다시 시도해 보세요.');
  if (finish === 'length') throw new AiError('답이 길어 중간에 끊겼습니다. 고민을 조금 좁혀서 다시 물어보세요.');
  if (!got) throw new AiError('빈 답이 왔습니다. 다시 시도하거나 다른 모델을 골라 보세요.');
  if (!finish && !ended) throw new AiError('답을 받다가 연결이 끊겼습니다. 다시 시도해 주세요.');
}
