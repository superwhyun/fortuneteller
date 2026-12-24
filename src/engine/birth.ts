import { isValidSolarDate, lunarToSolar, solarToLunar } from 'manseryeok';

export interface Birth {
  calendar: 'solar' | 'lunar';
  leap: boolean;
  year: number; month: number; day: number;
  /** null이면 시간 모름 */
  hour: number | null;
  minute: number;
  gender: 'male' | 'female';
  /** 표준시와 실제 해의 위치 차이(약 30분)와 옛 서머타임을 보정 */
  solarTime: boolean;
  /** 23시부터 다음 날로 볼지 */
  lateZi: 'jasi' | 'midnight';
}
export interface Ymd { year: number; month: number; day: number }
export interface LunarYmd extends Ymd { leap: boolean }

export const MIN_YEAR = 1900;
export const fmt = (d: Ymd) => `${d.year}년 ${d.month}월 ${d.day}일`;
export const fmtLunar = (d: LunarYmd) => `음력 ${d.year}년 ${d.leap ? '윤' : ''}${d.month}월 ${d.day}일`;

export function resolveDates(b: Birth): { solar: Ymd; lunar: LunarYmd } {
  if (b.calendar === 'lunar') {
    const s = lunarToSolar(b.year, b.month, b.day, b.leap);
    return { solar: s, lunar: { year: b.year, month: b.month, day: b.day, leap: b.leap } };
  }
  const l = solarToLunar(b.year, b.month, b.day);
  return { solar: { year: b.year, month: b.month, day: b.day }, lunar: { year: l.year, month: l.month, day: l.day, leap: l.isLeapMonth } };
}

/** 입력이 잘못됐으면 안내문을, 괜찮으면 null을 돌려준다 */
export function validateBirth(b: Birth, today: Ymd): string | null {
  if (![b.year, b.month, b.day].every(Number.isInteger)) return '생년월일을 모두 입력해 주세요.';
  if (b.year < MIN_YEAR) return `${MIN_YEAR}년 이후 생일만 볼 수 있습니다.`;
  if (b.year > today.year) return '아직 오지 않은 날짜입니다. 태어난 해를 확인해 주세요.';
  if (b.calendar === 'solar' && !isValidSolarDate(b.year, b.month, b.day)) return `양력 ${b.year}년 ${b.month}월에는 ${b.day}일이 없습니다.`;
  let solar: Ymd;
  try { solar = resolveDates(b).solar; } catch {
    return b.leap ? `음력 ${b.year}년에는 윤${b.month}월 ${b.day}일이 없습니다. 윤달 표시를 확인해 주세요.` : `음력 ${b.year}년 ${b.month}월에는 ${b.day}일이 없습니다.`;
  }
  if (Date.UTC(solar.year, solar.month - 1, solar.day) > Date.UTC(today.year, today.month - 1, today.day)) return '아직 오지 않은 날짜입니다. 생년월일을 확인해 주세요.';
  if (b.hour !== null && !(b.hour >= 0 && b.hour <= 23 && b.minute >= 0 && b.minute <= 59)) return '태어난 시각을 확인해 주세요.';
  return null;
}

export const todayYmd = (now = new Date()): Ymd => ({ year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() });

/** 음력 달의 날수 (29 또는 30) */
export function lunarMonthDays(year: number, month: number): 29 | 30 {
  try { lunarToSolar(year, month, 30, false); return 30; } catch { return 29; }
}
