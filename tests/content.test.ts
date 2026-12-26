import { describe, expect, it } from 'vitest';
import { ICHING, hexName } from '../src/content/iching';
import { cardName, TAROT } from '../src/content/tarot';
import { TOJEONG } from '../src/content/tojeong';
import { computeCompat } from '../src/engine/compat';
import { computeDaily } from '../src/engine/daily';
import type { Birth } from '../src/engine/birth';
import { gzFull, josa } from '../src/engine/ganji';
import { castIching, hexagramNo } from '../src/engine/iching';
import { computeSaju } from '../src/engine/saju';
import { fillPicks, readPicks, shuffleDeck, SPREADS } from '../src/engine/tarot';
import { ALL_CODES, computeTojeong } from '../src/engine/tojeong';
import type { TraceStep } from '../src/engine/trace';
import { computeAnimal, computeSign } from '../src/engine/zodiac';
import * as F from '../src/flow/defs';

const uniq = (l: string[]) => expect(new Set(l).size).toBe(l.length);
const today = { year: 2026, month: 12, day: 24 };
const birth = (o: Partial<Birth> = {}): Birth => ({ calendar: 'solar', leap: false, year: 1990, month: 5, day: 15, hour: 14, minute: 30, gender: 'male', solarTime: true, lateZi: 'jasi', ...o });

describe('풀이 문구', () => {
  it('토정비결 144괘', () => {
    expect(Object.keys(TOJEONG).map(Number)).toEqual(ALL_CODES);
    for (const k of ['hanja', 'year'] as const) uniq(ALL_CODES.map((c) => TOJEONG[c][k]));
    for (const c of ALL_CODES) {
      const t = TOJEONG[c]; expect(t.hanja, `${c}`).toMatch(/^[\u3400-\u9fff\uf900-\ufaff]{4} [\u3400-\u9fff\uf900-\ufaff]{4}$/); expect(t.mean.length).toBeGreaterThan(5);
      expect(t.months, `${c}`).toHaveLength(12); uniq(t.months.map((m) => m.text));
      for (const m of t.months) { expect([1, 2, 3, 4, 5], `${c} ${m.month}`).toContain(m.level); expect(m.text.length, `${c} ${m.month}`).toBeGreaterThan(20); }
    }
  });
  it('토정비결이 원문의 뜻과 맞는다(원문에서 확인한 괘)', () => {
    expect(TOJEONG[131].hanja).toBe('老人對酌 醉睡昏昏');
    expect(TOJEONG[131].months[2].text).toContain('뜻밖에 성공'); // 意外成功 名振遠近
    expect(TOJEONG[131].months[3].text).toContain('서리'); // 春草逢霜 成長不完
    expect(TOJEONG[131].months[11].text).toContain('귀인'); // 貴人在傍 財利大吉
    expect(TOJEONG[131].months[11].level).toBe(5);
  });
  it('타로 78장과 주역 64괘', () => {
    expect(TAROT).toHaveLength(78); expect(TAROT.map((c) => c.id)).toEqual(TAROT.map((_, i) => i));
    uniq(TAROT.map((c) => c.name)); uniq(TAROT.map((c) => c.up)); uniq(TAROT.map((c) => c.down));
    expect(ICHING).toHaveLength(64); uniq(ICHING.map((h) => h.text)); uniq(ICHING.map((h) => h.hanja));
    ICHING.forEach((h) => expect(h.lines, h.name).toHaveLength(h.no <= 2 ? 7 : 6));
    // 효 이름의 음양(六, 九)이 괘의 모양과 같아야 경문이 제 괘에 놓인 것이다
    for (let v = 0; v < 64; v++) { const lines = [0, 1, 2, 3, 4, 5].map((i) => (v >> i) % 2 === 1); ICHING[hexagramNo(lines) - 1].lines.slice(0, 6).forEach((l, i) => expect(l.hanja.slice(0, 2)).toContain(lines[i] ? '九' : '六')); }
  });
});

