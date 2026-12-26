import { ANIMALS, branchOf, branchRel, BRANCH_REL_DESC, BRANCHES, ELEMENTS, gzFull, josa, mod, stemEl, stemHap, stemOf, STEMS, type BranchRel, type Element } from './ganji';
import type { Saju } from './saju';
import type { Traced } from './trace';

export type StemRel = '합' | '생함' | '생받음' | '같음' | '극함' | '극받음';
/** 전통 궁합의 판정. 점수는 매기지 않는다 */
export type Verdict = '좋음' | '보통' | '조심';
export interface CompatItem { key: 'stem' | 'day' | 'animal' | 'element'; label: string; verdict: Verdict; why: string }
export interface Compat { stemRel: StemRel; dayRel: BranchRel; animalRel: BranchRel; animals: [number, number]; fills: { who: 0 | 1; element: Element }[]; items: CompatItem[]; grade: 0 | 1 | 2 | 3 }

const STEM_V: Record<StemRel, Verdict> = { 합: '좋음', 생함: '좋음', 생받음: '좋음', 같음: '보통', 극함: '조심', 극받음: '조심' };
const BRANCH_V: Record<BranchRel, Verdict> = { 육합: '좋음', 삼합: '좋음', 같음: '보통', 보통: '보통', 해: '조심', 원진: '조심', 형: '조심', 충: '조심' };

export function stemRelation(a: number, b: number): StemRel {
  if (stemHap(a, b)) return '합';
  return (['같음', '생함', '극함', '극받음', '생받음'] as const)[mod(Math.floor(b / 2) - Math.floor(a / 2), 5)];
}

/** 띠는 음력 설을 기준으로 한다 */
export const animalOf = (s: Saju) => mod(s.lunar.year - 4, 12);

export function computeCompat(a: Saju, b: Saju, names: [string, string]): Traced<Compat> {
  const sa = stemOf(a.pillars.day), sb = stemOf(b.pillars.day), ba = branchOf(a.pillars.day), bb = branchOf(b.pillars.day);
  const stemRel = stemRelation(sa, sb), dayRel = branchRel(ba, bb);
  const animals: [number, number] = [animalOf(a), animalOf(b)];
  const animalRel = branchRel(...animals);
  const lack = [a, b].map((s) => ELEMENTS.filter((e) => s.counts[e] === 0));
  const fills = ([0, 1] as const).flatMap((who) => lack[who].filter((e) => (who === 0 ? b : a).counts[e] >= 2).map((element) => ({ who, element })));
  const lacking = lack[0].length + lack[1].length;
  const stemWhy: Record<StemRel, string> = {
    합: '두 글자가 짝(천간합)을 이룹니다', 생함: `북돋우는 쪽은 ${names[0]}, 받는 쪽은 ${names[1]}입니다`, 생받음: `북돋우는 쪽은 ${names[1]}, 받는 쪽은 ${names[0]}입니다`,
    같음: '같은 오행이라 결이 닮았습니다', 극함: `이끌려는 쪽은 ${names[0]}입니다`, 극받음: `이끌려는 쪽은 ${names[1]}입니다`,
  };
  const elWhy = lacking === 0 ? '두 사람 모두 다섯 기운을 고루 가졌습니다' : fills.length ? ([0, 1] as const).flatMap((who) => { const els = fills.filter((f) => f.who === who).map((f) => f.element); return els.length ? [`${names[who]}에게 없는 ${els.join(', ')} 기운을 ${names[1 - who]}에게서 얻습니다`] : []; }).join('. ') : '서로 없는 기운을 직접 채워 주지는 못합니다';
  const items: CompatItem[] = [
    { key: 'stem', label: '타고난 성향', verdict: STEM_V[stemRel], why: stemWhy[stemRel] },
    { key: 'day', label: '일상의 호흡', verdict: BRANCH_V[dayRel], why: `${josa(BRANCHES[ba], '과/와')} ${BRANCHES[bb]}: ${BRANCH_REL_DESC[dayRel]}` },
    { key: 'animal', label: '띠의 만남', verdict: BRANCH_V[animalRel], why: `${ANIMALS[animals[0]]}띠와 ${ANIMALS[animals[1]]}띠: ${BRANCH_REL_DESC[animalRel]}` },
    { key: 'element', label: '기운의 보완', verdict: lacking === 0 || fills.length ? '좋음' : '보통', why: elWhy },
  ];
  const good = items.filter((i) => i.verdict === '좋음').length, care = items.filter((i) => i.verdict === '조심').length;
  const grade = care === 0 && good >= 2 ? 0 : good > care ? 1 : good === care ? 2 : 3;
  const step = (id: string, i: CompatItem, lines: string[], yes?: boolean) => ({ id, lines: [...lines, i.why], out: i.verdict, ...(yes === undefined ? {} : { yes }) });
  const four = (s: Saju) => [s.pillars.year, s.pillars.month, s.pillars.day, s.pillars.hour].filter((g) => g !== null).map(gzFull).join(' ');
  return {
    result: { stemRel, dayRel, animalRel, animals, fills, items, grade },
    trace: [
      { id: 'a', lines: [`${names[0]}의 사주`, four(a)], out: `일주 ${gzFull(a.pillars.day)}` },
      { id: 'b', lines: [`${names[1]}의 사주`, four(b)], out: `일주 ${gzFull(b.pillars.day)}` },
      step('hap', items[0], [`${josa(`${STEMS[sa]}(${stemEl(sa)})`, '과/와')} ${STEMS[sb]}(${stemEl(sb)})`], stemRel === '합'),
      step('day', items[1], [`일지 비교: ${dayRel}`]),
      step('animal', items[2], [`띠 비교: ${animalRel}`]),
      { ...step('element', items[3], [`${names[0]}에게 없는 기운: ${lack[0].join(', ') || '없음'}`, `${names[1]}에게 없는 기운: ${lack[1].join(', ') || '없음'}`], lacking > 0) },
      { id: 'result', lines: items.map((i) => `${i.label}: ${i.verdict}`), out: `좋음 ${good}, 조심 ${care}` },
    ],
  };
}
