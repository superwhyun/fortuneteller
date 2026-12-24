import { lunarToSolar } from 'manseryeok';
import { fmt, fmtLunar, lunarMonthDays, resolveDates, type Birth } from './birth';
import { BRANCHES, BRANCHES_H, branchOf, dayGz, gzFull, gzName, monthGz, stemOf, STEMS, STEMS_H, yearGz } from './ganji';
import type { Traced, TraceStep, TraceTable } from './trace';

/** 선천수: 갑기자오 9, 을경축미 8, 병신인신 7, 정임묘유 6, 무계진술 5, 사해 4 */
export const SEON_STEM = [9, 8, 7, 6, 5, 9, 8, 7, 6, 5];
export const SEON_BRANCH = [9, 8, 7, 6, 5, 4, 9, 8, 7, 6, 5, 4];
/** 중천수: 갑기진술축미 11, 을경신유 10, 병신해자 9, 정임인묘 8, 무계사오 7 */
export const JUNG_STEM = [11, 10, 9, 8, 7, 11, 10, 9, 8, 7];
export const JUNG_BRANCH = [9, 11, 8, 8, 11, 7, 7, 11, 10, 10, 11, 9];

export const taeseSu = (g: number) => JUNG_STEM[stemOf(g)] + JUNG_BRANCH[branchOf(g)];
export const wolgeonSu = (g: number) => SEON_STEM[stemOf(g)] + SEON_BRANCH[branchOf(g)];
export const iljinSu = (g: number) => SEON_STEM[stemOf(g)] + JUNG_BRANCH[branchOf(g)];

export interface Tojeong { year: number; age: number; upper: number; middle: number; lower: number; code: number; notes: string[] }

/** 60갑자의 위아래 글자를 짚어 보여 주는 표 */
const ganjiTable = (g: number): TraceTable => ({
  caption: '천간과 지지', columns: 6,
  cells: [...STEMS.map((s, i) => ({ label: s, value: STEMS_H[i], hit: i === stemOf(g) })), { label: '' }, { label: '' }, ...BRANCHES.map((b, i) => ({ label: b, value: BRANCHES_H[i], hit: i === branchOf(g) }))],
});
const NAMES = { upper: ['하늘', '못', '불', '우레', '바람', '물', '산', '땅'], middle: ['시작', '자람', '시험', '전환', '거둠', '마무리'], lower: ['나섬', '지킴', '나눔'] };

export function computeTojeong(b: Birth, year: number): Traced<Tojeong> {
  const trace: TraceStep[] = [];
  const notes: string[] = [];
  const { solar, lunar } = resolveDates(b);
  const age = year - lunar.year + 1;
  if (age < 1) throw new RangeError('태어난 해보다 앞선 해는 볼 수 없습니다.');

  trace.push({ id: 'input', lines: [b.calendar === 'solar' ? `양력 ${fmt(solar)}` : fmtLunar(lunar), `보려는 해: ${year}년`], out: `${year}년 운세` });
  trace.push({ id: 'lunar', yes: b.calendar === 'solar', lines: b.calendar === 'solar' ? [`양력 ${fmt(solar)}`, `→ ${fmtLunar(lunar)}`] : ['이미 음력 날짜입니다'], out: fmtLunar(lunar) });
  trace.push({ id: 'leap', yes: lunar.leap, lines: lunar.leap ? [`윤${lunar.month}월생이므로`, `같은 숫자의 평달 ${lunar.month}월로 봅니다`] : ['윤달이 아니므로 그대로 씁니다'], out: `${lunar.month}월 ${lunar.day}일` });
  if (lunar.leap) notes.push(`윤${lunar.month}월생이라 평달 ${lunar.month}월로 바꿔 계산했습니다.`);

  // 상괘
  const yg = yearGz(year), ts = taeseSu(yg);
  trace.push({ id: 'age', lines: [`${lunar.year}년생은 ${year}년에 ${age}세`], out: `세는나이 ${age}` });
  trace.push({ id: 'taese', lines: [`${year}년은 ${gzFull(yg)}년`], out: `${gzFull(yg)}년`, table: ganjiTable(yg) });
  const upper = divide('upper', '상괘', age, ts, [`세는나이 ${age}세와 ${gzName(yg)}년의 기운`], trace);

  // 중괘
  const days = lunarMonthDays(year, lunar.month);
  const mg = monthGz(stemOf(yg), lunar.month), ws = wolgeonSu(mg);
  trace.push({ id: 'days', yes: days === 30, lines: [`${year}년 음력 ${lunar.month}월은 ${days}일까지`, days === 30 ? '큰달입니다' : '작은달입니다'], out: days === 30 ? '큰달' : '작은달' });
  trace.push({ id: 'wolgeon', lines: [`${gzName(yg)}년 음력 ${lunar.month}월은 ${gzFull(mg)}월`], out: `${gzFull(mg)}월`, table: ganjiTable(mg) });
  const middle = divide('middle', '중괘', days, ws, [`${days === 30 ? '큰달' : '작은달'}과 ${gzName(mg)}월의 기운`], trace);

  // 하괘
  const over = lunar.day > days;
  const day = over ? days : lunar.day;
  trace.push({ id: 'clamp', yes: over, lines: over ? [`${lunar.day}일생인데 그해 ${lunar.month}월은 ${days}일까지라`, `${days}일로 당겨 봅니다`] : [`그해 ${lunar.month}월에도 ${day}일이 있습니다`], out: `생일 ${day}일` });
  if (over) notes.push(`${year}년 음력 ${lunar.month}월에는 ${lunar.day}일이 없어 ${days}일로 당겨 계산했습니다.`);
  const s = lunarToSolar(year, lunar.month, day, false);
  const dg = dayGz(s.year, s.month, s.day), is = iljinSu(dg);
  trace.push({ id: 'iljin', lines: [`${year}년 음력 ${lunar.month}월 ${day}일은 양력 ${fmt(s)}`, `그날의 일진은 ${gzFull(dg)}`], out: `${gzFull(dg)}일`, table: ganjiTable(dg) });
  const lower = divide('lower', '하괘', day, is, [`${day}일 생일과 ${gzName(dg)}일의 기운`], trace);

  const code = upper * 100 + middle * 10 + lower;
  trace.push({ id: 'result', lines: [`상괘 ${upper}, 중괘 ${middle}, 하괘 ${lower}`, `144괘 가운데 ${code}괘를 폅니다`], out: `${code}괘` });
  return { result: { year, age, upper, middle, lower, code, notes }, trace };
}

/** 두 수를 더해 나눈 나머지로 괘를 정한다. 나머지가 0이면 나눈 수를 쓴다. 화면에는 산식 없이 고른 자리만 보인다. */
function divide(id: keyof typeof NAMES, name: string, a: number, b: number, lines: string[], trace: TraceStep[]): number {
  const names = NAMES[id], v = (a + b) % names.length || names.length;
  trace.push({ id, lines, out: `${name} ${v}`, table: { caption: `${name} ${names.length}가지`, columns: names.length === 3 ? 3 : names.length / 2, cells: names.map((x, i) => ({ label: String(i + 1), value: x, hit: i === v - 1 })) } });
  return v;
}

export const ALL_CODES = Array.from({ length: 144 }, (_, i) => (Math.floor(i / 18) + 1) * 100 + (Math.floor((i % 18) / 3) + 1) * 10 + (i % 3) + 1);
