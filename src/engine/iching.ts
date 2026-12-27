import { cryptoRng, type Rng } from './random';
import type { Traced, TraceStep } from './trace';

/** 팔괘. 비트는 아래 효부터(1=양) */
export const TRIGRAMS = [
  { bits: 0b111, name: '건', hanja: '乾', image: '하늘' }, { bits: 0b011, name: '태', hanja: '兌', image: '못' },
  { bits: 0b101, name: '리', hanja: '離', image: '불' }, { bits: 0b001, name: '진', hanja: '震', image: '우레' },
  { bits: 0b110, name: '손', hanja: '巽', image: '바람' }, { bits: 0b010, name: '감', hanja: '坎', image: '물' },
  { bits: 0b100, name: '간', hanja: '艮', image: '산' }, { bits: 0b000, name: '곤', hanja: '坤', image: '땅' },
] as const;
export const trigram = (bits: number) => TRIGRAMS.find((t) => t.bits === bits)!;

/** 위 표의 순서(건태리진손감간곤)로 [아래 괘][위 괘] → 괘 번호 */
const KING_WEN = [
  [1, 43, 14, 34, 9, 5, 26, 11], [10, 58, 38, 54, 61, 60, 41, 19], [13, 49, 30, 55, 37, 63, 22, 36], [25, 17, 21, 51, 42, 3, 27, 24],
  [44, 28, 50, 32, 57, 48, 18, 46], [6, 47, 64, 40, 59, 29, 4, 7], [33, 31, 56, 62, 53, 39, 52, 15], [12, 45, 35, 16, 20, 8, 23, 2],
];
export function hexagramNo(lines: boolean[]): number {
  const bits = (l: boolean[]) => l.reduce((s, v, i) => s | (v ? 1 << i : 0), 0);
  const at = (b: number) => TRIGRAMS.findIndex((t) => t.bits === b);
  return KING_WEN[at(bits(lines.slice(0, 3)))][at(bits(lines.slice(3)))];
}

export interface Cast { sums: number[]; lines: boolean[]; moving: number[]; no: number; changedLines: boolean[]; changedNo: number | null }
export const LINE_NAME: Record<number, string> = { 6: '변하는 음', 7: '양', 8: '음', 9: '변하는 양' };

/** 동전 세 개. 글자 면은 음(2), 뒷면은 양(3)이다. 한어대사전: "擲三錢而成二面一背，象徵少陽之爻" */
export type Toss = number[];
export const tossCoins = (rng: Rng = cryptoRng): Toss => [0, 1, 2].map(() => (rng(2) === 1 ? 3 : 2));
export const lineOf = (t: Toss) => t[0] + t[1] + t[2];

export function castIching(nameOf: (no: number) => string, tosses: Toss[] = Array.from({ length: 6 }, () => tossCoins())): Traced<Cast> {
  const trace: TraceStep[] = [];
  const sums: number[] = [];
  for (const [i, coins] of tosses.entries()) {
    const sum = lineOf(coins);
    sums.push(sum);
    trace.push({ id: `line${i + 1}`, lines: [`동전: ${coins.map((c) => (c === 3 ? '뒷면' : '글자 면')).join(', ')}`, `아래에서 ${i + 1}번째 줄 → ${LINE_NAME[sum]}`], out: LINE_NAME[sum] });
  }
  const lines = sums.map((s) => s % 2 === 1);
  const moving = sums.flatMap((s, i) => (s === 6 || s === 9 ? [i + 1] : []));
  const no = hexagramNo(lines);
  const changedLines = lines.map((v, i) => (moving.includes(i + 1) ? !v : v));
  const changedNo = moving.length ? hexagramNo(changedLines) : null;
  const tri = (l: boolean[]) => trigram(l.reduce((s, v, i) => s | (v ? 1 << i : 0), 0));
  const lo = tri(lines.slice(0, 3)), up = tri(lines.slice(3));
  trace.push({ id: 'hexagram', lines: [`아래 세 줄: ${lo.name}(${lo.hanja}), ${lo.image}`, `위 세 줄: ${up.name}(${up.hanja}), ${up.image}`, `64괘 중 ${no}번`], out: nameOf(no) });
  trace.push({ id: 'moving', yes: moving.length > 0, lines: moving.length ? [`${moving.join(', ')}번째 줄이 변하는 줄`, '음은 양으로, 양은 음으로 바꿉니다'] : ['변하는 줄이 없습니다'], out: moving.length ? `변효 ${moving.length}개` : '변효 없음' });
  trace.push({ id: 'result', lines: changedNo ? [`본괘: ${nameOf(no)}`, `지괘: ${nameOf(changedNo)}`] : [`본괘: ${nameOf(no)}`], out: changedNo ? `${nameOf(no)} → ${nameOf(changedNo)}` : nameOf(no) });
  return { result: { sums, lines, moving, no, changedLines, changedNo }, trace };
}
