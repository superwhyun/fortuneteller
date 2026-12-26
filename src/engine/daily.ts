import { fmt, type Ymd } from './birth';
import { branchOf, branchRel, BRANCH_REL_DESC, BRANCHES, dayGz, gzFull, josa, stemChung, stemHap, stemOf, STEMS, tenGod, type BranchRel, type TenGod } from './ganji';
import type { Saju } from './saju';
import type { Traced } from './trace';

export interface Daily { date: Ymd; gz: number; god: TenGod; rel: BranchRel; hap: boolean; chung: boolean; score: number }
export const REL_SCORE: Record<BranchRel, number> = { 육합: 2, 삼합: 1.5, 같음: 0.5, 보통: 0, 해: -0.5, 원진: -0.5, 형: -1, 충: -1.5 };
/** 하루 전체는 십신도 함께 보므로 합의 몫을 조금 줄인다 */
const DAY_REL: Record<BranchRel, number> = { ...REL_SCORE, 육합: 1.2, 삼합: 1 };
/** 식신, 재성, 정관, 정인은 길한 별, 상관, 편관, 편인, 겁재는 흉한 별로 보는 자평진전의 구분을 따른다 */
const GOD_SCORE: Record<TenGod, number> = { 비견: 0, 겁재: -0.5, 식신: 1, 상관: -0.5, 편재: 0.5, 정재: 1, 편관: -1, 정관: 1, 편인: -0.5, 정인: 1 };

export function computeDaily(s: Saju, date: Ymd): Traced<Daily> {
  const gz = dayGz(date.year, date.month, date.day);
  const me = stemOf(s.pillars.day), myB = branchOf(s.pillars.day);
  const god = tenGod(me, stemOf(gz)), rel = branchRel(myB, branchOf(gz));
  const hap = stemHap(me, stemOf(gz)), chung = stemChung(me, stemOf(gz));
  const raw = 3 + GOD_SCORE[god] + DAY_REL[rel] + (hap ? 0.5 : 0) - (chung ? 0.5 : 0);
  const score = Math.min(5, Math.max(1, Math.round(raw)));
  return {
    result: { date, gz, god, rel, hap, chung, score },
    trace: [
      { id: 'me', lines: [`내 일주: ${gzFull(s.pillars.day)}`, `나를 뜻하는 글자: ${STEMS[me]}`], out: `일간 ${STEMS[me]}, 일지 ${BRANCHES[myB]}` },
      { id: 'today', lines: [`${fmt(date)}의 일진`, `60갑자의 차례로 ${gzFull(gz)}일`], out: `${gzFull(gz)}일` },
      { id: 'god', lines: [`${josa(STEMS[me], '이/가')} 오늘의 ${josa(STEMS[stemOf(gz)], '을/를')} 만나면 ${god}`, hap ? '두 글자가 합을 이룹니다' : chung ? '두 글자가 부딪칩니다' : '합이나 충은 없습니다'], out: god },
      { id: 'rel', lines: [`${josa(BRANCHES[myB], '과/와')} ${BRANCHES[branchOf(gz)]}: ${rel}`, BRANCH_REL_DESC[rel]], out: rel },
      { id: 'result', lines: [`천간은 ${god}${hap ? ', 서로 합' : chung ? ', 서로 충' : ''}`, `지지는 ${rel}`], out: score <= 2 ? '조심할 날' : score === 3 ? '보통인 날' : '좋은 날' },
    ],
  };
}
