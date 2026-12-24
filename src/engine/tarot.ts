import { cryptoRng, type Rng } from './random';
import type { Traced, TraceStep } from './trace';

export interface DrawnCard { id: number; reversed: boolean }
export const DECK_SIZE = 78;
/** 카드를 놓는 방법. at은 결과 화면의 자리 [열, 행] */
export interface Spread { id: string; name: string; use: string; cols: number; places: { name: string; ask: string; at: [number, number] }[] }
const P = (name: string, ask: string, col: number, row: number) => ({ name, ask, at: [col, row] as [number, number] });
export const SPREADS: Spread[] = [
  { id: 'one', name: '오늘의 한 장', use: '가볍게 하루를 볼 때', cols: 1, places: [P('오늘의 카드', '오늘 마음에 둘 것', 1, 1)] },
  { id: 'flow', name: '세 장의 흐름', use: '일이 흘러가는 방향이 궁금할 때', cols: 3, places: [P('지난날', '지나온 흐름', 1, 1), P('지금', '지금의 모습', 2, 1), P('앞날', '앞으로의 흐름', 3, 1)] },
  { id: 'advice', name: '상황과 조언', use: '무엇을 해야 할지 막막할 때', cols: 3, places: [P('상황', '지금 놓인 처지', 1, 1), P('걸림돌', '나를 막는 것', 2, 1), P('조언', '해 볼 만한 태도', 3, 1)] },
  { id: 'choice', name: '둘 중 하나', use: 'A와 B 사이에서 고민할 때', cols: 3, places: [P('지금의 나', '선택 앞에 선 나', 2, 3), P('A의 과정', 'A를 고르면 겪을 일', 1, 2), P('A의 끝', 'A가 닿는 곳', 1, 1), P('B의 과정', 'B를 고르면 겪을 일', 3, 2), P('B의 끝', 'B가 닿는 곳', 3, 1)] },
  { id: 'relation', name: '두 사람', use: '연애, 친구, 동료 사이가 궁금할 때', cols: 3, places: [P('나', '내가 보이는 마음', 1, 2), P('상대', '상대에게서 비치는 마음', 3, 2), P('둘 사이', '지금의 관계', 2, 2), P('걸림돌', '사이를 막는 것', 2, 3), P('나아갈 길', '관계가 향하는 쪽', 2, 1)] },
  { id: 'horseshoe', name: '말발굽', use: '한 가지 일을 여러 면에서 볼 때', cols: 3, places: [P('지난날', '지나온 흐름', 1, 1), P('지금', '지금의 모습', 1, 2), P('숨은 영향', '아직 못 본 것', 1, 3), P('걸림돌', '넘어야 할 것', 2, 4), P('주변', '둘레 사람과 환경', 3, 3), P('조언', '해 볼 만한 태도', 3, 2), P('결과', '이대로 갈 때 닿는 곳', 3, 1)] },
  { id: 'celtic', name: '켈틱 크로스', use: '큰 고민을 깊이 살필 때', cols: 4, places: [P('지금', '문제의 한가운데', 2, 2), P('가로막는 것', '지금을 가로지르는 힘', 2, 2), P('바라는 것', '마음에 둔 목표', 2, 1), P('바탕', '일의 뿌리', 2, 3), P('지난날', '지나가는 흐름', 1, 2), P('다가올 일', '곧 만날 흐름', 3, 2), P('나', '나의 태도', 4, 4), P('주변', '둘레 사람과 환경', 4, 3), P('기대와 걱정', '바라면서도 겁내는 것', 4, 2), P('결과', '이대로 갈 때 닿는 곳', 4, 1)] },
];
/** 카드가 많으면 순서도에서 뒤집기와 방향을 한 단계로 합친다 */
export const isLong = (count: number) => count > 3;

/** 78장을 섞고 방향까지 정한다. 고르기 전에 끝나므로 어느 자리를 골라도 결과는 이미 놓여 있다. */
export function shuffleDeck(rng: Rng = cryptoRng): DrawnCard[] {
  const deck = Array.from({ length: DECK_SIZE }, (_, i) => i);
  for (let i = DECK_SIZE - 1; i > 0; i--) { const j = rng(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  return deck.map((id) => ({ id, reversed: rng(2) === 1 }));
}

/** 이미 고른 자리는 두고 나머지를 무작위로 채운다 */
export function fillPicks(picks: number[], count: number, rng: Rng = cryptoRng): number[] {
  const out = [...picks];
  while (out.length < count) { const p = rng(DECK_SIZE); if (!out.includes(p)) out.push(p); }
  return out;
}

/** 펼친 카드에서 고른 자리(0~77)를 차례로 뒤집는다 */
export function readPicks(deck: DrawnCard[], picks: number[], nameOf: (id: number) => string, spread: Spread): Traced<DrawnCard[]> {
  const pos = spread.places.map((p) => p.name), long = isLong(pos.length);
  const cards = picks.map((p) => deck[p]);
  const trace: TraceStep[] = [{ id: 'shuffle', lines: ['78장을 뒤에서부터 한 장씩', '무작위 자리와 맞바꿉니다', '77번 섞은 뒤 뒤집어 펼침'], out: '섞기 완료' }];
  cards.forEach((c, i) => {
    trace.push({ id: `card${i + 1}`, lines: [`${pos[i]}: ${spread.places[i].ask}`, `펼친 78장 가운데 ${picks[i] + 1}번째 자리`], out: long ? `${nameOf(c.id)} (${c.reversed ? '역' : '정'})` : nameOf(c.id) });
    if (!long) trace.push({ id: `dir${i + 1}`, yes: c.reversed, lines: [c.reversed ? '카드가 거꾸로 나왔습니다' : '카드가 바로 나왔습니다'], out: c.reversed ? '역방향' : '정방향' });
  });
  trace.push({ id: 'result', lines: cards.map((c, i) => `${pos[i]}: ${nameOf(c.id)}${c.reversed ? ' (역)' : ''}`), out: '카드 펼치기' });
  return { result: cards, trace };
}
