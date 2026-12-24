import { AREA_NAME, PLAIN, tojeongMonths, TOJEONG, YEAR_HOW, YEAR_MUCH } from '../content/tojeong';
import type { Tojeong } from '../engine/tojeong';
import type { Topic } from './types';

const KEYS = ['money', 'work', 'people', 'health'];
export function readTojeong(t: Tojeong) {
  const c = TOJEONG[t.code], u = t.upper - 1, m = t.middle - 1;
  const avg = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
  const gap = avg(c.flow.slice(6)) - avg(c.flow.slice(0, 6));
  const max = Math.max(...c.flow), min = Math.min(...c.flow);
  const at = (n: number) => c.flow.flatMap((f, i) => (f === n ? [i + 1] : []));
  return {
    plain: PLAIN[m][t.lower - 1],
    half: gap > 0.3 ? '상반기보다 하반기가 더 잘 풀립니다. 봄에 결과가 없어도 조급해하지 마세요.' : gap < -0.3 ? '상반기의 기운이 더 좋습니다. 중요한 일은 여름 전에 하세요.' : '상반기와 하반기가 고르게 흘러갑니다. 때를 기다리기보다 꾸준히 하는 편이 좋습니다.',
    best: at(max).slice(0, 4), worst: min <= 2 ? at(min).slice(0, 4) : [],
    topics: AREA_NAME.map((title, i): Topic => {
      const much = YEAR_MUCH[m][i], [head, ...rest] = much.slice(1).split(/(?<=\.) /);
      return { key: KEYS[i], title, level: Number(much[0]), head, body: [...rest, YEAR_HOW[u][i]] };
    }),
    months: tojeongMonths(t.code),
  };
}
