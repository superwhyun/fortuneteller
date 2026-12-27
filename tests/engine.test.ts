import { calculateFourPillars, getSolarTerm, lunarToSolar } from 'manseryeok';
import KoreanLunarCalendar from 'korean-lunar-calendar';
import { Solar } from 'lunar-javascript';
import { describe, expect, it } from 'vitest';
import table from './fixtures/tojeong-table.json';
import { resolveDates, validateBirth, type Birth } from '../src/engine/birth';
import { BRANCHES_H, dayGz, gzHanja, gzName, gzOf, hourGz, monthGz, STEMS_H, tenGod } from '../src/engine/ganji';
import { computeSaju } from '../src/engine/saju';
import { ALL_CODES, computeTojeong, iljinSu, taeseSu, wolgeonSu } from '../src/engine/tojeong';
import { castIching, hexagramNo, lineOf } from '../src/engine/iching';
import { moonLongitude } from '../src/engine/moon';
import { computeAnimal, computeSign, SIGNS } from '../src/engine/zodiac';
import { fillPicks, readPicks, shuffleDeck, SPREADS } from '../src/engine/tarot';

const birth = (o: Partial<Birth>): Birth => ({ calendar: 'solar', leap: false, year: 1990, month: 5, day: 15, hour: 14, minute: 30, gender: 'male', solarTime: true, lateZi: 'jasi', ...o });
/** 같은 결과가 재현되는 난수 */
const rand = (seed: number) => { let s = seed; return (n: number) => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return Math.floor((s / 2 ** 32) * n); }; };
const samples = (count: number, seed: number) => { const r = rand(seed); return Array.from({ length: count }, () => ({ year: 1900 + r(151), month: 1 + r(12), day: 1 + r(28), hour: r(24), minute: r(60) })); };

describe('60갑자', () => {
  it('번호와 글자가 서로 맞는다', () => {
    for (let g = 0; g < 60; g++) expect(gzOf(g % 10, g % 12)).toBe(g);
    expect(gzName(0)).toBe('갑자'); expect(gzHanja(59)).toBe('癸亥');
    expect(gzName(dayGz(2000, 1, 1))).toBe('무오');
    expect(gzName(monthGz(0, 1))).toBe('병인'); expect(gzName(hourGz(0, 0))).toBe('갑자');
  });
  it('십신', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((s) => tenGod(0, s))).toEqual(['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인']);
  });
});

describe('사주', () => {
  it('manseryeok과 네 기둥, 십신, 대운이 같다', () => {
    const r = rand(77);
    for (const s of samples(1500, 1)) {
      const solarTime = r(2) === 0, lateZi = r(2) === 0 ? 'jasi' as const : 'midnight' as const, gender = r(2) === 0 ? 'male' as const : 'female' as const;
      const mine = computeSaju(birth({ ...s, solarTime, lateZi, gender })).result;
      const lib = calculateFourPillars({ ...s, gender, dayBoundary: lateZi, ...(solarTime ? { trueSolarTime: { longitude: 127.5, applyEquationOfTime: false } } : {}) });
      const o = lib.toObject();
      const tag = JSON.stringify({ ...s, solarTime, lateZi, gender });
      expect([mine.pillars.year, mine.pillars.month, mine.pillars.day, mine.pillars.hour!].map(gzName), tag).toEqual([o.year, o.month, o.day, o.hour]);
      expect(mine.gods, tag).toEqual(lib.tenGods);
      expect(mine.luck.map((l) => [l.age, gzName(l.gz)]), tag).toEqual(lib.luckPillars!.pillars.slice(0, 9).map((p) => [p.age, p.korean]));
    }
  });
  it('lunar-javascript와 연주, 월주, 일주가 같다', () => {
    for (const s of samples(1500, 2)) {
      const mine = computeSaju(birth({ ...s, hour: 12, solarTime: false })).result.pillars;
      // 저쪽은 중국 표준시(UTC+8)라 한 시간을 빼서 같은 순간을 넣는다
      const e = Solar.fromYmdHms(s.year, s.month, s.day, 11, s.minute, 0).getLunar().getEightChar();
      expect([mine.year, mine.month, mine.day].map(gzHanja), JSON.stringify(s)).toEqual([e.getYear(), e.getMonth(), e.getDay()]);
    }
  });
  it('입춘과 절기 순간을 경계로 바뀐다', () => {
    for (const y of [1984, 2000, 2024, 2026]) for (const i of [2, 4, 12, 22]) {
      const k = new Date(getSolarTerm(y, i).date.getTime() + 9 * 3600000);
      const at = (min: number) => { const d = new Date(k.getTime() + min * 60000); return computeSaju(birth({ year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes() })).result.pillars; };
      const a = at(-2), b = at(2);
      expect((a.month + 1) % 60).toBe(b.month);
      expect((b.year - a.year + 60) % 60).toBe(i === 2 ? 1 : 0);
    }
  });
  it('서머타임과 표준시 보정', () => {
    const t = (o: Partial<Birth>) => computeSaju(birth(o)).trace.find((s) => s.id === 'time')!.out;
    expect(t({ year: 1988, month: 7, day: 1, hour: 12, minute: 0 })).toBe('10:30');
    expect(t({ year: 1990, month: 7, day: 1, hour: 12, minute: 0 })).toBe('11:30');
    expect(t({ year: 1957, month: 1, day: 1, hour: 12, minute: 0 })).toBe('12:00');
  });
  it('시간을 모르면 시주를 뺀다', () => {
    const { result } = computeSaju(birth({ hour: null }));
    expect(result.pillars.hour).toBeNull();
    expect(Object.values(result.counts).reduce((a, b) => a + b)).toBe(6);
    expect(computeSaju(birth({ year: 2024, month: 2, day: 4, hour: null })).result.notes.join()).toContain('입춘');
  });
});

