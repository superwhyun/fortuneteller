import { useState } from 'react';
import { AiPanel } from '../ai/AiPanel';
import { BirthForm } from '../components/BirthForm';
import { Reading } from '../components/Reading';
import { Segmented } from '../components/ui';
import { Card, Notes, ShareButton } from '../components/ui';
import { POSITION_TEXT, TOJEONG, tojeongMonths } from '../content/tojeong';
import { computeTojeong, type Tojeong } from '../engine/tojeong';
import type { Traced } from '../engine/trace';
import { TOJEONG_FLOW } from '../flow/defs';
import type { PageProps } from './saju';

const LEVEL = ['', '쉬어 가기', '조심조심', '무난', '좋음', '아주 좋음'];
export function TojeongPage({ draft, setDraft }: PageProps) {
  const now = new Date(), y = now.getFullYear();
  const [year, setYear] = useState(String(now.getMonth() === 11 ? y + 1 : y));
  const [r, setR] = useState<Traced<Tojeong> | null>(null);
  if (!r) return <BirthForm draft={draft} setDraft={setDraft} need={{}} submit={`${year}년 토정비결 보기`} onSubmit={(b) => setR(computeTojeong(b, Number(year)))}
    extra={<div className="field"><span>보고 싶은 해</span><Segmented label="보고 싶은 해" value={year} options={[y - 1, y, y + 1, y + 2, y + 3].map((n) => [String(n), String(n)])} onChange={setYear} /></div>} />;
  const t = r.result, c = TOJEONG[t.code], months = tojeongMonths(t.code);
  return (
    <Reading flow={TOJEONG_FLOW} trace={r.trace} onReset={() => setR(null)}>
      <Card className="center gwae"><p className="code" aria-label={`${t.code}괘`}>{String(t.code).split('').map((d, i) => <span key={i}>{d}</span>)}</p><h2>{c.title}</h2><p className="lead">{t.year}년, 세는나이 {t.age}세</p><p className="left">{c.text}</p><p className="tip">{c.tip}</p><Notes list={t.notes} /></Card>
      <Card title="세 괘의 뜻"><ul className="plain"><li><b>상괘 {t.upper}</b> {POSITION_TEXT.upper[t.upper - 1]}</li><li><b>중괘 {t.middle}</b> {POSITION_TEXT.middle[t.middle - 1]}</li><li><b>하괘 {t.lower}</b> {POSITION_TEXT.lower[t.lower - 1]}</li></ul></Card>
      <Card title="열두 달의 흐름">
        <ol className="months">{months.map((m) => <li key={m.month}><div><b>{m.month}월</b><span className="lv" role="img" aria-label={`다섯 단계 중 ${m.level}`}>{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= m.level ? 'on' : ''} />)}</span><small>{LEVEL[m.level]}</small></div><p>{m.text}</p></li>)}</ol>
        <p className="hint">달은 음력입니다. 괘는 전통 계산법으로 뽑고, 풀이는 원전 번역이 아니라 오늘에 맞게 새로 쓴 글입니다.</p>
      </Card>
      <AiPanel topic={`${t.year}년 토정비결`} facts={[`${t.code}괘 "${c.title}"`, `총운: ${c.text}`, `한마디: ${c.tip}`, `음력 달별 흐름(1 낮음~5 높음): ${c.flow.map((f, i) => `${i + 1}월 ${f}`).join(', ')}`]} />
      <ShareButton text={`${t.year}년 토정비결 ${t.code}괘 "${c.title}"\n${c.text}\n${c.tip}`} />
    </Reading>
  );
}
