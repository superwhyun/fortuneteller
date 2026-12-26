/**
 * 토정비결 144괘. 통용본(총운과 열두 달이 있는 인쇄본 계열)의 뜻을 쉬운 말로 옮긴 글이다.
 * 한 줄의 형식: 괘|제목의 한문|제목의 뜻|총운|1월|...|12월. 달 앞의 숫자는 그 달 본문의 길흉(1 나쁨 ~ 5 좋음)이다.
 */
import g1 from './tojeong-book/g1';
import g2 from './tojeong-book/g2';
import g3 from './tojeong-book/g3';
import g4 from './tojeong-book/g4';
import g5 from './tojeong-book/g5';
import g6 from './tojeong-book/g6';
import g7 from './tojeong-book/g7';
import g8 from './tojeong-book/g8';

export interface TojeongText { hanja: string; mean: string; year: string; months: { month: number; level: number; text: string }[] }
export const TOJEONG: Record<number, TojeongText> = Object.fromEntries([g1, g2, g3, g4, g5, g6, g7, g8].flatMap((g) => g.trim().split('\n')).map((l) => {
  const [code, hanja, mean, year, ...m] = l.split('|');
  return [Number(code), { hanja, mean, year, months: m.map((t, i) => ({ month: i + 1, level: Number(t[0]), text: t.slice(1) })) }];
}));

/** 본문에서 그 주제를 말하는 문장을 찾는 낱말 */
export const TOPIC_WORDS: [key: string, title: string, words: RegExp][] = [
  ['money', '돈과 재산', /돈|재산|이익|손해|장사|살림|거래|재물|넉넉/],
  ['work', '일과 자리', /승진|자리를|좋은 자리|합격|시험|사업|동업|이름|직업|직장|하던 일|새 일|공을|벼슬/],
  ['love', '사랑과 가족', /결혼|혼인|인연|이성|부부|배우자|짝을|아이|자녀|자식|아들|부모|형제|가족|집안|식구/],
  ['people', '사람과 다툼', /귀인|친구|사람을|사람이|사람에게|뒷말|다툼|다투|소송|법적|싸움|싸우|도둑|속기|속이/],
  ['health', '건강과 안전', /병(?!마개)|건강|몸이|몸을|사고|물과 불|불을 조심|다치/],
  ['move', '이사와 이동', /이사|멀리|먼 길|떠나|여행|타향|옮기|옮겨|[동서남북]쪽/],
];
