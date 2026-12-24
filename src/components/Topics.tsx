import type { ReactNode } from 'react';
import { LEVEL_WORD, type Topic } from '../reading/types';

export const Level = ({ n }: { n: number }) => <span className={`level l${n <= 2 ? 1 : n === 3 ? 2 : 3}`}>{LEVEL_WORD[n]}</span>;
export const Why = ({ children }: { children: ReactNode }) => <details className="why"><summary>왜 이렇게 보나요?</summary><div>{children}</div></details>;
/** "강점: ..."처럼 앞에 이름표가 있으면 굵게 */
function Line({ text }: { text: string }) {
  const m = text.match(/^([^.:]{2,24}): (.+)$/s);
  return <p>{m ? <><b>{m[1]}</b> {m[2]}</> : text}</p>;
}
/** 제목과 결론만 먼저 보이고, 누르면 펼쳐지는 목록 */
export function Topics({ list, open }: { list: (Topic & { now?: boolean })[]; open?: string }) {
  return (
    <div className="topics">
      {list.map((t) => (
        <details key={t.key} className={`topic${t.now ? ' now' : ''}`} open={t.key === open}>
          <summary><span className="th"><span className="tt">{t.title}</span>{t.now && <em>지금</em>}{t.level && <Level n={t.level} />}</span><strong>{t.head}</strong></summary>
          <div className="tb">
            {t.body.map((b) => <Line key={b} text={b} />)}
            {t.care && <p className="care"><b>조심할 점</b> {t.care}</p>}
            {t.todo && <p className="todo"><b>해 볼 일</b> {t.todo}</p>}
            {t.why && <Why>{t.why.map((w) => <p key={w}>{w}</p>)}</Why>}
          </div>
        </details>
      ))}
    </div>
  );
}
export function Months({ list }: { list: { month: number; from?: string; level: number; text: string }[] }) {
  return (
    <ol className="months">{list.map((m) => <li key={m.month}><div><b>{m.month}월</b>{m.from && <small>{m.from}부터</small>}<span className="lv" aria-hidden="true">{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= m.level ? 'on' : ''} />)}</span><Level n={m.level} /></div><p>{m.text}</p></li>)}</ol>
  );
}
export const monthNames = (l: number[], jan = '1월') => (l.length ? l.map((m) => (m === 1 ? jan : `${m}월`)).join(', ') : '두드러진 달 없음');
