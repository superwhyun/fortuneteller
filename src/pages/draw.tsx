import { useRef, useState } from 'react';
import { AiPanel } from '../ai/AiPanel';
import { HexagramArt, TarotArt } from '../components/art';
import { Reading } from '../components/Reading';
import { Why } from '../components/Topics';
import { Card, Segmented, ShareButton } from '../components/ui';
import { GO_WORD, hexName, ICHING } from '../content/iching';
import { cardName, TAROT } from '../content/tarot';
import { TAROT_TOPICS, type TarotTopic } from '../content/tarotTopics';
import { castIching, type Cast } from '../engine/iching';
import { DECK_SIZE, fillPicks, readPicks, shuffleDeck, SPREADS, type DrawnCard, type Spread } from '../engine/tarot';
import type { Traced } from '../engine/trace';
import { ICHING_FLOW, tarotFlow } from '../flow/defs';
import { readIching, type Passage } from '../reading/iching';
import { cardText, sumUp, topicText } from '../reading/tarot';

/** 뒤집힌 78장. 화살표 키로 옮겨 다니고 누르면 고르거나 되돌린다. */
function Deck({ picks, max, onPick }: { picks: number[]; max: number; onPick: (i: number) => void }) {
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const move = (e: React.KeyboardEvent) => {
    const cols = getComputedStyle(box.current!).gridTemplateColumns.split(' ').length;
    const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key];
    if (d === undefined) return;
    e.preventDefault();
    const to = at + d;
    if (to < 0 || to >= DECK_SIZE) return;
    setAt(to); (box.current!.children[to] as HTMLElement).focus();
  };
  return (
    <div className="deck" ref={box} role="group" aria-label="뒤집힌 카드 78장" onKeyDown={move}>
      {Array.from({ length: DECK_SIZE }, (_, i) => {
        const n = picks.indexOf(i) + 1;
        return <button key={i} type="button" className={n ? 'on' : ''} tabIndex={i === at ? 0 : -1} aria-pressed={n > 0} aria-disabled={!n && picks.length >= max} aria-label={`${i + 1}번째 카드${n ? `, ${n}번으로 고름` : ''}`} onFocus={() => setAt(i)} onClick={() => onPick(i)}><span>{n || ''}</span></button>;
      })}
    </div>
  );
}

export function TarotPage() {
  const [spread, setSpread] = useState<Spread>(SPREADS[1]);
  const [deck, setDeck] = useState(() => shuffleDeck());
  const [picks, setPicks] = useState<number[]>([]);
  const [r, setR] = useState<Traced<DrawnCard[]> | null>(null);
  const [topic, setTopic] = useState<TarotTopic>('all');
  const pickTopic = <Segmented label="궁금한 주제" value={topic} options={TAROT_TOPICS.map(([k, n]) => [k, n])} onChange={setTopic} />;
  const max = spread.places.length, left = max - picks.length;
  const again = () => { setDeck(shuffleDeck()); setPicks([]); setR(null); };
  const toggle = (i: number) => setPicks((v) => (v.includes(i) ? v.filter((x) => x !== i) : v.length < max ? [...v, i] : v));
  if (!r) return (
    <section className="card center pickcard">
      <div className="field wide"><span>궁금한 주제</span>{pickTopic}</div>
      <div className="spreads" role="radiogroup" aria-label="카드 놓는 방법">
        {SPREADS.map((s) => <label key={s.id} className={s === spread ? 'on' : ''}><input type="radio" name="spread" checked={s === spread} onChange={() => { setSpread(s); setPicks((p) => p.slice(0, s.places.length)); }} /><b>{s.name} <small>{s.places.length}장</small></b><span>{s.use}</span></label>)}
      </div>
      <p>{spread.id === 'choice' ? 'A와 B를 마음속으로 정한 뒤' : '궁금한 것을 떠올리며'} 끌리는 카드를 골라 주세요.</p>
      <p className="lead" role="status">{left ? <><b>{picks.length + 1}. {spread.places[picks.length].name}</b> {spread.places[picks.length].ask} ({picks.length} / {max})</> : '다 골랐습니다. 다시 누르면 되돌릴 수 있습니다.'}</p>
      <Deck picks={picks} max={max} onPick={toggle} />
      <button type="button" className="primary big" disabled={left > 0} onClick={() => setR(readPicks(deck, picks, cardName, spread))}>{left ? `${left}장 더 고르세요` : '카드 뒤집기'}</button>
      <div className="row mid"><button type="button" className="ghost" disabled={!left} onClick={() => setPicks((p) => fillPicks(p, max))}>{picks.length ? '나머지 대신 골라 주기' : '대신 골라 주기'}</button><button type="button" className="ghost" onClick={again}>다시 섞기</button></div>
    </section>
  );
  const cards = r.result.map((d, i) => ({ ...d, card: TAROT[d.id], ...spread.places[i], no: i + 1 }));
  const text = (c: (typeof cards)[number]) => [topicText(c, topic), cardText(c)].filter(Boolean).join(' ');
  const sum = sumUp(r.result, spread, topic), topicName = TAROT_TOPICS.find(([k]) => k === topic)![1];
  return (
    <Reading flow={tarotFlow(spread.places)} trace={r.trace} onReset={again} resetLabel="다시 뽑기">
      <div className={`layout c${spread.cols} sp-${spread.id}`}>{cards.map((c) => <figure key={c.id} style={{ gridColumn: c.at[0], gridRow: c.at[1] }}><figcaption>{max > 1 && <b>{c.no}</b>} {c.name}</figcaption><TarotArt card={c.card} reversed={c.reversed} /></figure>)}</div>
      <Card title="카드가 말하는 결론">{pickTopic}<p className="big-line">{sum.head}</p>{sum.body.map((b) => <p key={b}>{b}</p>)}<p className="todo"><b>해 볼 일</b> {sum.todo}</p><p className="hint">이 결론과 해 볼 일은 책에 없는 내용으로, 뽑힌 카드들의 좋고 나쁨을 앱이 정리한 것입니다.</p></Card>
      {cards.map((c) => <Card key={c.id} title={<>{max > 1 && `${c.no}. `}{c.name} <small>{c.ask}</small></>}><p className="lead">{c.card.name} {c.reversed ? '역방향' : `정방향 · ${c.card.keyword}`}</p>{topic !== 'all' && <p><b>{topicText(c, topic)}</b></p>}<p>{cardText(c)}</p></Card>)}
      <p className="hint center">카드의 뜻은 이 그림 체계를 만든 웨이트의 책(1910년)을 쉬운 말로 옮긴 것입니다.{topic !== 'all' && ` 굵은 글씨의 ${topicName} 풀이는 그 뜻을 앱이 ${topicName}에 맞춰 풀어 쓴 것입니다.`}</p>
      {spread.id === 'choice' && <p className="hint center">AI에게 물어볼 때 A와 B가 무엇인지 적으면 더 알맞은 풀이를 받습니다.</p>}
      <AiPanel topic={`타로 ${spread.name}, 주제 ${topicName}`} facts={[`전체 결론: ${sum.head} ${sum.body.join(' ')}`, ...cards.map((c) => `${c.no}. ${c.name}(${c.ask}): ${c.card.name} ${c.reversed ? '역방향' : `정방향 (${c.card.keyword})`} - ${text(c)}`)]} />
      <ShareButton text={`타로 ${spread.name} (${topicName})\n${sum.head}\n\n${cards.map((c) => `${c.name}: ${c.card.name}${c.reversed ? ' (역방향)' : ''}\n${text(c)}`).join('\n\n')}`} />
    </Reading>
  );
}