describe('음력 변환', () => {
  it('korean-lunar-calendar와 같다', () => {
    const c = new KoreanLunarCalendar();
    for (const s of samples(2000, 3)) {
      if (s.year > 2049) continue; // 천문연구원 확정 자료는 2049년까지
      c.setSolarDate(s.year, s.month, s.day);
      const k = c.getLunarCalendar();
      expect(resolveDates(birth(s)).lunar, JSON.stringify(s)).toEqual({ year: k.year, month: k.month, day: k.day, leap: !!k.intercalation });
    }
  });
  it('없는 날짜를 걸러낸다', () => {
    const today = { year: 2026, month: 12, day: 24 };
    expect(validateBirth(birth({ month: 2, day: 30 }), today)).toContain('30일이 없습니다');
    expect(validateBirth(birth({ calendar: 'lunar', leap: true, year: 1990, month: 1 }), today)).toContain('윤1월');
    expect(validateBirth(birth({ year: 2026, month: 12, day: 25 }), today)).toContain('아직 오지 않은');
    expect(validateBirth(birth({}), today)).toBeNull();
  });
});

describe('토정비결', () => {
  it('공개 조견표의 60갑자와 숫자가 모두 같다', () => {
    // 조견표 자체의 오타: 을축 태세수(20 → 21), 신유와 임술의 이름이 신묘와 임진으로 적힘
    const seen = new Set<string>();
    for (const [name, t, w, i] of table as [string, number, number, number][]) {
      const real = seen.has(name) ? ({ 辛卯: '辛酉', 壬辰: '壬戌' } as Record<string, string>)[name] : name;
      seen.add(name);
      const g = gzOf(STEMS_H.indexOf(real[0]), BRANCHES_H.indexOf(real[1]));
      expect([taeseSu(g), wolgeonSu(g), iljinSu(g)], real).toEqual([real === '乙丑' ? 21 : t, w, i]);
    }
  });
  it('공개된 계산 예시와 같다', () => {
    const first = birth({ calendar: 'lunar', year: 1990, month: 1, day: 1 });
    expect(computeTojeong(first, 2026).result.code).toBe(533);
    expect(computeTojeong(first, 2027).result.code).toBe(162);
    expect(computeTojeong(birth({ calendar: 'lunar', year: 1976, month: 8, day: 26 }), 2005).result.code).toBe(212);
  });
  it('윤달과 30일생을 처리하고 항상 144괘 안에 있다', () => {
    expect(new Set(ALL_CODES).size).toBe(144); expect(ALL_CODES[0]).toBe(111); expect(ALL_CODES[143]).toBe(863);
    expect(computeTojeong(birth({ calendar: 'lunar', leap: true, year: 1987, month: 6, day: 3 }), 2026).result.notes[0]).toContain('윤6월');
    const thirty = birth({ calendar: 'lunar', year: 1989, month: 1, day: 30 });
    expect(() => lunarToSolar(2027, 1, 30, false)).toThrow();
    expect(computeTojeong(thirty, 2027).result.notes[0]).toContain('29일');
    const hit = new Set<number>();
    for (const s of samples(3000, 4)) { const c = computeTojeong(birth(s), 2051 + (s.day % 20)).result.code; expect(ALL_CODES).toContain(c); hit.add(c); }
    expect(hit.size).toBe(144);
  });
});

