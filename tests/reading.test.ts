import { describe, expect, it } from 'vitest';
import { ICHING } from '../src/content/iching';
import { CARD_TOPICS, TAROT_TOPICS } from '../src/content/tarotTopics';
import { KINDS } from '../src/content/together';
import type { Birth } from '../src/engine/birth';
import { computeCompat } from '../src/engine/compat';
import { computeDaily } from '../src/engine/daily';
import { analyze } from '../src/engine/insight';
import { computeSaju } from '../src/engine/saju';
import { fillPicks, shuffleDeck, SPREADS } from '../src/engine/tarot';
import { ALL_CODES } from '../src/engine/tojeong';
import { readCompat } from '../src/reading/compat';
import { readDaily } from '../src/reading/daily';
import { readIching } from '../src/reading/iching';
import { readSaju, sajuReadingFacts } from '../src/reading/saju';
import { sumUp } from '../src/reading/tarot';
import { readTojeong } from '../src/reading/tojeong';
import type { Topic } from '../src/reading/types';

let seed = 7;
const rnd = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
const someone = (): Birth => ({ calendar: 'solar', leap: false, year: 1935 + rnd(88), month: 1 + rnd(12), day: 1 + rnd(28), hour: rnd(6) ? rnd(24) : null, minute: rnd(60), gender: rnd(2) ? 'male' : 'female', solarTime: true, lateZi: 'jasi' });
const people = Array.from({ length: 400 }, someone);
const BAD = /undefined|NaN|null|\{[ab]\}|\[object|\|| {2}|\.\.|입니다입니다/;
/** 풀이 본문(근거 제외)에는 명리 용어를 쓰지 않는다 */
const JARGON = /비견|겁재|식신|상관[^없]|편재|정재|편관|정관|편인|정인|비겁|식상|재성|관성|인성[은이가을]|일간|일지|대운|세운|신강|신약/;
const texts = (t: Topic) => [t.title, t.head, ...t.body, t.care ?? '', t.todo ?? ''];

describe('사주 풀이', () => {
  const all = people.map((b) => ({ b, s: computeSaju(b).result })).map(({ b, s }) => ({ b, s, r: readSaju(s, b.gender, 2026, 2026 + rnd(4)) }));
  it('빠진 문구나 깨진 문장이 없고 용어가 드러나지 않는다', () => {
    for (const { b, r } of all) {
      const list = [r.person, ...r.topics, ...r.year.topics].flatMap(texts).concat(r.summary.map((x) => x.text), r.stages.flatMap((t) => [t.head, ...t.body]), r.lucks.flatMap((l) => [l.head, l.body]), r.year.head, r.year.body, r.year.months.map((m) => m.text));
      for (const t of list) { expect(t).not.toMatch(BAD); if (t !== '태어난 시간을 몰라 말년은 10년 대운의 흐름만으로 보았습니다.') expect(t).not.toMatch(JARGON); }
      for (const w of [r.person, ...r.topics].flatMap((t) => t.why!).concat(r.stages.map((t) => t.why), r.lucks.map((l) => l.why), r.year.why)) { expect(w).toBeTruthy(); expect(w).not.toMatch(BAD); }
      expect(r.topics.map((t) => t.key)).toEqual(['love', 'money', 'work', 'people', 'health']);
      for (const t of r.topics) { expect(t.head && t.care && t.todo).toBeTruthy(); }
      expect(r.stages).toHaveLength(4); expect(r.stages.filter((t) => t.now)).toHaveLength(1); expect(r.lucks).toHaveLength(9); expect(r.lucks.filter((l) => l.now).length).toBeLessThanOrEqual(1);
      expect(r.year.months.map((m) => m.month)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1]);
      for (const l of [r.year.best, r.year.worst]) { const o = l.map((m) => (m === 1 ? 13 : m)); expect(o).toEqual([...o].sort((a, c) => a - c)); }
      expect(r.year.best.filter((m) => r.year.worst.includes(m))).toEqual([]);
      if (b.hour === null) expect(r.stages[3].body[0]).toContain('시간을 몰라');
      expect(sajuReadingFacts(r).join()).not.toMatch(new RegExp(`${b.year}년 ${b.month}월`));
    }
  });
  it('글자 수가 근거와 맞고, 많다고 말할 때는 실제로 많다', () => {
    for (const { b, s } of all) {
      const x = analyze(s, b.gender);
      expect(Object.values(x.count).reduce((a, n) => a + n, 0)).toBe(x.total); expect(x.total).toBe(b.hour === null ? 5 : 7);
      for (const g of ['비겁', '식상', '재성', '관성', '인성'] as const) { if (x.amount[g] === 'many') expect(x.count[g]).toBeGreaterThanOrEqual(2); expect(x.amount[g] === 'none').toBe(x.count[g] === 0); }
    }
  });
  it('좋음과 조심이 한쪽으로 쏠리지 않는다', () => {
    const n = [0, 0, 0, 0, 0, 0]; all.forEach(({ r }) => r.lucks.forEach((l) => n[l.level]++));
    const total = n.reduce((a, c) => a + c, 0), low = (n[1] + n[2]) / total, high = (n[4] + n[5]) / total;
    console.log('대운 정도 1~5:', n.slice(1).map((v) => `${Math.round((v / total) * 100)}%`).join(' '));
    expect(low).toBeGreaterThan(0.15); expect(low).toBeLessThan(0.5); expect(high).toBeGreaterThan(0.15); expect(high).toBeLessThan(0.5);
  });
  it('사람마다 풀이가 다르다', () => {
    const body = all.map(({ r }) => [r.person, ...r.topics].flatMap((t) => [t.head, ...t.body, t.care]).filter(Boolean) as string[]);
    let same = 0, pairs = 0, full = 0;
    for (let i = 0; i < 400; i += 2) { const a = new Set(body[i]), hit = body[i + 1].filter((t) => a.has(t)).length / body[i + 1].length; same += hit; pairs++; if (hit === 1) full++; }
    console.log(`두 사람의 타고난 풀이가 겹치는 문장: 평균 ${Math.round((same / pairs) * 100)}%`);
    expect(same / pairs).toBeLessThan(0.45); expect(full).toBe(0);
    expect(new Set(body.map((t) => t.join())).size).toBeGreaterThan(385);
  });
});

