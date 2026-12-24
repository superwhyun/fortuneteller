import { CARD_TOPICS, MAJOR_SAY, REVERSED_SAY, SUIT_SAY, SUM, type TarotTopic } from '../content/tarotTopics';
import { TAROT } from '../content/tarot';
import type { DrawnCard, Spread } from '../engine/tarot';

export const toneOf = (c: DrawnCard) => CARD_TOPICS[c.id].tone[c.reversed ? 1 : 0];
export const cardText = (c: DrawnCard) => (c.reversed ? TAROT[c.id].down : TAROT[c.id].up);
export const topicText = (c: DrawnCard, topic: TarotTopic) => (topic === 'all' ? null : CARD_TOPICS[c.id][topic][c.reversed ? 1 : 0]);

/** 펼친 카드 전체를 묶은 결론 */
export function sumUp(cards: DrawnCard[], spread: Spread, topic: TarotTopic): { head: string; body: string[]; todo: string } {
  const avg = (l: DrawnCard[]) => l.reduce((n, c) => n + toneOf(c), 0) / l.length;
  const level = avg(cards) < 1.7 ? 0 : avg(cards) <= 2.4 ? 1 : 2;
  const body: string[] = [];
  let head = SUM[topic][level][0];
  if (spread.id === 'choice') {
    const a = avg(cards.slice(1, 3)), b = avg(cards.slice(3, 5));
    head = a === b ? 'A와 B의 분위기가 비슷합니다. 카드보다 내 기준이 중요합니다.' : `카드의 분위기는 ${a > b ? 'A' : 'B'} 쪽이 더 편안합니다.`;
    body.push(a === b ? '포기할 수 없는 조건 하나를 정하고, 그것을 채우는 쪽을 고르세요.' : '과정은 힘들어도 끝이 좋은 쪽이 있는지 두 장씩 나눠 읽어 보세요.');
  }
  const n = cards.length;
  if (n >= 3) {
    if (cards.filter((c) => TAROT[c.id].suit === 'major').length / n > 0.5) body.push(MAJOR_SAY);
    const suit = (['wand', 'cup', 'sword', 'coin'] as const).find((s) => cards.filter((c) => TAROT[c.id].suit === s).length / n >= 0.5);
    if (suit) body.push(SUIT_SAY[suit]);
    if (cards.filter((c) => c.reversed).length / n > 0.6) body.push(REVERSED_SAY);
    const first = toneOf(cards[0]), last = toneOf(cards[n - 1]);
    if (spread.id === 'flow' || spread.id === 'horseshoe') body.push(last > first ? '지난날보다 앞으로가 더 나은 흐름입니다.' : last < first ? '앞으로 조심할 일이 늘 수 있으니 미리 대비하세요.' : '분위기가 크게 바뀌지 않으니, 바꾸고 싶다면 내가 먼저 움직여야 합니다.');
  }
  return { head, body, todo: SUM[topic][level][1] };
}
