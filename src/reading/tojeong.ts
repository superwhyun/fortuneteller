import { TOJEONG, TOPIC_WORDS } from '../content/tojeong';
import type { Tojeong } from '../engine/tojeong';
import type { Topic } from './types';

const split = (t: string) => t.split(/(?<=[.!?]) /);
const avg = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
const names = (l: number[]) => l.map((m) => `${m}월`).join(', ');

/** 풀이를 새로 짓지 않는다. 총운과 달별 글을 그대로 쓰고, 분야별 운은 그 주제를 말한 문장만 모은다 */
export function readTojeong(t: Pick<Tojeong, 'code'>) {
  const c = TOJEONG[t.code], levels = c.months.map((m) => m.level);
  const max = Math.max(...levels), min = Math.min(...levels), gap = avg(levels.slice(6)) - avg(levels.slice(0, 6));
  const at = (n: number) => c.months.filter((m) => m.level === n).map((m) => m.month);
  const topics = TOPIC_WORDS.flatMap(([key, title, words]): Topic[] => {
    const year = split(c.year).filter((s) => words.test(s));
    const hits = c.months.map((m) => ({ ...m, text: split(m.text).filter((s) => words.test(s)).join(' ') })).filter((m) => m.text);
    if (!hits.length) return [];
    const good = hits.filter((m) => m.level >= 4).map((m) => m.month), bad = hits.filter((m) => m.level <= 2).map((m) => m.month);
    const head = [good.length && `좋은 달은 ${names(good)}`, bad.length && `조심할 달은 ${names(bad)}`].filter(Boolean).join(', ');
    return [{ key, title, head: head ? `${head}입니다.` : '크게 좋거나 나쁜 달 없이 지나갑니다.', body: [...year.map((s) => `한 해 전체: ${s}`), ...hits.map((m) => `${m.month}월: ${m.text}`)] }];
  });
  return {
    ...c, topics, best: at(max), worst: min <= 2 ? at(min) : [],
    half: gap > 0.4 ? '달별로 보면 하반기가 상반기보다 좋습니다.' : gap < -0.4 ? '달별로 보면 상반기가 하반기보다 좋습니다.' : '달별로 보면 상반기와 하반기가 비슷합니다.',
  };
}
