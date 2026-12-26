import * as C from '../content/reading';
import { DAY_MASTER, ELEMENT_TEXT } from '../content/saju';
import { ELEMENTS, ELEMENT_NAME, gzFull, josa, stemOf, STEMS, yearGz, type BranchRel } from '../engine/ganji';
import { analyze, fitOf, goodElements, yearMonths, type Fit, type Group, type Insight, type LuckFit, type MonthFit, type StageKey } from '../engine/insight';
import { BODY_SOURCE, GROUP_SOURCE, STAGE_SOURCE, STEM_SOURCE } from '../content/source';
import type { Saju } from '../engine/saju';
import { LEVEL_WORD, type Topic } from './types';

export interface StageReading { key: StageKey; name: string; ages: string; level: number; now: boolean; head: string; body: string[]; why: string }
export interface LuckReading { age: number; gz: number; level: number; now: boolean; head: string; body: string; why: string }
export interface MonthReading { month: number; from: string; level: number; text: string }
export interface YearReading { year: number; level: number; head: string; body: string; topics: Topic[]; months: MonthReading[]; best: number[]; worst: number[]; why: string }
export interface SajuReading { age: number; summary: { label: string; text: string }[]; person: Topic; topics: Topic[]; stages: StageReading[]; lucks: LuckReading[]; year: YearReading }

const GROUP_MEAN: Record<Group, string> = { 비겁: '나와 같은 편', 식상: '표현과 재능', 재성: '돈과 현실', 관성: '책임과 직장', 인성: '배움과 도움' };
const HAP: BranchRel[] = ['육합', '삼합'];
const linkOf = (r: BranchRel) => (r === '충' ? '충' : HAP.includes(r) ? '합' : null);
const bandOf = (age: number) => (age < 20 ? 0 : age < 35 ? 1 : age < 50 ? 2 : age < 65 ? 3 : 4);
const side = (f: Fit) => (f.good ? 0 : 1);
const theme = (f: Fit) => C.THEME[f.god].name[side(f)];
const yearTheme = (f: Fit) => theme(f).replace(/시기$/, '해');
/** 한 해의 기운이 분야마다 다르게 닿는 정도. 문구의 방향(좋음, 조심)과 어긋나지 않게 묶는다 */
function topicLevel(f: Fit, key: string, star: Group): number {
  const add = key === 'money' ? { 재성: 1, 비겁: -1 }[f.group as string] : key === 'work' ? { 관성: 1, 비겁: -1 }[f.group as string] : key === 'love' ? (f.group === star ? 1 : f.group === '비겁' ? -1 : 0) : 0;
  const n = f.level + (add ?? 0);
  return f.good ? Math.min(5, Math.max(3, n)) : Math.min(3, Math.max(1, n));
}

function person(s: Saju, x: Insight): Topic {
  const me = stemOf(s.pillars.day), p = C.PERSON[me];
  return {
    key: 'person', title: '타고난 성격', head: `${p.head}입니다.`,
    body: [p.body, C.OUTSIDE[x.monthGroup], C.POWER[s.strong ? 'strong' : 'weak'], `강점: ${p.plus}`, `약점: ${p.minus}`],
    why: [
      `태어난 날의 글자가 ${STEMS[me]}입니다. 옛사람들은 이 글자를 '${DAY_MASTER[me].title}'에 빗대었습니다.`,
      STEM_SOURCE[me],
      `밖에서의 모습은 태어난 달의 글자(${s.gods.month!.branch}: ${GROUP_MEAN[x.monthGroup]})로 보았습니다.`,
      `나를 돕는 기운이 ${Math.round(s.support * 100)}%라 기운이 ${s.strong ? '강한' : '여린'} 편으로 보았습니다.`,
    ],
  };
}