describe('순서도와 계산 기록이 맞는다', () => {
  const same = (flow: F.FlowNode[], trace: TraceStep[]) => {
    expect(trace.map((t) => t.id)).toEqual(flow.map((f) => f.id));
    trace.forEach((t, i) => {
      if (flow[i].kind === 'decision') expect(typeof t.yes, t.id).toBe('boolean');
      if (t.table) expect(t.table.cells.some((c) => c.hit), t.id).toBe(true);
      expect(t.lines.length).toBeGreaterThan(0); expect(t.out).toBeTruthy();
      expect([...t.lines, t.out].join()).not.toMatch(/undefined|NaN|null/);
      // 순서도에는 산식을 보이지 않는다
      expect([...t.lines, t.out, flow[i].title, flow[i].desc].join()).not.toMatch(/[+×÷−=%]|나머지|나누기/);
    });
  };
  const list = [birth(), birth({ hour: null }), birth({ year: 1988, month: 7, gender: 'female', hour: 23, minute: 50 }), birth({ calendar: 'lunar', leap: true, year: 1987, month: 6, day: 3 }), birth({ year: 1957, month: 1, day: 1, solarTime: false, lateZi: 'midnight', hour: 23 }), birth({ year: 1990, month: 1, day: 30 }), birth({ calendar: 'lunar', year: 1989, month: 1, day: 30 })];
  it('모든 운세', () => {
    for (const b of list) {
      const s = computeSaju(b); same(F.SAJU_FLOW, s.trace);
      same(F.DAILY_FLOW, computeDaily(s.result, today).trace);
      for (const y of [2025, 2026, 2027]) same(F.TOJEONG_FLOW, computeTojeong(b, y).trace);
      same(F.ANIMAL_FLOW, computeAnimal(b, today).trace); same(F.SIGN_FLOW, computeSign(b, today).trace);
      for (const c of list) same(F.COMPAT_FLOW, computeCompat(s.result, computeSaju(c).result, ['나', '상대']).trace);
    }
    for (let i = 0; i < 50; i++) { same(F.ICHING_FLOW, castIching(hexName).trace); for (const sp of SPREADS) same(F.tarotFlow(sp.places), readPicks(shuffleDeck(), fillPicks([], sp.places.length), cardName, sp).trace); }
  });
  it('기록의 마지막 값이 결과와 같다', () => {
    for (const b of list) {
      const t = computeTojeong(b, 2027), at = (id: string) => t.trace.find((x) => x.id === id)!.out;
      expect(at('result')).toBe(`${t.result.code}괘`);
      expect([at('upper'), at('middle'), at('lower')]).toEqual([`상괘 ${t.result.upper}`, `중괘 ${t.result.middle}`, `하괘 ${t.result.lower}`]);
      const s = computeSaju(b), o = (id: string) => s.trace.find((x) => x.id === id)!.out;
      expect([o('year'), o('month'), o('day')]).toEqual([`연주 ${gzFull(s.result.pillars.year)}`, `월주 ${gzFull(s.result.pillars.month)}`, `일주 ${gzFull(s.result.pillars.day)}`]);
      const c = computeCompat(s.result, computeSaju(list[0]).result, ['나', '상대']);
      expect([0, 1, 2, 3]).toContain(c.result.grade); expect(c.trace.at(-1)!.out).toMatch(/^좋음 \d, 조심 \d$/);
    }
  });
});

describe('타로 놓는 방법', () => {
  it('장수와 자리가 맞는다', () => {
    expect(SPREADS.map((x) => x.places.length)).toEqual([1, 3, 3, 5, 5, 7, 10]);
    for (const x of SPREADS) { uniq(x.places.map((p) => p.name)); expect(Math.max(...x.places.map((p) => p.at[0]))).toBeLessThanOrEqual(x.cols); expect(new Set(x.places.map((p) => p.at.join())).size).toBe(x.id === 'celtic' ? 9 : x.places.length); }
  });
});

describe('조사와 문장', () => {
  it('받침과 숫자에 맞춘다', () => {
    expect(['나무(木)', '물(水)', '명예', '진'].map((w) => josa(w, '이/가'))).toEqual(['나무(木)가', '물(水)이', '명예가', '진이']);
    expect(['8', '6', '3'].map((w) => josa(w, '으로/로'))).toEqual(['8로', '6으로', '3으로']);
    expect(['1', '2', '3', '4', '5', '6', '7'].map((w) => josa(w, '을/를'))).toEqual(['1을', '2를', '3을', '4를', '5를', '6을', '7을']);
  });
  it('궁합에서 채워 주는 사람이 바르다', () => {
    const a = computeSaju(birth()).result, b = computeSaju(birth({ year: 1988, month: 11, day: 3, hour: 7, minute: 10 })).result;
    expect(b.counts).toMatchObject({ 화: 0, 금: 0 });
    expect(computeCompat(a, b, ['나', '상대']).result.items[3].why).toBe('상대에게 없는 화, 금 기운을 나에게서 얻습니다');
  });
});