describe('나머지 풀이', () => {
  it('오늘의 운세 60일', () => {
    for (const b of people.slice(0, 40)) { const s = computeSaju(b).result; for (let d = 1; d <= 60; d++) { const r = readDaily(computeDaily(s, { year: 2027, month: 1, day: d }).result); for (const t of [r.head, r.body, r.dos, r.dont, ...r.topics.flatMap(texts)]) { expect(t).not.toMatch(BAD); expect(t).not.toMatch(JARGON); } } }
  });
  it('궁합은 사이마다 다르게 읽는다', () => {
    for (let i = 0; i < 300; i += 2) {
      const a = computeSaju(people[i]).result, b = computeSaju(people[i + 1]).result, c = computeCompat(a, b, ['나', '상대']).result;
      const r = KINDS.map(([k]) => readCompat(a, b, ['나', '상대'], c, k));
      for (const x of r) for (const t of [x.next, ...x.topics.flatMap(texts), ...x.topics.flatMap((t) => t.why!)]) expect(t).not.toMatch(BAD);
      expect(new Set(r.map((x) => x.topics[1].head)).size).toBe(3);
    }
  });
  it('토정비결 분야별 운은 본문의 문장만 모은다', () => {
    for (const code of ALL_CODES) {
      const r = readTojeong({ code });
      for (const t of [r.year, r.half, ...r.topics.flatMap(texts), ...r.months.map((m) => m.text)]) expect(t, `${code}`).not.toMatch(BAD);
      expect(r.topics.length).toBeGreaterThanOrEqual(3); expect(r.best.length).toBeGreaterThan(0); expect(r.best.filter((m) => r.worst.includes(m))).toEqual([]);
      for (const t of r.topics) for (const l of t.body) { const m = l.match(/^(?:(\d+)월|한 해 전체): (.+)$/)!; for (const x of m[2].split(/(?<=[.!?]) /)) expect(m[1] ? r.months[Number(m[1]) - 1].text : r.year).toContain(x); }
    }
  });
  it('타로 78장의 주제별 문구와 결론', () => {
    expect(CARD_TOPICS).toHaveLength(78);
    const every = CARD_TOPICS.flatMap((c) => [...c.love, ...c.work, ...c.money]);
    expect(every).toHaveLength(468); every.forEach((t) => expect(t).toMatch(/[.]$/)); expect(new Set(every).size).toBeGreaterThan(440);
    CARD_TOPICS.forEach((c) => c.tone.forEach((t) => expect([1, 2, 3]).toContain(t)));
    for (const sp of SPREADS) for (const [k] of TAROT_TOPICS) for (let i = 0; i < 20; i++) { const deck = shuffleDeck(), r = sumUp(fillPicks([], sp.places.length).map((p) => deck[p]), sp, k); for (const t of [r.head, r.todo, ...r.body]) expect(t).not.toMatch(BAD); }
  });
  it('주역은 변하는 줄의 수에 따라 읽을 글을 고른다', () => {
    ICHING.forEach((h) => { expect([1, 2, 3, 4]).toContain(h.go); for (const t of [h.text, h.image, h.answer, h.todo, ...h.lines.map((l) => l.text)]) { expect(t).not.toMatch(BAD); expect(t).toMatch(/[.]$/); } });
    const L = (no: number, i: number) => ICHING[no - 1].lines[i].hanja, J = (no: number) => ICHING[no - 1].judgment;
    const at = (no: number, moving: number[], changedNo: number | null) => { const r = readIching({ no, moving, changedNo }); return [r.main.hanja, r.sub?.hanja ?? null]; };
    expect(at(3, [], null)).toEqual([J(3), null]);
    expect(at(1, [2], 13)).toEqual([L(1, 1), null]);
    expect(at(1, [1, 4], 57)).toEqual([L(1, 3), L(1, 0)]);
    expect(at(1, [1, 2, 3], 12)).toEqual([J(1), J(12)]);
    expect(at(1, [1, 2, 3, 4], 20)).toEqual([L(20, 4), L(20, 5)]);
    expect(at(1, [1, 2, 3, 4, 5], 23)).toEqual([L(23, 5), null]);
    expect(at(1, [1, 2, 3, 4, 5, 6], 2)).toEqual([L(1, 6), null]);
    expect(at(63, [1, 2, 3, 4, 5, 6], 64)).toEqual([J(64), null]);
  });
});
