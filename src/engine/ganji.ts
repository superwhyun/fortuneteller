/** 천간, 지지, 오행, 60갑자 공통 계산. 60갑자는 0(갑자)부터 59(계해)까지의 수로 다룬다. */
export const STEMS = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'] as const;
export const STEMS_H = '甲乙丙丁戊己庚辛壬癸';
export const BRANCHES = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'] as const;
export const BRANCHES_H = '子丑寅卯辰巳午未申酉戌亥';
export const ANIMALS = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'] as const;

export const ELEMENTS = ['목', '화', '토', '금', '수'] as const;
export type Element = (typeof ELEMENTS)[number];
export const ELEMENT_NAME: Record<Element, string> = { 목: '나무(木)', 화: '불(火)', 토: '흙(土)', 금: '쇠(金)', 수: '물(水)' };

const BRANCH_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
/** 지지의 대표 천간(본기) */
const BRANCH_MAIN = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8];

export const mod = (n: number, m: number) => ((n % m) + m) % m;
export const stemOf = (g: number) => g % 10;
export const branchOf = (g: number) => g % 12;
export const gzName = (g: number) => STEMS[g % 10] + BRANCHES[g % 12];
export const gzHanja = (g: number) => STEMS_H[g % 10] + BRANCHES_H[g % 12];
export const gzFull = (g: number) => `${gzName(g)}(${gzHanja(g)})`;
export const stemEl = (s: number): Element => ELEMENTS[Math.floor(s / 2)];
export const branchEl = (b: number): Element => ELEMENTS[BRANCH_EL[b]];
export const branchMainStem = (b: number) => BRANCH_MAIN[b];

/** 천간과 지지 번호로 60갑자 번호를 구한다 */
export const gzOf = (stem: number, branch: number) => mod(6 * stem - 5 * branch, 60);

/** 연도의 간지: 서기 4년이 갑자년 */
export const yearGz = (y: number) => mod(y - 4, 60);

export const dayNumber = (y: number, m: number, d: number) => Math.round(Date.UTC(y, m - 1, d) / 86400000);
/** 날짜의 간지: 1992-10-24가 계유일(9) */
const ANCHOR = dayNumber(1992, 10, 24);
export const daysFromAnchor = (y: number, m: number, d: number) => dayNumber(y, m, d) - ANCHOR;
export const dayGz = (y: number, m: number, d: number) => mod(9 + daysFromAnchor(y, m, d), 60);

/** 월의 간지(오호둔). n: 1=인월 ... 12=축월 */
export const monthGz = (yearStem: number, n: number) => gzOf(((yearStem % 5) * 2 + n + 1) % 10, (n + 1) % 12);
/** 시의 간지(오자둔). branch: 0=자시 ... 11=해시 */
export const hourGz = (dayStem: number, branch: number) => gzOf(((dayStem % 5) * 2 + branch) % 10, branch);

export const TEN_GODS = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'] as const;
export type TenGod = (typeof TEN_GODS)[number];
/** 일간(me)이 다른 천간을 볼 때의 십신 */
export function tenGod(me: number, other: number): TenGod {
  const rel = mod(Math.floor(other / 2) - Math.floor(me / 2), 5); // 0 같음, 1 내가 생함, 2 내가 극함, 3 나를 극함, 4 나를 생함
  return TEN_GODS[rel * 2 + (me % 2 === other % 2 ? 0 : 1)];
}

export type BranchRel = '육합' | '삼합' | '같음' | '충' | '형' | '원진' | '해' | '보통';
const pairIn = (list: [number, number][], a: number, b: number) => list.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
export function branchRel(a: number, b: number): BranchRel {
  if (a === b) return '같음';
  if (mod(a - b, 12) === 6) return '충';
  if (pairIn([[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]], a, b)) return '육합';
  if (a % 4 === b % 4) return '삼합';
  if (pairIn([[2, 5], [5, 8], [2, 8], [1, 10], [10, 7], [1, 7], [0, 3]], a, b)) return '형';
  if (pairIn([[0, 7], [1, 6], [2, 9], [3, 8], [4, 11], [5, 10]], a, b)) return '원진';
  if (pairIn([[0, 7], [1, 6], [2, 5], [3, 4], [8, 11], [9, 10]], a, b)) return '해';
  return '보통';
}
export const BRANCH_REL_DESC: Record<BranchRel, string> = {
  육합: '둘이 짝을 이루는 가장 가까운 사이', 삼합: '같은 방향으로 힘을 모으는 사이', 같음: '서로 닮은 사이',
  충: '정반대에 서서 부딪치는 사이', 형: '서로 다듬으려 드는 사이', 원진: '까닭 없이 서운해지기 쉬운 사이',
  해: '작은 방해가 끼는 사이', 보통: '특별한 끌림도 다툼도 없는 사이',
};
/** 천간합: 갑기, 을경, 병신, 정임, 무계 */
export const stemHap = (a: number, b: number) => mod(a - b, 10) === 5;
/** 천간충: 갑경, 을신, 병임, 정계 */
export const stemChung = (a: number, b: number) => Math.abs(a - b) === 6;
export const pad = (n: number) => String(n).padStart(2, '0');

/** 받침에 맞는 조사. josa('말', '과/와') -> '말과' */
export function josa(word: string, pair: string): string {
  const [a, b] = pair.split('/');
  const last = word.replace(/\([^)]*\)$/, '').slice(-1);
  const c = (/\d/.test(last) ? '영일이삼사오육칠팔구'[Number(last)] : last).charCodeAt(0) - 0xac00;
  const jong = c >= 0 && c < 11172 ? c % 28 : 0;
  const closed = a === '으로' ? jong !== 0 && jong !== 8 : jong !== 0;
  return word + (closed ? a : b);
}
