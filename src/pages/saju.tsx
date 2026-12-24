import { useState } from 'react';
import { AiPanel } from '../ai/AiPanel';
import { BirthForm, type BirthDraft } from '../components/BirthForm';
import { Reading } from '../components/Reading';
import { ElementBars, PillarTable } from '../components/SajuView';
import { Card, Notes, ShareButton, Stars } from '../components/ui';
import { DAY_MASTER, DAY_REL_TEXT, ELEMENT_TEXT, STRENGTH_TEXT, TEN_GOD_TEXT } from '../content/saju';
import { todayYmd } from '../engine/birth';
import { computeDaily, type Daily } from '../engine/daily';
import { branchOf, BRANCHES, ELEMENTS, ELEMENT_NAME, gzFull, josa, stemOf, STEMS, tenGod, yearGz } from '../engine/ganji';
import { computeSaju, sajuYearAt, type Saju } from '../engine/saju';
import type { Traced } from '../engine/trace';
import { DAILY_FLOW, SAJU_FLOW } from '../flow/defs';

export interface PageProps { draft: BirthDraft; setDraft: (d: BirthDraft) => void }

export function sajuFacts(s: Saju): string[] {
  const p = s.pillars;
  return [
    `사주: 연주 ${gzFull(p.year)}, 월주 ${gzFull(p.month)}, 일주 ${gzFull(p.day)}, 시주 ${p.hour === null ? '모름' : gzFull(p.hour)}`,
    `일간(나): ${STEMS[stemOf(p.day)]}, ${DAY_MASTER[stemOf(p.day)].title}`,
    `오행의 수: ${ELEMENTS.map((e) => `${e} ${s.counts[e]}`).join(', ')}`,
    `기운의 세기: ${s.strong ? '강한 편' : '여린 편'} (돕는 힘 ${Math.round(s.support * 100)}%), 균형에 도움이 되는 오행 ${s.helpful}`,
    `십신: 연 ${s.gods.year!.stem}/${s.gods.year!.branch}, 월 ${s.gods.month!.stem}/${s.gods.month!.branch}, 일지 ${s.gods.day!.branch}${s.gods.hour ? `, 시 ${s.gods.hour.stem}/${s.gods.hour.branch}` : ''}`,
  ];
}

