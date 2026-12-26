import { hexName, ICHING } from '../content/iching';
import type { Cast } from '../engine/iching';

export interface Passage { title: string; hanja: string; text: string; go: number }
const whole = (no: number, label: string): Passage => { const h = ICHING[no - 1]; return { title: `${label} ${hexName(no)}`, hanja: h.judgment, text: h.text, go: h.go }; };
const line = (no: number, i: number, label: string): Passage => { const l = ICHING[no - 1].lines[i]; return { title: `${label} ${hexName(no)}의 ${i < 6 ? `${i + 1}번째 줄` : '여섯 줄이 모두 변할 때의 글'}`, ...l }; };

/** 변하는 줄의 수에 따라 읽을 글을 고른다(주희, 역학계몽). 첫 번째 글이 중심이다 */
export function readIching(c: Pick<Cast, 'no' | 'moving' | 'changedNo'>): { rule: string; main: Passage; sub: Passage | null; answer: string; todo: string } {
  const m = c.moving.map((x) => x - 1), to = c.changedNo ?? c.no, still = [0, 1, 2, 3, 4, 5].filter((i) => !m.includes(i)), h = ICHING[c.no - 1], t = ICHING[to - 1];
  const now = '지금 괘', next = '바뀐 괘';
  const pick = (): [string, Passage, Passage | null] => {
    switch (m.length) {
      case 0: return ['변하는 줄이 없어 지금 괘의 글을 읽습니다.', whole(c.no, now), null];
      case 1: return ['변하는 줄이 하나라 그 줄의 글을 읽습니다.', line(c.no, m[0], now), null];
      case 2: return ['변하는 줄이 둘이라 두 줄의 글을 읽되, 위쪽 줄을 중심으로 봅니다.', line(c.no, m[1], now), line(c.no, m[0], now)];
      case 3: return ['변하는 줄이 셋이라 지금 괘와 바뀐 괘의 글을 함께 읽고, 지금 괘를 중심으로 봅니다.', whole(c.no, now), whole(to, next)];
      case 4: return ['변하는 줄이 넷이라 바뀐 괘에서 변하지 않은 두 줄을 읽되, 아래쪽 줄을 중심으로 봅니다.', line(to, still[0], next), line(to, still[1], next)];
      case 5: return ['변하는 줄이 다섯이라 바뀐 괘에서 변하지 않은 한 줄을 읽습니다.', line(to, still[0], next), null];
      default: return c.no <= 2 ? ['여섯 줄이 모두 변해, 건괘와 곤괘에만 있는 특별한 글을 읽습니다.', line(c.no, 6, now), null] : ['여섯 줄이 모두 변해 바뀐 괘의 글을 읽습니다.', whole(to, next), null];
    }
  };
  const [rule, main, sub] = pick(), from = main.title.startsWith(next) ? t : h;
  // 괘 전체의 글이 중심일 때만 괘의 답을 쓰고, 줄이 중심이면 그 줄의 글이 곧 답이다
  return { rule, main, sub, answer: main.hanja === from.judgment ? from.answer : main.text, todo: from.todo };
}
