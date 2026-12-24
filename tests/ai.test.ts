import { describe, expect, it } from 'vitest';
import { askClaude, type ClientFactory } from '../src/ai/claude';
import { buildUserText } from '../src/ai/prompt';
import { sajuFacts } from '../src/pages/saju';
import { computeSaju } from '../src/engine/saju';

const input = { topic: '사주팔자', facts: ['일간: 갑'], question: '이직할까요?' };
const sse = (stop: string) => [
  ['message_start', { type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } }],
  ['content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }],
  ['content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: '차분히 ' } }],
  ['content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: '준비하세요.' } }],
  ['content_block_stop', { type: 'content_block_stop', index: 0 }],
  ['message_delta', { type: 'message_delta', delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 5 } }],
  ['message_stop', { type: 'message_stop' }],
].map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`).join('');

function run(res: () => Response | Promise<Response>) {
  const seen: { url: string; headers: Headers; body: Record<string, unknown> }[] = [];
  const factory: ClientFactory = (Sdk, apiKey) => new Sdk({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 0, fetch: async (url, init) => { seen.push({ url: String(url), headers: new Headers(init?.headers as HeadersInit), body: JSON.parse(String(init?.body)) }); return res(); } });
  let text = '';
  const done = askClaude(input, 'sk-test', (d) => { text += d; }, new AbortController().signal, factory);
  return { done, seen, text: () => text };
}
const ok = (stop: string) => () => new Response(sse(stop), { headers: { 'content-type': 'text/event-stream' } });
const fail = (status: number) => () => new Response(JSON.stringify({ type: 'error', error: { type: 'x', message: 'no' } }), { status, headers: { 'content-type': 'application/json' } });

describe('AI 풀이', () => {
  it('글을 이어서 받고 올바른 요청을 보낸다', async () => {
    const r = run(ok('end_turn')); await r.done;
    expect(r.text()).toBe('차분히 준비하세요.');
    expect(r.seen[0].body).toMatchObject({ model: 'claude-opus-5-6', stream: true, fallbacks: 'default', output_config: { effort: 'medium' } });
    expect(r.seen[0].headers.get('anthropic-beta')).toContain('server-side-fallback-2026-07-01');
    expect(r.seen[0].headers.get('authorization')).toBe('Bearer sk-test');
  });
  it('거절, 끊김, 오류를 알기 쉽게 알린다', async () => {
    await expect(run(ok('refusal')).done).rejects.toThrow('답하지 않았습니다');
    await expect(run(ok('max_tokens')).done).rejects.toThrow('중간에 끊겼습니다');
    await expect(run(fail(401)).done).rejects.toThrow('API 키가 맞지 않습니다');
    await expect(run(fail(429)).done).rejects.toThrow('사용 한도');
    await expect(run(fail(500)).done).rejects.toThrow('잠시 뒤에');
    await expect(run(() => { throw new TypeError('network'); }).done).rejects.toThrow('인터넷 연결');
  });
  it('보내는 내용에 생년월일이 없다', () => {
    const s = computeSaju({ calendar: 'solar', leap: false, year: 1990, month: 5, day: 15, hour: 14, minute: 30, gender: 'male', solarTime: true, lateZi: 'jasi' }).result;
    expect(buildUserText({ topic: '사주팔자', facts: sajuFacts(s), question: '' })).not.toMatch(/1990|5월|15일|14시|14:30/);
  });
});
