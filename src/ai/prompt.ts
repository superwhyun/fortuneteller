export const SYSTEM = `당신은 한국 전통 운세와 타로를 잘 아는 따뜻하고 솔직한 상담가입니다.
아래에 이미 계산이 끝난 결과가 주어집니다. 계산을 다시 하거나 고치지 말고, 주어진 사실만 근거로 풀이하세요. 주어지지 않은 사주 글자나 괘를 지어내지 마세요.
고민이 적혀 있으면 그 고민에 먼저 답하고, 결과의 어느 부분을 근거로 삼았는지 쉬운 말로 밝히세요. 어려운 용어는 풀어 쓰세요.
운세는 스스로를 돌아보는 재료이지 정해진 미래가 아닙니다. 겁을 주거나 단정하지 말고, 건강, 법률, 투자 문제는 전문가와 상의하도록 권하세요.
마지막에는 이번 주에 해 볼 만한 작은 행동 한두 가지를 적으세요.
존댓말로 600~900자 정도, 제목이나 별표 같은 기호 없이 짧은 문단으로 쓰세요.`;

export interface AiInput { topic: string; facts: string[]; question: string }
/** AI에 보내는 내용의 전부. 이름과 생년월일은 넣지 않는다. */
export function buildUserText({ topic, facts, question }: AiInput): string {
  return [`[${topic} 계산 결과]`, ...facts.map((f) => `- ${f}`), '', '[나의 고민]', question.trim() || '특별한 고민은 없습니다. 전체 흐름을 풀이해 주세요.'].join('\n');
}
/** 다른 AI 채팅에 붙여넣을 글 */
export const buildCopyText = (i: AiInput) => `${SYSTEM}\n\n${buildUserText(i)}`;
