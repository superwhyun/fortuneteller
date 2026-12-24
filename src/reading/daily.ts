import { TODAY, TODAY_REL } from '../content/today';
import type { Daily } from '../engine/daily';
import type { Topic } from './types';

export interface DailyReading { head: string; body: string; topics: Topic[]; dos: string; dont: string }
export function readDaily(d: Daily): DailyReading {
  const t = TODAY[d.god], r = TODAY_REL[d.rel], turn = Math.floor(d.gz / 10) % 2;
  const make = (key: string, title: string, raw: string, adj = 0, close: string[] = []): Topic => {
    const [head, ...rest] = raw.slice(1).split(/(?<=\.) /);
    return { key, title, level: Math.min(5, Math.max(1, Number(raw[0]) + adj)), head, body: [...rest, ...close] };
  };
  return {
    head: t.all, body: [r.text, ...(d.hap ? ['사람과의 만남에 특히 좋습니다.'] : []), ...(d.chung ? ['생각이 부딪치기 쉬우니 중요한 말은 한 번 더 고르세요.'] : [])].join(' '),
    topics: [make('money', '돈', t.money), make('work', '일과 공부', t.work), make('love', '연애와 가까운 사람', t.love, r.adj, [r.close]), make('people', '사람들', t.people, r.adj)],
    dos: t.dos[turn], dont: t.donts[turn],
  };
}
