import { ANIMALS, branchOf, branchRel, BRANCH_REL_DESC, BRANCHES, ELEMENTS, gzFull, josa, mod, stemEl, stemHap, stemOf, STEMS, type BranchRel, type Element } from './ganji';
import type { Saju } from './saju';
import type { Traced } from './trace';

export type StemRel = '합' | '생함' | '생받음' | '같음' | '극함' | '극받음';
export interface CompatItem { key: 'stem' | 'day' | 'animal' | 'element'; label: string; score: number; max: number; why: string }
export interface Compat { stemRel: StemRel; dayRel: BranchRel; animalRel: BranchRel; animals: [number, number]; fills: { who: 0 | 1; element: Element }[]; items: CompatItem[]; total: number }

const STEM_PCT: Record<StemRel, number> = { 합: 100, 생함: 88, 생받음: 88, 같음: 72, 극함: 55, 극받음: 55 };
const BRANCH_PCT: Record<BranchRel, number> = { 육합: 100, 삼합: 92, 같음: 76, 보통: 70, 해: 55, 원진: 48, 형: 48, 충: 42 };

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
  const elPct = lacking === 0 ? 80 : 50 + Math.round((fills.length / lacking) * 50);
  const pts = (pct: number, max: number) => Math.round((pct * max) / 100);
  const stemWhy: Record<StemRel, string> = {
    합: '두 글자가 짝(천간합)을 이룹니다', 생함: `북돋우는 쪽은 ${names[0]}, 받는 쪽은 ${names[1]}입니다`, 생받음: `북돋우는 쪽은 ${names[1]}, 받는 쪽은 ${names[0]}입니다`,
    같음: '같은 오행이라 결이 닮았습니다', 극함: `이끌려는 쪽은 ${names[0]}입니다`, 극받음: `이끌려는 쪽은 ${names[1]}입니다`,
  };
  const elWhy = lacking === 0 ? '두 사람 모두 다섯 기운을 고루 가졌습니다' : fills.length ? ([0, 1] as const).flatMap((who) => { const els = fills.filter((f) => f.who === who).map((f) => f.element); return els.length ? [`${names[who]}에게 없는 ${els.join(', ')} 기운을 ${names[1 - who]}에게서 얻습니다`] : []; }).join('. ') : '서로 없는 기운을 직접 채워 주지는 못합니다';
  const items: CompatItem[] = [
    { key: 'stem', label: '타고난 성향', score: pts(STEM_PCT[stemRel], 35), max: 35, why: stemWhy[stemRel] },
    { key: 'day', label: '일상의 호흡', score: pts(BRANCH_PCT[dayRel], 25), max: 25, why: `${josa(BRANCHES[ba], '과/와')} ${BRANCHES[bb]}: ${BRANCH_REL_DESC[dayRel]}` },
    { key: 'animal', label: '띠의 만남', score: pts(BRANCH_PCT[animalRel], 15), max: 15, why: `${ANIMALS[animals[0]]}띠와 ${ANIMALS[animals[1]]}띠: ${BRANCH_REL_DESC[animalRel]}` },
    { key: 'element', label: '기운의 보완', score: pts(elPct, 25), max: 25, why: elWhy },
  ];
  const total = items.reduce((s, i) => s + i.score, 0);
  const step = (id: string, i: CompatItem, lines: string[], yes?: boolean) => ({ id, lines: [...lines, i.why], out: `${i.score} / ${i.max}점`, ...(yes === undefined ? {} : { yes }) });
  const four = (s: Saju) => [s.pillars.year, s.pillars.month, s.pillars.day, s.pillars.hour].filter((g) => g !== null).map(gzFull).join(' ');
  return {
    result: { stemRel, dayRel, animalRel, animals, fills, items, total },
    trace: [
      { id: 'a', lines: [`${names[0]}의 사주`, four(a)], out: `일주 ${gzFull(a.pillars.day)}` },
      { id: 'b', lines: [`${names[1]}의 사주`, four(b)], out: `일주 ${gzFull(b.pillars.day)}` },
      step('hap', items[0], [`${josa(`${STEMS[sa]}(${stemEl(sa)})`, '과/와')} ${STEMS[sb]}(${stemEl(sb)})`], stemRel === '합'),
      step('day', items[1], [`일지 비교: ${dayRel}`]),
      step('animal', items[2], [`띠 비교: ${animalRel}`]),
      { ...step('element', items[3], [`${names[0]}에게 없는 기운: ${lack[0].join(', ') || '없음'}`, `${names[1]}에게 없는 기운: ${lack[1].join(', ') || '없음'}`], lacking > 0) },
      { id: 'result', lines: items.map((i) => `${i.label} ${i.score}점`), out: `${total}점` },
    ],
  };
}
