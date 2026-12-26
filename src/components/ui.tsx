import { useState, type ReactNode } from 'react';

export async function copyText(t: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(t); return true; } catch { /* http 주소에서는 막혀 있어 아래 방법을 쓴다 */ }
  const a = document.createElement('textarea'), back = document.activeElement;
  a.value = t; a.readOnly = true; a.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px';
  document.body.append(a); a.select();
  try { return document.execCommand('copy'); } catch { return false; } finally { a.remove(); if (back instanceof HTMLElement) back.focus({ preventScroll: true }); }
}
/** 하루의 좋고 나쁨. 숫자 점수는 전통에 없으므로 말로만 보인다 */
export const moodWord = (n: number) => (n <= 2 ? '조심할 날' : n === 3 ? '보통인 날' : '좋은 날');
export const Mood = ({ n }: { n: number }) => <p className="mood"><span className={`level l${n <= 2 ? 1 : n === 3 ? 2 : 3}`}>{moodWord(n)}</span></p>;
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(([v, t]) => <label key={v} className={v === value ? 'on' : ''}><input type="radio" name={label} checked={v === value} onChange={() => onChange(v)} />{t}</label>)}
    </div>
  );
}
export function ShareButton({ text }: { text: string }) {
  const [s, setS] = useState('');
  return <button type="button" onClick={async () => setS(await copyText(`${text}\n\n${location.href.split('?')[0]}`) ? '복사했습니다' : '복사할 수 없습니다')}>{s || '결과 복사'}</button>;
}
export const Notes = ({ list }: { list: string[] }) => list.length ? <ul className="notes">{list.map((n) => <li key={n}>{n}</li>)}</ul> : null;
export const Card = ({ title, children, className = '' }: { title?: ReactNode; children: ReactNode; className?: string }) => <section className={`card ${className}`}>{title && <h2>{title}</h2>}{children}</section>;
