import { EARTHLY_BRANCHES, getLuckPillars, getSolarTerm, HEAVENLY_STEMS } from 'manseryeok';
import { fmt, fmtLunar, resolveDates, type Birth, type LunarYmd, type Ymd } from './birth';
import {
  branchEl, branchMainStem, branchOf, BRANCHES, BRANCHES_H, dayGz, ELEMENTS, gzFull, hourGz, josa, mod, monthGz, pad,
  stemEl, stemOf, STEMS, STEMS_H, tenGod, yearGz, type Element, type TenGod,
} from './ganji';
import { koreaOffset } from './koreaTime';
import type { Traced, TraceStep } from './trace';

export interface Pillars { year: number; month: number; day: number; hour: number | null }
export type PillarKey = keyof Pillars;
export interface Luck { age: number; gz: number; god: TenGod }
export interface Saju {
  solar: Ymd; lunar: LunarYmd;
  pillars: Pillars;
  counts: Record<Element, number>;
  gods: Record<PillarKey, { stem: TenGod | '일간'; branch: TenGod } | null>;
  /** 나를 돕는 기운의 비율 (0~1) */
  support: number;
  strong: boolean;
  /** 균형에 도움이 되는 오행 */
  helpful: Element;
  luckForward: boolean;
  luck: Luck[];
  notes: string[];
}

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR, KST = 9 * HOUR;
const kstText = (ms: number) => { const d = new Date(ms + KST); return `${d.getUTCFullYear()}.${d.getUTCMonth() + 1}.${d.getUTCDate()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
const hm = (ms: number) => { const d = new Date(ms); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };

/** 달을 나누는 열두 절기(짝수 번호)를 시간순으로 */
function monthTerms(year: number) {
  const out: { ms: number; name: string; month: number }[] = [];
  for (let y = year - 1; y <= year + 1; y++) for (let i = 0; i < 24; i += 2) {
    const t = getSolarTerm(y, i);
    out.push({ ms: t.date.getTime(), name: t.name, month: i === 0 ? 12 : i / 2 }); // 입춘(2)=1월(인월) ... 소한(0)=12월(축월)
  }
  return out.sort((a, b) => a.ms - b.ms);
}

export function computeSaju(b: Birth): Traced<Saju> {
  const trace: TraceStep[] = [];
  const notes: string[] = [];
  const { solar, lunar } = resolveDates(b);
  const known = b.hour !== null;
  const hour = b.hour ?? 12, minute = known ? b.minute : 0;

  trace.push({ id: 'input', lines: [b.calendar === 'solar' ? `양력 ${fmt(solar)}` : fmtLunar(lunar), known ? `${pad(hour)}시 ${pad(minute)}분` : '태어난 시간 모름', b.gender === 'male' ? '남성' : '여성'], out: '입력 완료' });
  trace.push({ id: 'lunar', yes: b.calendar === 'lunar', lines: b.calendar === 'lunar' ? [fmtLunar(lunar), `→ 양력 ${fmt(solar)}`] : [`이미 양력 날짜입니다`, `(음력으로는 ${fmtLunar(lunar).slice(3)})`], out: `양력 ${fmt(solar)}` });

  // 시계 시각 → 절대 순간, 태양 시각
  const wall = Date.UTC(solar.year, solar.month - 1, solar.day, hour, minute);
  const off = koreaOffset(wall);
  const fix = b.solarTime && known;
  const civil = b.solarTime ? off.standard + (off.dst ? 60 : 0) : 540;
  const instant = wall - civil * MIN;
  const apparent = fix ? instant + 127.5 * 4 * MIN : wall;
  trace.push({
    id: 'time', yes: fix,
    lines: fix ? [
      `시계 시각 ${hm(wall)}`,
      ...(off.dst ? ['서머타임 기간이라 1시간 되돌림'] : []),
      ...(off.standard === 510 ? ['당시 표준시가 이미 한반도 기준'] : ['한반도의 실제 해는 표준시보다 30분 늦음']),
      `실제 태양 시각 ${hm(apparent)}`,
    ] : [known ? '보정 없이 시계 시각을 그대로 사용' : '시간을 몰라 보정하지 않음'],
    out: known ? `${hm(apparent)}` : '시간 모름',
  });
  if (fix && off.dst) notes.push('서머타임이 시행되던 때라 시계 시각에서 1시간을 되돌려 계산했습니다.');

  // 연주: 입춘
  const ipchun = getSolarTerm(solar.year, 2).date.getTime();
  const after = instant >= ipchun;
  const sajuYear = after ? solar.year : solar.year - 1;
  const yGz = yearGz(sajuYear);
  trace.push({
    id: 'year', yes: after,
    lines: [`${solar.year}년 입춘: ${kstText(ipchun)}`, `태어난 때: ${known ? kstText(instant) : `${solar.year}.${solar.month}.${solar.day}`}`, after ? '입춘이 지났으므로 그해로 봅니다' : '입춘 전이므로 앞 해로 봅니다', `${sajuYear}년은 ${gzFull(yGz)}년`],
    out: `연주 ${gzFull(yGz)}`,
  });

  // 월주: 절기
  const terms = monthTerms(solar.year);
  const idx = terms.findLastIndex((t) => t.ms <= instant);
  const term = terms[idx];
  const mGz = monthGz(stemOf(yGz), term.month);
  trace.push({
    id: 'month',
    lines: [`지난 절기: ${term.name} ${kstText(term.ms)}`, `다음 절기: ${terms[idx + 1].name} ${kstText(terms[idx + 1].ms)}`, `${term.name}부터는 ${BRANCHES[branchOf(mGz)]}월(${BRANCHES_H[branchOf(mGz)]}月)`, `${STEMS[stemOf(yGz)]}년의 ${BRANCHES[branchOf(mGz)]}월은 ${gzFull(mGz)}`],
    out: `월주 ${gzFull(mGz)}`,
    table: {
      caption: '열두 절기와 달', columns: 4,
      cells: ['입춘', '경칩', '청명', '입하', '망종', '소서', '입추', '백로', '한로', '입동', '대설', '소한'].map((t, i) => ({ label: t, value: `${BRANCHES[(i + 2) % 12]}월`, hit: i + 1 === term.month })),
    },
  });

  if (!known) {
    const start = Date.UTC(solar.year, solar.month - 1, solar.day) - KST;
    const cross = terms.find((t) => t.ms > start && t.ms < start + DAY);
    if (cross) notes.push(`태어난 날 ${kstText(cross.ms).split(' ')[1]}에 ${cross.name} 절기가 들어, 태어난 시간에 따라 월주${cross.name === '입춘' ? '와 연주' : ''}가 달라질 수 있습니다.`);
    notes.push('태어난 시간을 몰라 시주를 빼고 여섯 글자로 풀이했습니다.');
  }

  // 일주
  const ap = new Date(apparent);
  const ad: Ymd = { year: ap.getUTCFullYear(), month: ap.getUTCMonth() + 1, day: ap.getUTCDate() };
  const late = known && ap.getUTCHours() >= 23;
  const next = late && b.lateZi === 'jasi';
  const dGz = mod(dayGz(ad.year, ad.month, ad.day) + (next ? 1 : 0), 60);
  trace.push({ id: 'latezi', yes: next, lines: [known ? `보정한 시각 ${hm(apparent)}` : '시간 모름', next ? '밤 11시가 넘어 다음 날로 봅니다' : late ? '자정까지는 그날로 보는 설정입니다' : known ? '밤 11시 전이므로 그날 그대로입니다' : '날짜를 그대로 씁니다'], out: next ? '하루를 더함' : '그날 그대로' });
  trace.push({
    id: 'day',
    lines: [`${ad.year}년 ${ad.month}월 ${ad.day}일${next ? '의 다음 날' : ''}`, `60갑자의 차례로 ${gzFull(dGz)}일`],
    out: `일주 ${gzFull(dGz)}`,
  });

  // 시주
  let hGz: number | null = null;
  if (known) {
    const hb = Math.floor(mod(ap.getUTCHours() * 60 + ap.getUTCMinutes() + 60, 1440) / 120);
    hGz = hourGz(stemOf(dGz), hb);
    trace.push({
      id: 'hour', yes: true,
      lines: [`${hm(apparent)}은 ${BRANCHES[hb]}시(${BRANCHES_H[hb]}時)`, `${STEMS[stemOf(dGz)]}일의 ${BRANCHES[hb]}시는 ${gzFull(hGz)}`],
      out: `시주 ${gzFull(hGz)}`,
      table: { caption: '열두 시진', columns: 4, cells: BRANCHES.map((x, i) => ({ label: `${x}시`, value: `${pad(mod(i * 2 - 1, 24))}~${pad(i * 2 + 1)}시`, hit: i === hb })) },
    });
  } else trace.push({ id: 'hour', yes: false, lines: ['태어난 시간을 몰라 시주를 세우지 않습니다'], out: '시주 없음' });

  const pillars: Pillars = { year: yGz, month: mGz, day: dGz, hour: hGz };
  const list = [yGz, mGz, dGz, ...(hGz === null ? [] : [hGz])];

  // 오행
  const counts = Object.fromEntries(ELEMENTS.map((e) => [e, 0])) as Record<Element, number>;
  for (const g of list) { counts[stemEl(stemOf(g))]++; counts[branchEl(branchOf(g))]++; }
  trace.push({
    id: 'elements',
    lines: list.map((g) => `${gzFull(g)} → ${stemEl(stemOf(g))}, ${branchEl(branchOf(g))}`),
    out: ELEMENTS.map((e) => `${e} ${counts[e]}`).join(' · '),
    table: { caption: '오행의 수', columns: 5, cells: ELEMENTS.map((e) => ({ label: e, value: String(counts[e]), hit: counts[e] === Math.max(...Object.values(counts)) })) },
  });

  // 십신
  const me = stemOf(dGz);
  const godOf = (g: number) => ({ stem: tenGod(me, stemOf(g)), branch: tenGod(me, branchMainStem(branchOf(g))) });
  const gods: Saju['gods'] = { year: godOf(yGz), month: godOf(mGz), day: { ...godOf(dGz), stem: '일간' }, hour: hGz === null ? null : godOf(hGz) };
  trace.push({
    id: 'gods',
    lines: [`나를 뜻하는 글자(일간): ${STEMS[me]}(${STEMS_H[me]}), ${stemEl(me)}`, `연: ${gods.year!.stem}, ${gods.year!.branch}`, `월: ${gods.month!.stem}, ${gods.month!.branch}`, `일: 나, ${gods.day!.branch}`, ...(gods.hour ? [`시: ${gods.hour.stem}, ${gods.hour.branch}`] : [])],
    out: `일간 ${STEMS[me]}${stemEl(me)}`,
  });

  // 기운의 세기: 태어난 달을 3배, 태어난 날의 지지를 1.5배로 본다
  const myEl = Math.floor(me / 2);
  const helps = (e: Element) => { const i = ELEMENTS.indexOf(e); return i === myEl || i === mod(myEl - 1, 5); };
  const parts: [Element, number][] = [[stemEl(stemOf(yGz)), 1], [branchEl(branchOf(yGz)), 1], [stemEl(stemOf(mGz)), 1], [branchEl(branchOf(mGz)), 3], [branchEl(branchOf(dGz)), 1.5]];
  if (hGz !== null) parts.push([stemEl(stemOf(hGz)), 1], [branchEl(branchOf(hGz)), 1]);
  const total = parts.reduce((s, [, w]) => s + w, 0);
  const plus = parts.reduce((s, [e, w]) => s + (helps(e) ? w : 0), 0);
  const support = plus / total;
  const strong = support >= 0.5;
  const pool = (strong ? [1, 2, 3] : [0, 4]).map((k) => ELEMENTS[mod(myEl + k, 5)]);
  const helpful = pool.reduce((a, e) => (counts[e] < counts[a] ? e : a));
  trace.push({
    id: 'balance', yes: strong,
    lines: [`나를 돕는 오행: ${ELEMENTS[myEl]}, ${ELEMENTS[mod(myEl - 1, 5)]}`, strong ? '돕는 힘이 절반을 넘어 기운이 강한 편' : '돕는 힘이 절반에 못 미쳐 기운이 여린 편'],
    out: `${strong ? '강한' : '여린'} 편, ${josa(helpful, '이/가')} 도움`,
  });

  // 대운
  const lp = getLuckPillars({ instantUTCms: instant, birthYear: solar.year, monthPillar: { heavenlyStem: HEAVENLY_STEMS[stemOf(mGz)], earthlyBranch: EARTHLY_BRANCHES[branchOf(mGz)] }, sajuYearStemIndex: stemOf(yGz), gender: b.gender, count: 9 });
  const luck = lp.pillars.map((p, i) => { const g = mod(mGz + (lp.forward ? 1 : -1) * (i + 1), 60); return { age: p.age, gz: g, god: tenGod(me, stemOf(g)) }; });
  trace.push({
    id: 'luck', yes: lp.forward,
    lines: [`${STEMS[stemOf(yGz)]}년은 ${stemOf(yGz) % 2 === 0 ? '양' : '음'}의 해, ${b.gender === 'male' ? '남성' : '여성'}`, lp.forward ? '월주에서 앞으로 나아갑니다(순행)' : '월주에서 거꾸로 갑니다(역행)', `${lp.startAge}세에 첫 대운이 시작`, `${luck.slice(0, 4).map((l) => `${l.age}세 ${gzFull(l.gz)}`).join(' → ')} …`],
    out: `${lp.startAge}세부터 10년마다`,
  });

  return { result: { solar, lunar, pillars, counts, gods, support, strong, helpful, luckForward: lp.forward, luck, notes }, trace };
}

/** 어떤 순간이 속한 사주상의 해 (입춘 기준) */
export function sajuYearAt(ms: number): number {
  const y = new Date(ms + KST).getUTCFullYear();
  return ms >= getSolarTerm(y, 2).date.getTime() ? y : y - 1;
}