export function IchingPage() {
  const [r, setR] = useState<Traced<Cast> | null>(null);
  if (!r) return <Card className="center"><p>묻고 싶은 일을 하나만 또렷이 떠올려 주세요.<br />같은 물음은 하루에 한 번이면 충분합니다.</p><button type="button" className="primary big" onClick={() => setR(castIching(hexName))}>동전 던지기</button></Card>;
  const c = r.result, a = ICHING[c.no - 1], b = c.changedNo ? ICHING[c.changedNo - 1] : null, x = readIching(c);
  const verse = (p: Passage) => <><p className="verse" lang="zh-Hant">{p.hanja}</p><p>{p.text}</p></>;
  return (
    <Reading flow={ICHING_FLOW} trace={r.trace} onReset={() => setR(null)} resetLabel="다시 던지기">
      <div className={`spread ${b ? 'n2' : 'n1'}`}><figure><figcaption>지금</figcaption><HexagramArt lines={c.lines} moving={c.moving} label={`${a.name}괘`} /><p>{hexName(c.no)}</p></figure>{b && <figure><figcaption>나아갈 쪽</figcaption><HexagramArt lines={c.changedLines} label={`${b.name}괘`} /><p>{hexName(b.no)}</p></figure>}</div>
      <Card title="물음에 대한 답" className="center"><p className="big-line">{GO_WORD[x.main.go]}</p><p>{x.answer}</p><p className="todo left"><b>해 볼 일</b> {x.todo}</p><p className="hint">큰 글씨의 답과 해 볼 일은 아래 원문의 뜻을 보고 앱이 정리한 것입니다.</p><Why><p>{x.rule} 송나라 학자 주희가 정리한 방법입니다.</p></Why></Card>
      <Card title={x.main.title}>{verse(x.main)}</Card>
      {x.sub && <Card title={x.sub.title}>{verse(x.sub)}</Card>}
      <Card title={<>{hexName(a.no)} <small>{a.mean}</small></>}>{x.main.hanja !== a.judgment && verse({ title: '', hanja: a.judgment, text: a.text, go: a.go })}<p className="verse" lang="zh-Hant">{a.imageHanja}</p><p>{a.image}</p><p className="hint">한문은 주역의 원문이고, 아래 글은 그 뜻을 쉬운 말로 옮긴 것입니다.</p></Card>
      <AiPanel topic="주역점" facts={[`답: ${GO_WORD[x.main.go]}`, `읽는 법: ${x.rule}`, `${x.main.title}: ${x.main.hanja} (${x.main.text})`, ...(x.sub ? [`${x.sub.title}: ${x.sub.hanja} (${x.sub.text})`] : []), `지금 괘: ${hexName(a.no)} ${a.mean} - ${a.text}`, ...(b ? [`바뀐 괘: ${hexName(b.no)} ${b.mean} - ${b.text}`] : [])]} />
      <ShareButton text={`${GO_WORD[x.main.go]}\n\n${x.main.title}\n${x.main.hanja}\n${x.main.text}`} />
    </Reading>
  );
}
