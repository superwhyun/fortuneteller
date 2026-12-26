/** 주역 64괘. 이름은 여기에, 경문과 풀이는 iching-book.ts에 둔다 */
import { BOOK } from './iching-book';

/** hanja는 경문, text는 그 뜻, go는 물음에 대한 답(1 멈추기, 2 기다리기, 3 조건부, 4 해도 좋음) */
export interface LineText { hanja: string; text: string; go: number }
/** judgment는 괘사, imageHanja는 대상전. 건괘와 곤괘는 lines가 일곱 개(용구, 용육) */
export interface HexText { mean: string; judgment: string; text: string; imageHanja: string; image: string; go: number; answer: string; todo: string; lines: LineText[] }
export interface Hexagram extends HexText { no: number; name: string; hanja: string }
const NAMES = `
건|乾
곤|坤
준|屯
몽|蒙
수|需
송|訟
사|師
비|比
소축|小畜
리|履
태|泰
비|否
동인|同人
대유|大有
겸|謙
예|豫
수|隨
고|蠱
임|臨
관|觀
서합|噬嗑
비|賁
박|剝
복|復
무망|无妄
대축|大畜
이|頤
대과|大過
감|坎
리|離
함|咸
항|恒
돈|遯
대장|大壯
진|晉
명이|明夷
가인|家人
규|睽
건|蹇
해|解
손|損
익|益
쾌|夬
구|姤
췌|萃
승|升
곤|困
정|井
혁|革
정|鼎
진|震
간|艮
점|漸
귀매|歸妹
풍|豐
려|旅
손|巽
태|兌
환|渙
절|節
중부|中孚
소과|小過
기제|旣濟
미제|未濟
`;
export const ICHING: Hexagram[] = NAMES.trim().split('\n').map((l, i) => { const [name, hanja] = l.split('|'); return { no: i + 1, name, hanja, ...BOOK[i] }; });
export const hexName = (no: number) => `${ICHING[no - 1].name}(${ICHING[no - 1].hanja})`;
export const GO_WORD = ['', '지금은 멈추세요', '조금 기다리세요', '조건을 갖추면 됩니다', '해도 좋습니다'];