function topics(s: Saju, x: Insight, age: number): Topic[] {
  const power = s.strong ? 'strong' : 'weak', a = x.amount, me = stemOf(s.pillars.day);
  const n = (g: Group, name: string) => `나를 뺀 ${x.total}글자 가운데 ${name} 뜻하는 글자(${g})가 ${x.count[g] ? `${x.count[g]}개입니다.` : '없습니다.'}`;
  const pow = `나를 돕는 기운은 ${Math.round(s.support * 100)}%로 ${s.strong ? '강한' : '여린'} 편입니다${Math.abs(s.support - 0.5) < 0.08 ? '. 다만 절반에 가까워 반대쪽 성향도 함께 있습니다' : ''}.`;
  const love = C.LOVE[a[x.star]][power], money = C.MONEY[a.재성][power], work = C.WORK[x.main][power];
  const people = C.PEOPLE[a.비겁][a.식상 === 'none' ? 'quiet' : 'open'];
  const dayBranch = [x.links.monthDay, ...(x.links.dayHour ? [x.links.dayHour] : [])];
  const link = dayBranch.includes('충') ? '충' : dayBranch.some((r) => HAP.includes(r)) ? '합' : '없음';
  const chars = x.total + 1, max = Math.max(...ELEMENTS.map((e) => s.counts[e]));
  const most = max / chars >= 0.375 ? ELEMENTS.find((e) => s.counts[e] === max) : undefined, none = ELEMENTS.find((e) => s.counts[e] === 0);
  const health = most ? C.HEALTH_MANY[most] : none ? C.HEALTH_NONE[none] : C.HEALTH_EVEN;
  return [
    {
      key: 'love', title: '연애와 결혼', head: love.head, body: [...(age < 20 ? ['아직 어리니 앞으로의 성향으로 봐 주세요.'] : []), love.body, C.PERSON[me].love, `끌리는 짝: ${C.PARTNER[x.partnerGod]}`, C.PARTNER_LINK[link]], care: love.care, todo: love.todo,
      why: [n(x.star, '배우자를'), STAGE_SOURCE.middle, '전통 명리에서는 남성은 재성, 여성은 관성을 배우자의 글자로 봅니다.', `짝의 모습은 태어난 날의 아래 글자(${x.partnerGod})로 보았습니다.`, ...(link === '없음' ? [] : [`그 글자가 옆 기둥과 ${link === '충' ? '부딪칩니다(충)' : '짝을 이룹니다(합)'}.`]), pow],
    },
    {
      key: 'money', title: '재물', head: money.head, body: [money.body, C.MONEY_KIND[x.wealth], ...(a.식상 !== 'none' && a.재성 !== 'none' ? [C.MONEY_SKILL] : []), ...(a.비겁 === 'many' ? [C.MONEY_PEOPLE] : [])].filter(Boolean), care: money.care, todo: money.todo,
      why: [n('재성', '재물을'), pow, GROUP_SOURCE.재성, ...(a.식상 !== 'none' && a.재성 !== 'none' ? ['재능을 뜻하는 글자(식상)가 재물 글자로 이어집니다.'] : []), ...(a.비겁 === 'many' ? [`재물을 나눠 갖는 글자(비겁)도 ${x.count.비겁}개로 많습니다.`] : [])],
    },
    {
      key: 'work', title: '일과 직업', head: work.head, body: [work.body, C.WORK_RULE[a.관성]], care: work.care, todo: work.todo,
      why: [`태어난 달에 무게를 두어 보면 ${josa(GROUP_MEAN[x.main], '을/를')} 뜻하는 글자(${x.main})가 가장 셉니다.`, n('관성', '직장과 책임을'), pow, GROUP_SOURCE[x.main]],
    },
    {
      key: 'people', title: '인간관계', head: people.head, body: [people.body, C.PERSON[me].talk, C.PEOPLE_HELP[a.인성]], care: people.care, todo: people.todo,
      why: [`나를 뺀 ${x.total}글자 가운데 친구와 동료를 뜻하는 글자(비겁)는 ${x.count.비겁}개, 표현을 뜻하는 글자(식상)는 ${x.count.식상}개, 돕는 사람을 뜻하는 글자(인성)는 ${x.count.인성}개입니다.`, GROUP_SOURCE.비겁],
    },
    {
      key: 'health', title: '건강 습관', head: health.head, body: [health.body, ...(most && none ? [C.HEALTH_NONE[none].body] : []), `균형을 돕는 습관: ${ELEMENT_TEXT[s.helpful].how}`, '사주로 병을 알 수는 없습니다. 불편한 곳이 있으면 병원에서 확인하세요.'], care: health.care, todo: health.todo,
      why: [most ? `다섯 기운 가운데 ${josa(ELEMENT_NAME[most], '이/가')} ${max}개로 가장 많습니다.` : none ? `다섯 기운 가운데 ${josa(ELEMENT_NAME[none], '이/가')} 없습니다.` : '다섯 기운이 모두 들어 있고 크게 치우치지 않았습니다.', `균형에 도움이 되는 기운은 ${ELEMENT_NAME[s.helpful]}입니다.`, BODY_SOURCE],
    },
  ];
}

