import { getSolarTerm } from 'manseryeok';
import { fmt, fmtLunar, resolveDates, type Birth, type Ymd } from './birth';
import { ANIMALS, branchOf, branchRel, BRANCH_REL_DESC, BRANCHES, dayGz, dayNumber, gzFull, josa, mod, pad, yearGz, type BranchRel } from './ganji';
import { koreaOffset } from './koreaTime';
import { REL_SCORE } from './daily';
import type { Traced } from './trace';

export const SIGNS = ['양자리', '황소자리', '쌍둥이자리', '게자리', '사자자리', '처녀자리', '천칭자리', '전갈자리', '사수자리', '염소자리', '물병자리', '물고기자리'] as const;

export interface AnimalFortune { animal: number; todayGz: number; rel: BranchRel; score: number; notes: string[] }
export function computeAnimal(b: Birth, date: Ymd): Traced<AnimalFortune> {
  const { solar, lunar } = resolveDates(b);
  const g = yearGz(lunar.year), animal = branchOf(g);
  const todayGz = dayGz(date.year, date.month, date.day), rel = branchRel(animal, branchOf(todayGz));
  const score = Math.min(5, Math.max(1, Math.round(3 + REL_SCORE[rel])));
  const wall = Date.UTC(solar.year, solar.month - 1, solar.day, b.hour ?? 12, b.minute);
  const off = koreaOffset(wall);
  const ipchunYear = wall - (off.standard + (off.dst ? 60 : 0)) * 60000 >= getSolarTerm(solar.year, 2).date.getTime() ? solar.year : solar.year - 1;
  const notes = ipchunYear !== lunar.year ? [`설과 입춘 사이에 태어나 기준에 따라 띠가 다릅니다. 여기서는 음력 설 기준으로 ${ANIMALS[animal]}띠이고, 사주에서 쓰는 입춘 기준으로는 ${ANIMALS[branchOf(yearGz(ipchunYear))]}띠입니다.`] : [];
  return {
    result: { animal, todayGz, rel, score, notes },
    trace: [
      { id: 'input', lines: [`양력 ${fmt(solar)}`, `→ ${fmtLunar(lunar)}`], out: `음력 ${lunar.year}년생` },
      { id: 'animal', lines: [`음력 ${lunar.year}년은 ${gzFull(g)}년`, `${BRANCHES[animal]}의 동물은 ${ANIMALS[animal]}`], out: `${ANIMALS[animal]}띠`, table: { caption: '열두 띠', columns: 4, cells: ANIMALS.map((a, i) => ({ label: BRANCHES[i], value: a, hit: i === animal })) } },
      { id: 'today', lines: [`${fmt(date)}은 ${gzFull(todayGz)}일`], out: `${ANIMALS[branchOf(todayGz)]}의 날` },
      { id: 'rel', lines: [`${josa(BRANCHES[animal], '과/와')} ${BRANCHES[branchOf(todayGz)]}: ${rel}`, BRANCH_REL_DESC[rel]], out: `${rel}, 별 ${score}개` },
    ],
  };
}

export interface SignFortune { sign: number; seed: number; notes: string[] }
/** 별자리 경계(황경 30도 단위)는 24절기의 중기와 같은 순간이다 */
export function computeSign(b: Birth, date: Ymd): Traced<SignFortune> {
  const { solar } = resolveDates(b);
  const wall = Date.UTC(solar.year, solar.month - 1, solar.day, b.hour ?? 12, b.hour === null ? 0 : b.minute);
  const off = koreaOffset(wall);
  const instant = wall - (off.standard + (off.dst ? 60 : 0)) * 60000;
  const list = [solar.year - 1, solar.year].flatMap((y) => Array.from({ length: 12 }, (_, k) => { const t = getSolarTerm(y, k * 2 + 1); return { ms: t.date.getTime(), name: t.name, sign: mod(k - 2, 12) }; })).sort((a, c) => a.ms - c.ms);
  const cur = list.findLast((t) => t.ms <= instant)!;
  const kst = (ms: number) => { const d = new Date(ms + 9 * 3600000); return `${d.getUTCFullYear()}.${d.getUTCMonth() + 1}.${d.getUTCDate()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
  const dayStart = Date.UTC(solar.year, solar.month - 1, solar.day) - 9 * 3600000;
  const edge = b.hour === null && list.find((t) => t.ms > dayStart && t.ms < dayStart + 86400000);
  const sign = cur.sign;
  const seed = mod(dayNumber(date.year, date.month, date.day) * 7 + sign * 13, 1_000_003);
  return {
    result: { sign, seed, notes: edge ? [`태어난 날 ${kst(edge.ms).split(' ')[1]}에 별자리가 바뀌어, 태어난 시간에 따라 ${SIGNS[mod(edge.sign - 1, 12)]} 또는 ${SIGNS[edge.sign]}가 됩니다.`] : [] },
    trace: [
      { id: 'input', lines: [`양력 ${fmt(solar)}${b.hour === null ? '' : ` ${pad(b.hour)}:${pad(b.minute)}`}`], out: `${solar.month}월 ${solar.day}일생` },
      { id: 'sun', lines: [`태양이 황경 ${sign * 30}도를 지난 때(${cur.name})`, kst(cur.ms), `그 뒤에 태어났으므로 ${SIGNS[sign]}`], out: `황경 ${sign * 30}~${sign * 30 + 30}도` },
      { id: 'sign', lines: [`30도씩 나눈 열두 칸 중 ${sign + 1}번째`], out: SIGNS[sign], table: { caption: '열두 별자리', columns: 3, cells: SIGNS.map((x, i) => ({ label: `${i * 30}도`, value: x.replace('자리', ''), hit: i === sign })) } },
      { id: 'pick', lines: [`${fmt(date)}과 ${SIGNS[sign]} 번호로 오늘의 문구를 고릅니다`, '천체 계산이 아닌 재미용 문구입니다'], out: '오늘의 문구' },
    ],
  };
}