describe('띠와 별자리', () => {
  const today = { year: 2026, month: 12, day: 24 };
  it('설 전에 태어나면 앞 해의 띠', () => {
    expect(computeAnimal(birth({ year: 1990, month: 1, day: 26 }), today).result.animal).toBe(5); // 뱀
    expect(computeAnimal(birth({ year: 1990, month: 1, day: 27 }), today).result.animal).toBe(6); // 말
    expect(computeAnimal(birth({ year: 1990, month: 1, day: 30 }), today).result.notes).toHaveLength(1);
  });
  it('달의 위치', () => {
    // Meeus, Astronomical Algorithms 예제 47.a: 1992-04-12 0시(역학시)의 겉보기 황경 133.167도
    expect(moonLongitude(Date.UTC(1992, 3, 12) - 59000)).toBeCloseTo(133.167, 0);
    // 음력 초하루에는 해와 달이 같은 쪽에, 보름에는 반대쪽에 있다(보름달은 15일에서 하루 반쯤 어긋날 수 있다)
    for (let m = 1; m <= 12; m++) for (const [d, want] of [[1, 0], [15, 180]]) {
      const { solar: x } = resolveDates(birth({ calendar: 'lunar', year: 2026, month: m, day: d })), t = Date.UTC(x.year, x.month - 1, x.day, 3), n = (t - Date.UTC(2026, 2, 20, 14, 46)) / 86400000;
      const sun = n * 0.9856 + 1.915 * (Math.sin(((n + 76) * 0.9856 * Math.PI) / 180) - Math.sin((76 * 0.9856 * Math.PI) / 180)), gap = (((moonLongitude(t) - sun - want + 180) % 360) + 360) % 360 - 180;
      expect(Math.abs(gap), `${m}월 ${d}일`).toBeLessThan(d === 1 ? 10 : 26);
    }
  });
  it('별자리', () => {
    const s = (m: number, d: number) => SIGNS[computeSign(birth({ month: m, day: d }), today).result.sign];
    expect([s(1, 5), s(1, 25), s(2, 25), s(3, 25), s(4, 25), s(5, 25), s(6, 25), s(7, 27), s(8, 27), s(9, 27), s(10, 27), s(11, 25), s(12, 25)])
      .toEqual(['염소자리', '물병자리', '물고기자리', '양자리', '황소자리', '쌍둥이자리', '게자리', '사자자리', '처녀자리', '천칭자리', '전갈자리', '사수자리', '염소자리']);
  });
});

describe('뽑기', () => {
  it('64괘가 겹치지 않는다', () => {
    const all = Array.from({ length: 64 }, (_, i) => hexagramNo([0, 1, 2, 3, 4, 5].map((k) => !!(i & (1 << k)))));
    expect(new Set(all).size).toBe(64);
    expect(hexagramNo([true, true, true, true, true, true])).toBe(1);
    expect(hexagramNo([true, true, true, false, false, false])).toBe(11); // 지천태
    expect(hexagramNo([false, true, false, true, false, true])).toBe(64); // 화수미제
  });
  it('동전 확률이 전통 비율(1:3:3:1)에 가깝다', () => {
    const n: Record<number, number> = { 6: 0, 7: 0, 8: 0, 9: 0 };
    for (let i = 0; i < 4000; i++) castIching(String).result.sums.forEach((s) => n[s]++);
    const p = (k: number) => n[k] / 24000;
    expect(p(6)).toBeCloseTo(0.125, 1); expect(p(7)).toBeCloseTo(0.375, 1); expect(p(8)).toBeCloseTo(0.375, 1); expect(p(9)).toBeCloseTo(0.125, 1);
  });
  it('던진 동전 그대로 아래에서부터 괘가 쌓인다', () => {
    // 글자 면 둘에 뒷면 하나면 소양, 뒷면 둘에 글자 면 하나면 소음
    expect([lineOf([2, 2, 3]), lineOf([3, 3, 2]), lineOf([2, 2, 2]), lineOf([3, 3, 3])]).toEqual([7, 8, 6, 9]);
    const c = castIching(String, [[2, 2, 3], [3, 2, 2], [3, 3, 3], [2, 2, 2], [3, 3, 2], [2, 3, 3]]);
    expect(c.result).toMatchObject({ sums: [7, 7, 9, 6, 8, 8], no: 11, moving: [3, 4], changedNo: 54 });
    expect(c.trace[0].lines[0]).toBe('동전: 글자 면, 글자 면, 뒷면');
  });
  it('타로는 같은 카드가 두 번 나오지 않는다', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) { const c = readPicks(shuffleDeck(), fillPicks([], 3), String, SPREADS[1]).result; expect(new Set(c.map((x) => x.id)).size).toBe(3); c.forEach((x) => seen.add(x.id)); }
    expect(seen.size).toBe(78);
  });
  it('타로는 고른 자리의 카드가 고른 순서대로 나온다', () => {
    const deck = shuffleDeck(rand(7));
    expect(new Set(deck.map((c) => c.id)).size).toBe(78);
    expect(readPicks(deck, [77, 0, 40], String, SPREADS[1]).result).toEqual([deck[77], deck[0], deck[40]]);
    const p = fillPicks([5], 3); expect(p[0]).toBe(5); expect(new Set(p).size).toBe(3);
  });
});
