/** 타로 78장의 이름. 뜻은 tarot-book.ts에 둔다 */
import { CARDS } from './tarot-book';

const MAJOR = '바보,마법사,여사제,여황제,황제,교황,연인,전차,힘,은둔자,운명의 수레바퀴,정의,매달린 사람,죽음,절제,악마,탑,별,달,태양,심판,세계'.split(',');
const SUITS = [{ key: 'wand', name: '지팡이' }, { key: 'cup', name: '잔' }, { key: 'sword', name: '검' }, { key: 'coin', name: '동전' }] as const;
const RANKS = ['에이스', '2', '3', '4', '5', '6', '7', '8', '9', '10', '시종', '기사', '여왕', '왕'];
export interface TarotCard { id: number; name: string; keyword: string; up: string; down: string; suit: 'major' | 'wand' | 'cup' | 'sword' | 'coin'; rank: string }
const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];
const NAMES: Pick<TarotCard, 'name' | 'suit' | 'rank'>[] = [
  ...MAJOR.map((name, i) => ({ name, suit: 'major' as const, rank: ROMAN[i] })),
  ...SUITS.flatMap((s) => RANKS.map((rank) => ({ name: `${s.name} ${rank}`, suit: s.key, rank }))),
];
export const TAROT: TarotCard[] = NAMES.map((n, id) => ({ id, ...n, keyword: CARDS[id].key, up: CARDS[id].up, down: CARDS[id].down }));
export const cardName = (id: number) => TAROT[id].name;