function stages(x: Insight, age: number): StageReading[] {
  return x.stages.map((t) => {
    const luckList = t.lucks.map((l) => `${l.age}세 ${gzFull(l.gz)}`).join(', ');
    const main = t.group ? C.STAGE[t.key][t.group] : null;
    const link = Object.entries(C.STAGE_LINK).flatMap(([k, v]) => { const r = x.links[k as keyof Insight['links']], y = r && linkOf(r); return v.at === t.key && y ? [v[y]] : []; });
    const level = C.lv3(t.level);
    return {
      key: t.key, name: C.STAGE_NAME[t.key], ages: t.key === 'early' ? '20세 전' : t.key === 'late' ? '60세 뒤' : `${t.from}~${t.to}세`, level: t.level, now: age >= t.from && (age <= t.to || t.key === 'late'),
      head: main ? `${main.head}.` : ['힘을 아끼며 단순하게 지내는 편이 좋습니다.', '큰 기복 없이 지내는 말년입니다.', '뒤로 갈수록 편안해지는 말년입니다.'][level],
      body: [...(main ? [main.body] : [C.STAGE_NO_HOUR]), C.STAGE_LEVEL[t.key][level], ...link],
      why: `${STAGE_SOURCE[t.key]} ${t.group ? `${({ year: '태어난 해', month: '태어난 달', day: '태어난 날', hour: '태어난 시간' })[t.pillar]}의 아래 글자가 ${josa(GROUP_MEAN[t.group], '을/를')} 뜻합니다(${t.group}). ` : ''}${luckList ? `겹치는 10년 대운은 ${luckList}입니다.` : '겹치는 대운이 없어 보통으로 보았습니다.'}`,
    };
  });
}

const luckWhy = (s: Saju, f: Fit) => `${gzFull(f.gz)}은 나에게 ${f.god}입니다. 내 사주에 도움이 되는 기운은 ${goodElements(s).join(', ')}이고, 내 생활 자리와는 ${f.rel === '보통' ? '특별한 관계가 없습니다' : `${f.rel} 관계입니다`}.`;

function lucks(s: Saju, list: LuckFit[], now?: LuckFit): LuckReading[] {
  let before = '';
  return list.map((l) => {
    const f = l.fit, main = C.LUCK[f.group][bandOf(l.age + 5)][side(f)], later = f.branchGroup !== f.group ? [C.LUCK_LATER[f.branchGroup]] : [];
    // 이웃한 대운은 같은 묶음일 때가 많아, 같은 글이 이어지면 줄여 쓴다
    const body = [main === before ? '앞의 10년과 비슷한 흐름이 이어집니다.' : main, C.THEME[f.god].more[side(f)], ...later].join(' ');
    before = main;
    return { age: l.age, gz: l.gz, level: f.level, now: l === now, head: theme(f), body, why: luckWhy(s, f) };
  });
}

