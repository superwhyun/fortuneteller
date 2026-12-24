/** 사주에서 풀이의 근거를 뽑는다: 글자 묶음의 많고 적음, 기둥끼리의 합과 충, 시기마다 나에게 맞는 정도 */
import { getSolarTerm } from 'manseryeok';
import { branchEl, branchMainStem, branchOf, branchRel, ELEMENTS, mod, monthGz, stemEl, stemOf, TEN_GODS, tenGod, yearGz, type BranchRel, type Element, type TenGod } from './ganji';
import type { Luck, Saju } from './saju';

export const GROUPS = ['비겁', '식상', '재성', '관성', '인성'] as const;
export type Group = (typeof GROUPS)[number];
export const groupOf = (g: TenGod): Group => GROUPS[Math.floor(TEN_GODS.indexOf(g) / 2)];
export type Amount = 'none' | 'some' | 'many';

/** 어떤 간지(대운, 해, 달)가 나에게 맞는 정도. level은 1(버거움)~5(잘 맞음) */
export interface Fit { gz: number; god: TenGod; group: Group; branchGroup: Group; rel: BranchRel; level: number; good: boolean }
const REL_ADJ: Record<BranchRel, number> = { 육합: 0.4, 삼합: 0.4, 같음: 0, 보통: 0, 해: -0.4, 원진: -0.4, 형: -0.4, 충: -1 };

/** 기운이 강하면 쓰는 오행(식상, 재성, 관성)이, 여리면 돕는 오행(비겁, 인성)이 맞는다 */
export function goodElements(s: Saju): Element[] {
  const my = Math.floor(stemOf(s.pillars.day) / 2);
  return (s.strong ? [1, 2, 3] : [0, 4]).map((k) => ELEMENTS[mod(my + k, 5)]);
}
export function fitOf(s: Saju, gz: number): Fit {
  const me = stemOf(s.pillars.day), good = goodElements(s);
  const god = tenGod(me, stemOf(gz)), rel = branchRel(branchOf(s.pillars.day), branchOf(gz));
  const sg = good.includes(stemEl(stemOf(gz))), bg = good.includes(branchEl(branchOf(gz)));
  const level = Math.min(5, Math.max(1, Math.round(3 + (sg ? 0.6 : -0.6) + (bg ? 0.6 : -0.6) + REL_ADJ[rel])));
  return { gz, god, group: groupOf(god), branchGroup: groupOf(tenGod(me, branchMainStem(branchOf(gz)))), rel, level, good: level >= 4 || (level === 3 && sg) };
}

export type StageKey = 'early' | 'youth' | 'middle' | 'late';
export interface Stage { key: StageKey; from: number; to: number; pillar: 'year' | 'month' | 'day' | 'hour'; group: Group | null; lucks: LuckFit[]; level: number }
export type LuckFit = Luck & { fit: Fit };
export interface Insight {
  /** 나를 뺀 글자 수 (시간을 모르면 5) */
  total: number;
  count: Record<Group, number>;
  amount: Record<Group, Amount>;
  /** 태어난 달을 크게 본 가장 센 묶음 */
  main: Group;
  monthGroup: Group;
  partnerGod: TenGod;
  star: Group;
  /** 이웃한 기둥의 지지 관계 */
  links: { yearMonth: BranchRel; monthDay: BranchRel; dayHour: BranchRel | null };
  wealth: 'steady' | 'active' | 'both' | 'none';
  lucks: LuckFit[];
  stages: Stage[];
}

export function analyze(s: Saju, gender: 'male' | 'female'): Insight {
  const g = s.gods, my = Math.floor(stemOf(s.pillars.day) / 2);
  const gods: [TenGod, number][] = [
    [g.year!.stem as TenGod, 1], [g.year!.branch, 1], [g.month!.stem as TenGod, 1], [g.month!.branch, 3], [g.day!.branch, 1.5],
    ...(g.hour ? [[g.hour.stem as TenGod, 1], [g.hour.branch, 1]] as [TenGod, number][] : []),
  ];
  const total = gods.length;
  const count = Object.fromEntries(GROUPS.map((x, i) => [x, s.counts[ELEMENTS[mod(my + i, 5)]] - (i === 0 ? 1 : 0)])) as Record<Group, number>;
  const amount = Object.fromEntries(GROUPS.map((x) => [x, count[x] === 0 ? 'none' : count[x] / total >= 0.4 ? 'many' : 'some'])) as Record<Group, Amount>;
  const weight = (x: Group) => gods.reduce((n, [t, w]) => n + (groupOf(t) === x ? w : 0), 0);
  const monthGroup = groupOf(g.month!.branch);
  const main = GROUPS.reduce((a, x) => (weight(x) > weight(a) ? x : a), monthGroup);
  const has = (t: TenGod) => gods.some(([x]) => x === t);
  const b = (k: 'year' | 'month' | 'day') => branchOf(s.pillars[k]);
  const lucks = s.luck.map((l) => ({ ...l, fit: fitOf(s, l.gz) }));
  const stage = (key: StageKey, from: number, to: number, pillar: Stage['pillar']): Stage => {
    // 대운 하나는 10년이므로, 시기와 겹치는 햇수만큼 무게를 둔다
    const over = lucks.map((l) => [l, Math.min(to, l.age + 9) - Math.max(from, l.age) + 1] as const).filter(([, n]) => n >= 3);
    const years = over.reduce((n, [, w]) => n + w, 0);
    return { key, from, to, pillar, group: g[pillar] ? groupOf(g[pillar]!.branch) : null, lucks: over.map(([l]) => l), level: years ? Math.round(over.reduce((n, [l, w]) => n + l.fit.level * w, 0) / years) : 3 };
  };
  return {
    total, count, amount, main, monthGroup, partnerGod: g.day!.branch, star: gender === 'male' ? '재성' : '관성',
    links: { yearMonth: branchRel(b('year'), b('month')), monthDay: branchRel(b('month'), b('day')), dayHour: s.pillars.hour === null ? null : branchRel(b('day'), branchOf(s.pillars.hour)) },
    wealth: has('정재') ? (has('편재') ? 'both' : 'steady') : has('편재') ? 'active' : 'none',
    lucks,
    stages: [stage('early', 1, 19, 'year'), stage('youth', 20, 39, 'month'), stage('middle', 40, 59, 'day'), stage('late', 60, 85, 'hour')],
  };
}

export interface MonthFit extends Fit { month: number; from: { month: number; day: number } }
/** 사주의 한 해는 입춘에 시작한다. 첫 달(인월)은 양력 2월 초, 마지막 달(축월)은 다음 해 1월 초부터다 */
export function yearMonths(s: Saju, year: number): MonthFit[] {
  return Array.from({ length: 12 }, (_, i) => {
    const t = i === 11 ? getSolarTerm(year + 1, 0) : getSolarTerm(year, (i + 1) * 2);
    const d = new Date(t.date.getTime() + 9 * 3600000);
    return { ...fitOf(s, monthGz(stemOf(yearGz(year)), i + 1)), month: ((i + 1) % 12) + 1, from: { month: d.getUTCMonth() + 1, day: d.getUTCDate() } };
  });
}
