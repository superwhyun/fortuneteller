/** 한국 표준시와 서머타임의 변천 (IANA tz database, Asia/Seoul). */
const n = (y: number, m: number, d: number, h = 0) => Date.UTC(y, m - 1, d, h);
const STANDARD: [number, number][] = [[n(1908, 4, 1), 510], [n(1912, 1, 1), 540], [n(1954, 3, 21), 510], [n(1961, 8, 10), 540]];
const DST: [number, number][] = [
  [n(1948, 6, 1), n(1948, 9, 13)], [n(1949, 4, 3), n(1949, 9, 11)], [n(1950, 4, 1), n(1950, 9, 10)], [n(1951, 5, 6), n(1951, 9, 9)],
  [n(1955, 5, 5), n(1955, 9, 9)], [n(1956, 5, 20), n(1956, 9, 30)], [n(1957, 5, 5), n(1957, 9, 22)], [n(1958, 5, 4), n(1958, 9, 21)],
  [n(1959, 5, 3), n(1959, 9, 20)], [n(1960, 5, 1), n(1960, 9, 18)], [n(1987, 5, 10, 2), n(1987, 10, 11, 3)], [n(1988, 5, 8, 2), n(1988, 10, 9, 3)],
];
/** 그때 시계가 세계표준시보다 몇 분 빨랐는지 */
export function koreaOffset(wallMs: number): { standard: number; dst: boolean } {
  let standard = 540;
  for (const [from, off] of STANDARD) if (wallMs >= from) standard = off;
  return { standard, dst: DST.some(([a, b]) => wallMs >= a && wallMs < b) };
}
