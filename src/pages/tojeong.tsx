import { useState } from 'react';
import { AiPanel } from '../ai/AiPanel';
import { BirthForm } from '../components/BirthForm';
import { Reading } from '../components/Reading';
import { monthNames, Months, Topics, Why } from '../components/Topics';
import { Card, Notes, Segmented, ShareButton } from '../components/ui';
import { computeTojeong, type Tojeong } from '../engine/tojeong';
import type { Traced } from '../engine/trace';
import { TOJEONG_FLOW } from '../flow/defs';
import { readTojeong } from '../reading/tojeong';
import type { PageProps } from './saju';

export function TojeongPage({ draft, setDraft }: PageProps) {
  const now = new Date(), y = now.getFullYear();
  const [year, setYear] = useState(String(now.getMonth() === 11 ? y + 1 : y));
  const [r, setR] = useState<Traced<Tojeong> | null>(null);
  if (!r) return <BirthForm draft={draft} setDraft={setDraft} need={{}} submit={`${year}년 토정비결 보기`} onSubmit={(b) => setR(computeTojeong(b, Number(year)))}
    extra={<div className="field"><span>보고 싶은 해</span><Segmented label="보고 싶은 해" value={year} options={[y - 1, y, y + 1, y + 2, y + 3].map((n) => [String(n), String(n)])} onChange={setYear} /></div>} />;
  const t = r.result, x = readTojeong(t);
  return (
    <Reading flow={TOJEONG_FLOW} trace={r.trace} onReset={() => setR(null)}>
      <Card className="center gwae"><p className="lead">{t.year}년, 세는나이 {t.age}세</p><p className="code" aria-label={`${t.code}괘`}>{String(t.code).split('').map((d, i) => <span key={i}>{d}</span>)}</p>
        <h2 className="verse" lang="zh-Hant">{x.hanja}</h2><p className="big-line">{x.mean}</p><p className="left">{x.year}</p><p className="left">{x.half}</p><Notes list={t.notes} />
        <Why><p>세는나이로 첫째 숫자 {t.upper}, 태어난 달로 둘째 숫자 {t.middle}, 태어난 날로 셋째 숫자 {t.lower}를 얻어 {t.code}괘가 됩니다.</p><p>한문은 토정비결의 {t.code}괘 제목이고, 아래 글은 널리 쓰이는 토정비결의 총운과 달별 글을 쉬운 말로 옮긴 것입니다. 책마다 글귀가 조금씩 다릅니다.</p></Why>
      </Card>
      <Card title="열두 달 운세">
        <dl className="brief"><div><dt>좋은 달</dt><dd>{monthNames(x.best)}</dd></div><div><dt>조심할 달</dt><dd>{monthNames(x.worst)}</dd></div></dl>
        <Months list={x.months} />
        <p className="hint">달은 음력입니다. 좋음과 조심은 그 달 글의 내용을 보고 나눈 것입니다.</p>
      </Card>
      <Card title="주제별로 모아 보기"><Topics list={x.topics} open="money" /><p className="hint">총운과 열두 달 글에서 그 주제를 말한 문장만 모았습니다.</p></Card>
      <AiPanel topic={`${t.year}년 토정비결`} facts={[`${t.code}괘 ${x.hanja} (${x.mean})`, `총운: ${x.year}`, ...x.months.map((m) => `음력 ${m.month}월: ${m.text}`)]} />
      <ShareButton text={`${t.year}년 토정비결 ${t.code}괘\n${x.hanja}\n${x.mean}\n\n${x.year}\n좋은 달(음력): ${monthNames(x.best)}`} />
    </Reading>
  );
}
