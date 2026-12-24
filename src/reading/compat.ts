import { bondOf, DRAW, FIGHT, LIFE, NEXT, PURSE, PURSE_DIFF, PURSE_SAME, SOOTHE, type Kind, type Purse } from '../content/together';
import type { Compat } from '../engine/compat';
import { BRANCH_REL_DESC, ELEMENT_NAME, josa, stemEl, stemOf } from '../engine/ganji';
import { analyze } from '../engine/insight';
import type { Saju } from '../engine/saju';
import type { Topic } from './types';

function purseOf(s: Saju): Purse {
  const x = analyze(s, 'male'); // 돈 습관에는 성별을 쓰지 않는다
  return x.amount.비겁 === 'many' ? 'share' : x.wealth === 'none' ? 'easy' : x.wealth === 'active' || x.amount.재성 === 'many' ? 'move' : 'save';
}
export function readCompat(a: Saju, b: Saju, names: [string, string], c: Compat, kind: Kind): { topics: Topic[]; next: string } {
  const flip = c.stemRel === '생받음' || c.stemRel === '극받음';
  const [from, to] = flip ? [names[1], names[0]] : names;
  const my = (n: string) => (n === '나' ? '내' : n);
  const split = (t: string) => t.replaceAll('{a}', my(from)).replaceAll('{b}', my(to)).split('|') as [string, string];
  const [dh, db] = split(DRAW[c.stemRel][kind]), [fh, fb] = split(FIGHT[bondOf(c.dayRel)][kind]);
  const el = [a, b].map((s) => stemEl(stemOf(s.pillars.day))), purse = [purseOf(a), purseOf(b)];
  const day = `두 사람이 태어난 날의 아래 글자는 ${BRANCH_REL_DESC[c.dayRel]}입니다${c.dayRel === '보통' ? '' : `(${c.dayRel})`}.`;
  return {
    topics: [
      { key: 'draw', title: '끌리는 점', head: dh, body: [db], why: [`${c.items[0].why}.`] },
      { key: 'fight', title: '자주 다툴 이유', head: fh, body: [fb], why: [day] },
      { key: 'soothe', title: '화해하는 법', head: el[0] === el[1] ? '두 사람은 풀리는 방법이 비슷합니다.' : '두 사람은 풀리는 방법이 다릅니다.', body: el[0] === el[1] ? [`둘 다 이렇게 풀립니다: ${SOOTHE[el[0]]}`] : names.map((n, i) => `${n === '나' ? '내가' : josa(n, '이/가')} 서운해할 때: ${SOOTHE[el[i]]}`), why: names.map((n, i) => `${josa(n, '은/는')} ${ELEMENT_NAME[el[i]]} 기운의 날에 태어났습니다.`) },
      { key: 'life', title: '돈과 생활 습관', head: purse[0] === purse[1] ? `둘 다 ${PURSE[purse[0]]}입니다.` : '돈을 쓰는 방식이 서로 다릅니다.', body: [...(purse[0] === purse[1] ? [PURSE_SAME[purse[0]]] : [...names.map((n, i) => `${josa(n, '은/는')} ${PURSE[purse[i]]}입니다.`), PURSE_DIFF[kind]]), LIFE[c.dayRel]], why: ['두 사람의 사주에서 재물과 동료를 뜻하는 글자의 많고 적음을 견주었습니다.', day] },
    ],
    next: NEXT[kind][c.total >= 78 ? 0 : c.total >= 62 ? 1 : 2],
  };
}
