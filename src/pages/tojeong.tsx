import { useState } from 'react';
import { AiPanel } from '../ai/AiPanel';
import { BirthForm } from '../components/BirthForm';
import { Reading } from '../components/Reading';
import { monthNames, Months, Topics, Why } from '../components/Topics';
import { Card, Notes, Segmented, ShareButton } from '../components/ui';
import { POSITION_TEXT, TOJEONG } from '../content/tojeong';
import { computeTojeong, type Tojeong } from '../engine/tojeong';
import type { Traced } from '../engine/trace';
import { TOJEONG_FLOW } from '../flow/defs';
import { readTojeong } from '../reading/tojeong';
import { topicFact } from '../reading/types';
import type { PageProps } from './saju';

export function TojeongPage({ draft, setDraft }: PageProps) {
  const now = new Date(), y = now.getFullYear();
  const [year, setYear] = useState(String(now.getMonth() === 11 ? y + 1 : y));
  const [r, setR] = useState<Traced<Tojeong> | null>(null);
  if (!r) return <BirthForm draft={draft} setDraft={setDraft} need={{}} submit={`${year}년 토정비결 보기`} onSubmit={(b) => setR(computeTojeong(b, Number(year)))}
    extra={<div className="field"><span>보고 싶은 해</span><Segmented label="보고 싶은 해" value={year} options={[y - 1, y, y + 1, y + 2, y + 3].map((n) => [String(n), String(n)])} onChange={setYear} /></div>} />;
  const t = r.result, c = TOJEONG[t.code], x = readTojeong(t);
  return (
    <Reading flow={TOJEONG_FLOW} trace={r.trace} onReset={() => setR(null)}>
      <Card className="center gwae"><p className="lead">{t.year}년, 세는나이 {t.age}세</p><p className="code" aria-label={`${t.code}괘`}>{String(t.code).split('').map((d, i) => <span key={i}>{d}</span>)}</p><h2>{c.title}</h2>
        <p className="big-line">{x.plain}</p><p className="left">{c.text}</p><p className="left">{x.half}</p><p className="tip">{c.tip}</p><Notes list={t.notes} />
        <Why><p>상괘 {t.upper}: {POSITION_TEXT.upper[t.upper - 1]}</p><p>중괘 {t.middle}: {POSITION_TEXT.middle[t.middle - 1]}</p><p>하괘 {t.lower}: {POSITION_TEXT.lower[t.lower - 1]}</p></Why>
      </Card>
      <Card title={`${t.year}년 분야별 운`}><Topics list={x.topics} open="money" /></Card>
      <Card title="열두 달의 흐름">
        <dl className="brief"><div><dt>좋은 달</dt><dd>{monthNames(x.best)}</dd></div><div><dt>조심할 달</dt><dd>{monthNames(x.worst)}</dd></div></dl>
        <Months list={x.months} />
        <p className="hint">달은 음력입니다. 괘는 전통 계산법으로 뽑고, 풀이는 원전 번역이 아니라 오늘에 맞게 새로 쓴 글입니다.</p>
      </Card>
      <AiPanel topic={`${t.year}년 토정비결`} facts={[`${t.code}괘 "${c.title}"`, `결론: ${x.plain}`, `총운: ${c.text} ${x.half}`, `한마디: ${c.tip}`, ...x.topics.map(topicFact), `음력 달별 흐름(1 낮음~5 높음): ${c.flow.map((f, i) => `${i + 1}월 ${f}`).join(', ')}`]} />
      <ShareButton text={`${t.year}년 토정비결 ${t.code}괘 "${c.title}"\n${x.plain}\n${c.text}\n좋은 달(음력): ${monthNames(x.best)}`} />
    </Reading>
  );
}
