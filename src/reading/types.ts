/** 주제 하나의 풀이. 화면에는 제목과 결론이 먼저 보이고, 펼치면 나머지가 나온다 */
export interface Topic { key: string; title: string; level?: number; head: string; body: string[]; care?: string; todo?: string; why?: string[] }
export const LEVEL_WORD = ['', '조심', '조심', '보통', '좋음', '아주 좋음'];
/** AI와 복사 글에 쓰는 한 줄 요약 */
export const topicFact = (t: Topic) => `${t.title}${t.level ? `(${LEVEL_WORD[t.level]})` : ''}: ${t.head}${t.body[0] ? ` ${t.body[0]}` : ''}${t.care ? ` 조심할 점: ${t.care}` : ''}`;
