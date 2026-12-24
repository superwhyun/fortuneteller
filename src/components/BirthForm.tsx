import { useState } from 'react';
import { todayYmd, validateBirth, type Birth } from '../engine/birth';
import { Segmented } from './ui';

export interface BirthDraft { calendar: 'solar' | 'lunar'; leap: boolean; y: string; m: string; d: string; time: string; unknown: boolean; gender: 'male' | 'female' | ''; solarTime: boolean; lateZi: 'jasi' | 'midnight'; name: string }
export const EMPTY: BirthDraft = { calendar: 'solar', leap: false, y: '', m: '', d: '', time: '', unknown: false, gender: '', solarTime: true, lateZi: 'jasi', name: '' };

const STORE = 'fortune.birth';
export function loadDraft(): { draft: BirthDraft; saved: boolean } {
  try { const s = localStorage.getItem(STORE); if (s) return { draft: { ...EMPTY, ...JSON.parse(s) }, saved: true }; } catch { /* 저장소를 쓸 수 없음 */ }
  return { draft: EMPTY, saved: false };
}
export function storeDraft(d: BirthDraft | null) {
  try { if (d) localStorage.setItem(STORE, JSON.stringify(d)); else localStorage.removeItem(STORE); } catch { /* 저장소를 쓸 수 없음 */ }
}

export interface Need { time?: boolean; gender?: boolean }
export function parseDraft(d: BirthDraft, need: Need): { birth?: Birth; error?: string } {
  const num = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s) : NaN);
  const useTime = need.time && !d.unknown;
  if (useTime && !d.time) return { error: '태어난 시각을 넣거나 "시간 모름"을 골라 주세요.' };
  if (need.gender && !d.gender) return { error: '성별을 골라 주세요. 대운이 흐르는 방향을 정하는 데 씁니다.' };
  const [h, mi] = useTime ? d.time.split(':').map(Number) : [null, 0];
  const birth: Birth = { calendar: d.calendar, leap: d.calendar === 'lunar' && d.leap, year: num(d.y), month: num(d.m), day: num(d.d), hour: h, minute: mi ?? 0, gender: d.gender || 'male', solarTime: d.solarTime, lateZi: d.lateZi };
  const error = validateBirth(birth, todayYmd());
  return error ? { error } : { birth };
}

export function BirthFields({ value: v, onChange, need, id, withName }: { value: BirthDraft; onChange: (d: BirthDraft) => void; need: Need; id: string; withName?: string }) {
  const set = (p: Partial<BirthDraft>) => onChange({ ...v, ...p });
  const digits = (s: string, n: number) => s.replace(/\D/g, '').slice(0, n);
  return (
    <div className="fields">
      {withName && <label className="field"><span>부를 이름 (선택)</span><input value={v.name} maxLength={10} placeholder={withName} onChange={(e) => set({ name: e.target.value })} /></label>}
      <Segmented label={`${id} 달력`} value={v.calendar} options={[['solar', '양력'], ['lunar', '음력']]} onChange={(calendar) => set({ calendar })} />
      <div className="ymd">
        <label><input inputMode="numeric" autoComplete="off" value={v.y} placeholder="1990" onChange={(e) => set({ y: digits(e.target.value, 4) })} aria-label="태어난 해" /><span>년</span></label>
        <label><input inputMode="numeric" autoComplete="off" value={v.m} placeholder="5" onChange={(e) => set({ m: digits(e.target.value, 2) })} aria-label="태어난 달" /><span>월</span></label>
        <label><input inputMode="numeric" autoComplete="off" value={v.d} placeholder="15" onChange={(e) => set({ d: digits(e.target.value, 2) })} aria-label="태어난 날" /><span>일</span></label>
      </div>
      {v.calendar === 'lunar' && <label className="check"><input type="checkbox" checked={v.leap} onChange={(e) => set({ leap: e.target.checked })} />윤달에 태어났어요</label>}
      {need.time && <div className="time">
        <label className="field"><span>태어난 시각</span><input type="time" value={v.unknown ? '' : v.time} disabled={v.unknown} onChange={(e) => set({ time: e.target.value })} /></label>
        <label className="check"><input type="checkbox" checked={v.unknown} onChange={(e) => set({ unknown: e.target.checked })} />시간 모름</label>
      </div>}
      {need.gender && <Segmented label={`${id} 성별`} value={v.gender} options={[['female', '여성'], ['male', '남성']] as ['female' | 'male' | '', string][]} onChange={(gender) => set({ gender })} />}
      {need.time && <details className="opts"><summary>계산 방식 바꾸기</summary>
        <label className="check"><input type="checkbox" checked={v.solarTime} onChange={(e) => set({ solarTime: e.target.checked })} />실제 해의 위치로 시각 보정 (약 30분, 옛 서머타임 포함)</label>
        <label className="check"><input type="checkbox" checked={v.lateZi === 'jasi'} onChange={(e) => set({ lateZi: e.target.checked ? 'jasi' : 'midnight' })} />밤 11시부터 다음 날로 보기</label>
        <p className="hint">한국에서 태어난 경우를 기준으로 계산합니다.</p>
      </details>}
    </div>
  );
}

export function BirthForm({ draft, setDraft, need, submit, extra, onSubmit }: { draft: BirthDraft; setDraft: (d: BirthDraft) => void; need: Need; submit: string; extra?: React.ReactNode; onSubmit: (b: Birth) => void }) {
  const [error, setError] = useState('');
  const [keep, setKeep] = useState(() => loadDraft().saved);
  return (
    <form className="card" noValidate onSubmit={(e) => {
      e.preventDefault();
      const r = parseDraft(draft, need);
      if (!r.birth) { setError(r.error!); return; }
      setError(''); if (keep) storeDraft({ ...draft, name: '' });
      try { onSubmit(r.birth); } catch (x) { setError(x instanceof RangeError ? x.message : '계산할 수 없는 날짜입니다. 입력을 확인해 주세요.'); }
    }}>
      <BirthFields value={draft} onChange={(d) => { setDraft(d); setError(''); }} need={need} id="내 생일" />
      {extra}
      {error && <p className="error" role="alert">{error}</p>}
      <button type="submit" className="primary big">{submit}</button>
      <div className="keep">
        <label className="check"><input type="checkbox" checked={keep} onChange={(e) => { setKeep(e.target.checked); if (!e.target.checked) storeDraft(null); }} />이 기기에 생일 저장</label>
        <span className="hint">{keep ? '끄면 바로 지워집니다.' : '생일은 기기 밖으로 나가지 않습니다.'}</span>
      </div>
    </form>
  );
}
