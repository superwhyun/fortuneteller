import { useMemo, useState } from 'react';
import { AiPanel } from '../ai/AiPanel';
import { BirthForm, type BirthDraft } from '../components/BirthForm';
import { Reading } from '../components/Reading';
import { ElementBars, PillarTable } from '../components/SajuView';
import { Level, monthNames, Months, Topics, Why } from '../components/Topics';
import { Card, Notes, Segmented, ShareButton, Mood, moodWord } from '../components/ui';
import { DAY_MASTER, ELEMENT_TEXT } from '../content/saju';
import { SOURCE_NOTE } from '../content/source';
import { todayYmd } from '../engine/birth';
import { computeDaily, type Daily } from '../engine/daily';
import { branchOf, BRANCHES, ELEMENTS, ELEMENT_NAME, gzFull, josa, stemOf, STEMS } from '../engine/ganji';
import { computeSaju, sajuYearAt, type Saju } from '../engine/saju';
import type { Traced } from '../engine/trace';
import { DAILY_FLOW, SAJU_FLOW } from '../flow/defs';
import { readDaily } from '../reading/daily';
import { readSaju, sajuReadingFacts } from '../reading/saju';
import { topicFact } from '../reading/types';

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

function SajuResult({ r, gender, onReset }: { r: Traced<Saju>; gender: 'male' | 'female'; onReset: () => void }) {
  const s = r.result, now = new Date(), thisYear = sajuYearAt(now.getTime());
  // 해가 저무는 12월과 입춘 전에는 새해를 먼저 보여 준다
  const [view, setView] = useState(String(now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear()));
  const x = useMemo(() => readSaju(s, gender, thisYear, Number(view)), [s, gender, thisYear, view]), y = x.year;
  return (
    <Reading flow={SAJU_FLOW} trace={r.trace} onReset={onReset}>
      <Card title="한눈에 보기"><dl className="brief">{x.summary.map((l) => <div key={l.label}><dt>{l.label}</dt><dd>{l.text}</dd></div>)}</dl><Notes list={s.notes} /></Card>
      <Card title="주제별로 보기"><p className="hint">누르면 자세한 풀이가 펼쳐집니다. {SOURCE_NOTE}</p><Topics list={[x.person, ...x.topics]} open="person" /></Card>
      <Card title="초년부터 말년까지">
        <Topics list={x.stages.map((t) => ({ key: t.key, title: `${t.name} (${t.ages})`, level: t.level, head: t.head, body: t.body, why: [t.why], now: t.now }))} open={x.stages.find((t) => t.now)?.key} />
        <details className="more"><summary>10년씩 나눠 자세히 보기</summary><Topics list={x.lucks.map((l) => ({ key: String(l.age), title: `${l.age}~${l.age + 9}세`, level: l.level, head: `${l.head}입니다.`, body: [l.body], why: [l.why], now: l.now }))} open={String(x.lucks.find((l) => l.now)?.age)} /></details>
        <p className="hint">나이는 세는나이입니다.</p>
      </Card>
      <Card title={`${y.year}년의 운`}>
        <Segmented label="보고 싶은 해" value={view} options={[0, 1, 2, 3].map((n) => [String(thisYear + n), String(thisYear + n)])} onChange={setView} />
        <p className="big-line">{y.head} <Level n={y.level} /></p><p>{y.body}</p>
        <Topics key={y.year} list={y.topics} open={y.topics[0].key} />
        <dl className="brief"><div><dt>좋은 달</dt><dd>{monthNames(y.best, '다음 해 1월')}</dd></div><div><dt>조심할 달</dt><dd>{monthNames(y.worst, '다음 해 1월')}</dd></div></dl>
        <details className="more"><summary>열두 달 모두 보기</summary><Months list={y.months} /><p className="hint">사주의 달은 절기에 바뀌므로 양력 날짜로 표시했습니다. 1월은 다음 해 1월입니다.</p></details>
        <Why><p>{y.why}</p></Why>
      </Card>
      <Card title="풀이의 바탕">
        <details className="more"><summary>내 여덟 글자와 다섯 기운 보기</summary>
          <PillarTable saju={s} /><ElementBars counts={s.counts} />
          <p>균형을 돕는 기운은 {ELEMENT_NAME[s.helpful]}입니다. 가까이하면 좋은 것은 {ELEMENT_TEXT[s.helpful].how}이고, 어울리는 색은 {ELEMENT_TEXT[s.helpful].color}입니다.</p>
        </details>
        <p className="hint">글자를 세우는 법과 해석 방향은 전통 명리를 따르고, 문장과 좋음·조심의 기준은 이 앱이 정했습니다. 타고난 경향을 말할 뿐 정해진 미래가 아닙니다.</p>
      </Card>
      <AiPanel topic="사주팔자" facts={[...sajuFacts(s), ...sajuReadingFacts(x)]} />
      <ShareButton text={[...x.summary.map((l) => `${l.label} ${l.text}`), '', ...x.topics.map((t) => `${t.title}: ${t.head}`)].join('\n')} />
    </Reading>
  );
}
export function SajuPage({ draft, setDraft }: PageProps) {
  const [r, setR] = useState<{ saju: Traced<Saju>; gender: 'male' | 'female' } | null>(null);
  if (!r) return <BirthForm draft={draft} setDraft={setDraft} need={{ time: true, gender: true }} submit="사주 보기" onSubmit={(b) => setR({ saju: computeSaju(b), gender: b.gender })} />;
  return <SajuResult r={r.saju} gender={r.gender} onReset={() => setR(null)} />;
}

export function TodayPage({ draft, setDraft }: PageProps) {
  const [r, setR] = useState<{ saju: Saju; daily: Traced<Daily> } | null>(null);
  if (!r) return <BirthForm draft={draft} setDraft={setDraft} need={{ time: true }} submit="오늘의 운세 보기" onSubmit={(b) => { const saju = computeSaju(b).result; setR({ saju, daily: computeDaily(saju, todayYmd()) }); }} />;
  const d = r.daily.result, t = readDaily(d);
  return (
    <Reading flow={DAILY_FLOW} trace={r.daily.trace} onReset={() => setR(null)}>
      <Card title={`${d.date.month}월 ${d.date.day}일`} className="center">
        <Mood n={d.score} /><p className="big-line">{t.head}</p><p>{t.body}</p>
        <Why><p>오늘은 {gzFull(d.gz)}일이고, 나에게는 {d.god}의 날입니다.</p><p>오늘의 아래 글자와 내가 태어난 날의 아래 글자는 {d.rel === '보통' ? '특별한 관계가 없습니다' : `${d.rel} 관계입니다`}.</p></Why>
      </Card>
      <Card title="분야별로 보기"><Topics list={t.topics} open="money" /></Card>
      <Card title="오늘의 할 일"><dl className="brief"><div><dt>해 볼 일</dt><dd>{t.dos}</dd></div><div><dt>피할 일</dt><dd>{t.dont}</dd></div></dl></Card>
      <AiPanel topic="오늘의 운세" facts={[...sajuFacts(r.saju), `오늘의 일진: ${gzFull(d.gz)}, 나에게 ${d.god}`, `내 일지 ${josa(BRANCHES[branchOf(r.saju.pillars.day)], '과/와')}의 관계: ${d.rel}`, `오늘 전체: ${t.head} ${t.body}`, ...t.topics.map(topicFact)]} />
      <ShareButton text={`오늘의 운세 (${moodWord(d.score)})\n${t.head} ${t.body}\n해 볼 일: ${t.dos}\n피할 일: ${t.dont}`} />
    </Reading>
  );
}