export function SajuPage({ draft, setDraft }: PageProps) {
  const [r, setR] = useState<Traced<Saju> | null>(null);
  if (!r) return <BirthForm draft={draft} setDraft={setDraft} need={{ time: true, gender: true }} submit="사주 보기" onSubmit={(b) => setR(computeSaju(b))} />;
  const s = r.result, me = stemOf(s.pillars.day), m = DAY_MASTER[me];
  const thisYear = sajuYearAt(Date.now()), yg = yearGz(thisYear), yGod = tenGod(me, stemOf(yg));
  const next = tenGod(me, stemOf(yearGz(thisYear + 1)));
  // 대운은 세는나이로 센다
  const age = thisYear - s.solar.year + 1;
  const now = s.luck.findLast((l) => l.age <= age);
  const max = Math.max(...Object.values(s.counts));
  const many = ELEMENTS.filter((e) => s.counts[e] === max && max >= 3), none = ELEMENTS.filter((e) => s.counts[e] === 0);
  return (
    <Reading flow={SAJU_FLOW} trace={r.trace} onReset={() => setR(null)}>
      <Card title="나의 사주"><PillarTable saju={s} /><Notes list={s.notes} /></Card>
      <Card title={m.title}><p className="lead">{STEMS[me]}일에 태어난 사람</p><p>{m.text}</p><p className="tip">{m.care}</p></Card>
      <Card title="오행의 균형">
        <ElementBars counts={s.counts} />
        {many.map((e) => <p key={e}><b>{josa(ELEMENT_NAME[e], '이/가')} 많습니다.</b> {ELEMENT_TEXT[e].many}</p>)}
        {none.map((e) => <p key={e}><b>{josa(ELEMENT_NAME[e], '이/가')} 없습니다.</b> {ELEMENT_TEXT[e].none}</p>)}
        <p>{STRENGTH_TEXT[s.strong ? 'strong' : 'weak']}</p>
        <p className="tip">균형을 돕는 기운은 {ELEMENT_NAME[s.helpful]}입니다. {ELEMENT_TEXT[s.helpful].how}처럼 가까이하기 쉬운 것부터 해 보세요. 어울리는 색은 {ELEMENT_TEXT[s.helpful].color}입니다.</p>
      </Card>
      <Card title={`${thisYear}년의 운`}>
        <p className="lead">{gzFull(yg)}년 · {yGod} <small>{TEN_GOD_TEXT[yGod].plain}</small></p><p>{TEN_GOD_TEXT[yGod].year}</p>
        <h3>이어서 {thisYear + 1}년</h3><p><b>{next}</b> {TEN_GOD_TEXT[next].year}</p>
      </Card>
      <Card title="10년마다 바뀌는 대운">
        <ol className="luck">{s.luck.map((l) => <li key={l.age} className={l === now ? 'now' : ''}><small>{l.age}세</small><b>{gzFull(l.gz)}</b><span>{l.god}</span>{l === now && <em>지금</em>}</li>)}</ol>
        {now ? <p><b>지금은 {now.god}의 시기입니다.</b> {josa(TEN_GOD_TEXT[now.god].plain, '이/가')} 바탕에 깔립니다. {TEN_GOD_TEXT[now.god].year.split('. ').slice(1).join('. ')}</p> : <p>첫 대운은 {s.luck[0].age}세에 시작합니다. 그 전까지는 태어난 달의 기운을 따릅니다.</p>}
      </Card>
      <AiPanel topic="사주팔자" facts={[...sajuFacts(s), `올해(${thisYear}년): ${gzFull(yg)}, ${yGod}`, ...(now ? [`지금 대운: ${gzFull(now.gz)}, ${now.god}`] : [])]} />
      <ShareButton text={`나는 ${m.title}. ${m.text}\n${thisYear}년은 ${yGod}의 해: ${TEN_GOD_TEXT[yGod].year}`} />
    </Reading>
  );
}

export function TodayPage({ draft, setDraft }: PageProps) {
  const [r, setR] = useState<{ saju: Saju; daily: Traced<Daily> } | null>(null);
  if (!r) return <BirthForm draft={draft} setDraft={setDraft} need={{ time: true }} submit="오늘의 운세 보기" onSubmit={(b) => { const saju = computeSaju(b).result; setR({ saju, daily: computeDaily(saju, todayYmd()) }); }} />;
  const d = r.daily.result, g = TEN_GOD_TEXT[d.god];
  return (
    <Reading flow={DAILY_FLOW} trace={r.daily.trace} onReset={() => setR(null)}>
      <Card title={`${d.date.month}월 ${d.date.day}일, ${gzFull(d.gz)}일`} className="center">
        <Stars n={d.score} /><p className="lead">{d.god}의 날 <small>{g.plain}</small></p>
        <p>{g.day}</p><p>{DAY_REL_TEXT[d.rel]}</p>
        {d.hap && <p>오늘의 천간과 짝을 이루어 사람과의 만남에 특히 좋습니다.</p>}{d.chung && <p>천간이 서로 부딪치니 중요한 말은 한 박자 늦춰 보세요.</p>}
      </Card>
      <Card title="오늘 해 보면 좋은 일"><p>내 사주의 균형을 돕는 {ELEMENT_NAME[r.saju.helpful]} 기운을 가까이해 보세요. {ELEMENT_TEXT[r.saju.helpful].how} 가운데 하나면 충분합니다.</p></Card>
      <AiPanel topic="오늘의 운세" facts={[...sajuFacts(r.saju), `오늘의 일진: ${gzFull(d.gz)}, 나에게 ${d.god}`, `내 일지 ${josa(BRANCHES[branchOf(r.saju.pillars.day)], '과/와')}의 관계: ${d.rel}`]} />
      <ShareButton text={`오늘은 ${d.god}의 날 ${'★'.repeat(d.score)}\n${g.day} ${DAY_REL_TEXT[d.rel]}`} />
    </Reading>
  );
}
