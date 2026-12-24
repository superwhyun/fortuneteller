import { useState } from 'react';
import { AiPanel } from '../ai/AiPanel';
import { BirthFields, EMPTY, parseDraft } from '../components/BirthForm';
import { Reading } from '../components/Reading';
import { PillarTable } from '../components/SajuView';
import { Card, ShareButton } from '../components/ui';
import { ANIMAL_DAY, COMPAT_DAY, COMPAT_STEM, compatHeadline, DAY_MASTER } from '../content/saju';
import { computeCompat, type Compat } from '../engine/compat';
import { stemOf } from '../engine/ganji';
import { computeSaju, type Saju } from '../engine/saju';
import type { Traced } from '../engine/trace';
import { COMPAT_FLOW } from '../flow/defs';
import { sajuFacts, type PageProps } from './saju';

const REL = { 육합: '첫인상부터 호감이 가는 띠끼리의 만남입니다.', 삼합: '같은 쪽을 바라보는 띠끼리의 만남입니다.', 같음: '같은 띠라 서로의 마음을 쉽게 압니다.', 보통: '무난하게 어울리는 띠입니다.', 해: '처음에는 서먹해도 시간이 풀어 줍니다.', 원진: '오해가 생기면 바로 풀어 주세요.', 형: '서로의 방식을 존중하면 편안해집니다.', 충: '성향이 반대라 오히려 새롭습니다.' } satisfies Record<keyof typeof ANIMAL_DAY, string>;
export function CompatPage({ draft, setDraft }: PageProps) {
  const [other, setOther] = useState(EMPTY);
  const [error, setError] = useState('');
  const [r, setR] = useState<{ a: Saju; b: Saju; names: [string, string]; c: Traced<Compat> } | null>(null);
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
      {error && <p className="error" role="alert">{error}</p>}
      <button type="submit" className="primary big">궁합 보기</button>
      <p className="hint">두 사람의 생일은 기기 밖으로 나가지 않습니다.</p>
    </form>
  );
  const c = r.c.result;
  return (
    <Reading flow={COMPAT_FLOW} trace={r.c.trace} onReset={() => setR(null)}>
      <Card className="center"><p className="score">{c.total}<small>점</small></p><h2>{compatHeadline(c.total)}</h2><p className="lead">{r.names[0]} · {r.names[1]}</p><p className="left">{COMPAT_STEM[c.stemRel]}</p></Card>
      <Card title="항목별로 보기">
        <dl className="items">{c.items.map((i) => <div key={i.key}><dt>{i.label}<span>{i.score} / {i.max}</span></dt><dd><i><b style={{ width: `${(i.score / i.max) * 100}%` }} /></i><p>{i.why}. {i.key === 'day' ? COMPAT_DAY[c.dayRel] : i.key === 'animal' ? REL[c.animalRel] : ''}</p></dd></div>)}</dl>
      </Card>
      <Card title="두 사람의 사주">{([r.a, r.b] as const).map((s, i) => <div key={i}><h3>{r.names[i]}: {DAY_MASTER[stemOf(s.pillars.day)].title}</h3><PillarTable saju={s} compact /></div>)}<p className="hint">점수는 이 앱이 정한 비율로 매깁니다. 좋은 관계는 점수보다 대화가 만듭니다.</p></Card>
      <AiPanel topic="궁합" facts={[...sajuFacts(r.a).slice(0, 3).map((f) => `첫 번째 사람 ${f}`), ...sajuFacts(r.b).slice(0, 3).map((f) => `두 번째 사람 ${f}`), `일간 관계: ${c.stemRel}, 일지 관계: ${c.dayRel}, 띠 관계: ${c.animalRel}`, `점수: ${c.total}점 (${c.items.map((i) => `${i.label} ${i.score}/${i.max}`).join(', ')})`]} />
      <ShareButton text={`우리 궁합 ${c.total}점, ${compatHeadline(c.total)}\n${COMPAT_STEM[c.stemRel]}`} />
    </Reading>
  );
}