function yearReading(s: Saju, x: Insight, year: number, age: number): YearReading {
  const f = fitOf(s, yearGz(year)), i = side(f), g = f.group;
  const t = (key: string, title: string, text: string, extra: string[] = []): Topic => { const [head, ...rest] = text.split(/(?<=\.) /); return { key, title, level: topicLevel(f, key, x.star), head, body: [...(rest.length ? [rest.join(' ')] : []), ...extra] }; };
  const list = age < 20
    ? [t('study', '공부', C.YEAR_STUDY[g][i]), t('friend', '친구', C.YEAR_FRIEND[g][i])]
    : [t('love', '연애와 결혼', C.YEAR_LOVE[g][i], g === x.star ? [C.YEAR_STAR[i]] : []), t('money', '돈', C.YEAR_MONEY[g][i]), t('work', '일', C.YEAR_WORK[g][i])];
  const months = yearMonths(s, year);
  const pick = (ok: (m: MonthFit) => boolean, dir: 1 | -1) => months.filter(ok).sort((a, b) => (a.level - b.level) * dir).slice(0, 3).sort((a, b) => months.indexOf(a) - months.indexOf(b)).map((m) => m.month);
  return {
    year, level: f.level, head: `${yearTheme(f)}입니다.`, body: `${C.TEN_LEVEL[C.lv3(f.level)]} ${C.YEAR_REL[f.rel]}`, topics: list,
    months: months.map((m) => ({ month: m.month, from: `${m.from.month}/${m.from.day}`, level: m.level, text: [C.MONTH[m.god][side(m)], C.MONTH_REL[m.rel]].filter(Boolean).join(' ') })),
    best: pick((m) => m.level >= 4, -1), worst: pick((m) => m.level <= 2, 1), why: luckWhy(s, f),
  };
}

/** year: 지금의 사주 연도, view: 자세히 볼 해 */
export function readSaju(s: Saju, gender: 'male' | 'female', year: number, view = year): SajuReading {
  const x = analyze(s, gender), age = year - s.solar.year + 1; // 대운은 세는나이로 센다
  const now = x.lucks.find((l) => l.age <= age && age < l.age + 10);
  const y = yearReading(s, x, view, view - s.solar.year + 1), me = stemOf(s.pillars.day);
  return {
    age, person: person(s, x), topics: topics(s, x, age), stages: stages(x, age), lucks: lucks(s, x.lucks, now), year: y,
    summary: [
      { label: '나는', text: `${C.PERSON[me].head}입니다.` },
      { label: '지금은', text: now ? `${theme(now.fit)}입니다. ${C.TEN_LEVEL[C.lv3(now.fit.level)]}` : age < x.lucks[0].age ? `아직 첫 10년 흐름이 시작되기 전입니다. ${x.lucks[0].age}세부터 큰 흐름이 나타납니다.` : '아흔 해가 넘는 큰 흐름을 모두 지나왔습니다. 하루하루 편안하게 지내는 것이 가장 좋습니다.' },
      { label: `${view}년은`, text: `${y.head} ${C.TEN_LEVEL[C.lv3(y.level)]}` },
    ],
  };
}

/** AI에 넘기는 풀이. 이름과 생년월일은 넣지 않는다 */
export function sajuReadingFacts(r: SajuReading): string[] {
  const now = r.lucks.find((l) => l.now);
  return [
    ...r.summary.map((x) => `${x.label} ${x.text}`),
    ...r.topics.map((t) => `${t.title}: ${t.head} 조심할 점: ${t.care}`),
    ...r.stages.map((t) => `${t.name}(${t.ages}, ${LEVEL_WORD[t.level]}): ${t.head}`),
    ...(now ? [`지금 10년(${LEVEL_WORD[now.level]}): ${now.body}`] : []),
    ...r.year.topics.map((t) => `${r.year.year}년 ${t.title}(${LEVEL_WORD[t.level!]}): ${t.head}`),
    `${r.year.year}년 좋은 달: ${r.year.best.map((m) => (m === 1 ? '다음 해 1월' : `${m}월`)).join(', ') || '두드러진 달 없음'}, 조심할 달: ${r.year.worst.map((m) => (m === 1 ? '다음 해 1월' : `${m}월`)).join(', ') || '두드러진 달 없음'}`,
  ];
}
