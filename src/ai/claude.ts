import type Anthropic from '@anthropic-ai/sdk';
import { buildUserText, SYSTEM, type AiInput } from './prompt';
import { AiError } from './types';

export const MODEL = 'claude-opus-5-6';
export type ClientFactory = (sdk: typeof Anthropic, apiKey: string) => Pick<Anthropic, 'beta'>;
const defaultFactory: ClientFactory = (Sdk, apiKey) => new Sdk({ apiKey, dangerouslyAllowBrowser: true });

export async function askClaude(input: AiInput, apiKey: string, onText: (delta: string) => void, signal: AbortSignal, factory = defaultFactory): Promise<void> {
  const { default: Sdk } = await import('@anthropic-ai/sdk');
  const client = factory(Sdk, apiKey);
  try {
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: 'medium' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      messages: [{ role: 'user', content: buildUserText(input) }],
    }, { signal });
    stream.on('text', onText);
    const msg = await stream.finalMessage();
    if (msg.stop_reason === 'refusal') throw new AiError('AI가 이 질문에는 답하지 않았습니다. 고민을 다른 말로 적어 다시 시도해 보세요.');
    if (msg.stop_reason === 'max_tokens') throw new AiError('답이 길어 중간에 끊겼습니다. 고민을 조금 좁혀서 다시 물어보세요.');
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (e instanceof Sdk.APIUserAbortError) return;
    if (e instanceof Sdk.AuthenticationError) throw new AiError('API 키가 맞지 않습니다. 키를 다시 확인해 주세요.');
    if (e instanceof Sdk.PermissionDeniedError) throw new AiError('이 키로는 해당 모델을 쓸 수 없습니다. Claude Console에서 권한을 확인해 주세요.');
    if (e instanceof Sdk.RateLimitError) throw new AiError('사용 한도에 닿았습니다. 잠시 뒤에 다시 시도해 주세요.');
    if (e instanceof Sdk.APIConnectionError) throw new AiError('인터넷 연결을 확인하고 다시 시도해 주세요.');
    if (e instanceof Sdk.APIError) throw new AiError(e.status === 400 ? `요청이 받아들여지지 않았습니다. 잔액이나 계정 설정을 확인해 주세요. (${e.message})` : `AI 서비스에 문제가 있습니다. 잠시 뒤에 다시 시도해 주세요. (오류 ${e.status ?? '알 수 없음'})`);
    throw e;
  }
}
