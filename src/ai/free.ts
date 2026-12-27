import { readAnswer } from './openai';
import type { AiInput } from './prompt';
import { AiError } from './types';

// 이 사이트가 요금을 내는 무료 AI(api/ask.ts). 공개 사이트에만 있다
/** 안내 글에 쓰는 하루 횟수. 실제 제한은 api/ask.ts가 한다(같은 값인지 테스트로 확인) */
export const FREE_LIMIT = 10;
export interface FreeStatus { ready: boolean; left: number; limit: number; full?: boolean }
const URL_ = './api/ask';
export async function freeStatus(fetcher: typeof fetch = (...a) => fetch(...a)): Promise<FreeStatus | null> {
  try { const r = await fetcher(URL_, { cache: 'no-store' }), j = r.ok ? await r.json() : null; return typeof j?.left === 'number' && j.ready === true ? j : null; } catch { return null; }
}
/** 내 횟수를 처음으로 돌린다. 안 되면 null */
export async function resetFree(fetcher: typeof fetch = (...a) => fetch(...a)): Promise<FreeStatus | null> {
  try { const r = await fetcher(URL_, { method: 'DELETE' }), j = r.ok ? await r.json() : null; return j?.ready === true && typeof j.left === 'number' ? j : null; } catch { return null; }
}
export async function askFree(input: AiInput, onText: (d: string) => void, signal: AbortSignal, fetcher: typeof fetch = (...a) => fetch(...a)): Promise<void> {
  let res: Response;
  try { res = await fetcher(URL_, { method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify(input) }); } catch (e) {
    if (signal.aborted) throw e;
    throw new AiError('인터넷 연결을 확인하고 다시 시도해 주세요.');
  }
  if (!res.ok) {
    let m: unknown;
    try { m = (await res.json())?.error?.message; } catch { /* 아래 말로 알린다 */ }
    throw new AiError(typeof m === 'string' ? m : '무료 AI를 쓸 수 없습니다. 잠시 뒤에 다시 시도해 주세요.');
  }
  return readAnswer(res, onText, signal);
}
