import { useState } from 'react';
import { AiPanel } from '../ai/AiPanel';
import { BirthFields, EMPTY, parseDraft } from '../components/BirthForm';
import { Reading } from '../components/Reading';
import { PillarTable } from '../components/SajuView';
import { Topics } from '../components/Topics';
import { Card, Segmented, ShareButton } from '../components/ui';
import { compatHeadline, DAY_MASTER } from '../content/saju';
import { KINDS, type Kind } from '../content/together';
import { computeCompat, type Compat } from '../engine/compat';
import { stemOf } from '../engine/ganji';
import { computeSaju, type Saju } from '../engine/saju';
import type { Traced } from '../engine/trace';
import { COMPAT_FLOW } from '../flow/defs';
import { readCompat } from '../reading/compat';
import { topicFact } from '../reading/types';
import { sajuFacts, type PageProps } from './saju';

export function CompatPage({ draft, setDraft }: PageProps) {
  const [other, setOther] = useState(EMPTY);
  const [kind, setKind] = useState<Kind>('love');
  const [error, setError] = useState('');
  const [r, setR] = useState<{ a: Saju; b: Saju; names: [string, string]; c: Traced<Compat> } | null>(null);
  const pick = <Segmented label="두 사람의 사이" value={kind} options={KINDS.map(([k, n]) => [k, n])} onChange={setKind} />;
  if (!r) return (
    <form className="card" noValidate onSubmit={(e) => {
      e.preventDefault();
      const A = parseDraft(draft, { time: true }), B = parseDraft(other, { time: true });
      if (!A.birth) { setError(`첫 번째 사람: ${A.error}`); return; }
      if (!B.birth) { setError(`두 번째 사람: ${B.error}`); return; }
      setError('');
      const a = computeSaju(A.birth).result, b = computeSaju(B.birth).result, names: [string, string] = [draft.name.trim() || '나', other.name.trim() || '상대'];
      setR({ a, b, names, c: computeCompat(a, b, names) });
    }}>
      <fieldset><legend>첫 번째 사람</legend><BirthFields value={draft} onChange={setDraft} need={{ time: true }} id="첫 번째 사람" withName="나" /></fieldset>
      <fieldset><legend>두 번째 사람</legend><BirthFields value={other} onChange={setOther} need={{ time: true }} id="두 번째 사람" withName="상대" /></fieldset>
      <div className="field"><span>두 사람의 사이</span>{pick}</div>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="submit" className="primary big">궁합 보기</button>
      <p className="hint">두 사람의 생일은 기기 밖으로 나가지 않습니다.</p>
    </form>
  );
  const c = r.c.result, x = readCompat(r.a, r.b, r.names, c, kind);
  return (
    <Reading flow={COMPAT_FLOW} trace={r.c.trace} onReset={() => setR(null)}>
      <Card className="center"><p className="score">{c.total}<small>점</small></p><h2>{compatHeadline(c.total)}</h2><p className="lead">{r.names[0]} · {r.names[1]}</p>{pick}<p className="todo left"><b>해 볼 일</b> {x.next}</p></Card>
      <Card title="둘 사이 들여다보기"><Topics list={x.topics} open="draw" /></Card>
      <Card title="점수는 이렇게 나왔습니다">
        <dl className="items">{c.items.map((i) => <div key={i.key}><dt>{i.label}<span>{i.score} / {i.max}</span></dt><dd><i><b style={{ width: `${(i.score / i.max) * 100}%` }} /></i><p>{i.why}.</p></dd></div>)}</dl>
        <details className="more"><summary>두 사람의 사주 보기</summary>{([r.a, r.b] as const).map((s, i) => <div key={i}><h3>{r.names[i]}: {DAY_MASTER[stemOf(s.pillars.day)].title}</h3><PillarTable saju={s} compact /></div>)}</details>
        <p className="hint">점수는 이 앱이 정한 비율로 매기며, 사이를 바꿔 골라도 같습니다. 좋은 관계는 점수보다 대화가 만듭니다.</p>
      </Card>
      <AiPanel topic={`궁합(${KINDS.find(([k]) => k === kind)![1]})`} facts={[...sajuFacts(r.a).slice(0, 3).map((f) => `첫 번째 사람 ${f}`), ...sajuFacts(r.b).slice(0, 3).map((f) => `두 번째 사람 ${f}`), `일간 관계: ${c.stemRel}, 일지 관계: ${c.dayRel}, 띠 관계: ${c.animalRel}`, `점수: ${c.total}점 (${c.items.map((i) => `${i.label} ${i.score}/${i.max}`).join(', ')})`, ...readCompat(r.a, r.b, ['첫 번째 사람', '두 번째 사람'], c, kind).topics.map(topicFact)]} />
      <ShareButton text={`우리 궁합 ${c.total}점, ${compatHeadline(c.total)}\n${x.topics.slice(0, 2).map((t) => `${t.title}: ${t.head}`).join('\n')}\n해 볼 일: ${x.next}`} />
    </Reading>
  );
}
