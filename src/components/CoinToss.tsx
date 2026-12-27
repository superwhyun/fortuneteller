import { useEffect, useRef, useState } from 'react';
import { lineOf, LINE_NAME, tossCoins, type Toss } from '../engine/iching';
import { HexagramArt } from './art';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOLE = 'M50 3a47 47 0 1 0 .1 0ZM38 38V62H62V38Z';
const NTH = ['첫', '두', '세', '네', '다섯', '여섯'];
/** 상평통보. 글자 면은 위, 아래, 오른쪽, 왼쪽 순서로 읽는다 */
const Coin = () => (
  <>
    <svg viewBox="0 0 100 100"><path fillRule="evenodd" d={HOLE} /><circle cx="50" cy="50" r="41" /><path className="sq" d="M34 34H66V66H34Z" />{[['常', 50, 23], ['平', 50, 79], ['通', 79, 51], ['寶', 21, 51]].map(([c, x, y]) => <text key={c} x={x} y={y}>{c}</text>)}</svg>
    <svg viewBox="0 0 100 100" className="bk"><path fillRule="evenodd" d={HOLE} /><circle cx="50" cy="50" r="41" /><path className="sq" d="M34 34H66V66H34Z" /></svg>
  </>
);
const say = (t: Toss) => { const b = t.filter((c) => c === 3).length; return b === 0 ? '셋 다 글자 면' : b === 3 ? '셋 다 뒷면' : `글자 면 ${3 - b}개, 뒷면 ${b}개`; };

/** 동전 세 개를 누르고 흔들다가 놓아서 던진다. 여섯 번 던지면 괘가 된다. 앞뒤는 손을 놓는 순간에 정한다 */
export function CoinToss({ onDone }: { onDone: (t: Toss[]) => void }) {
  const [tosses, setTosses] = useState<Toss[]>([]);
  const [phase, setPhase] = useState<'idle' | 'shake' | 'fly'>('idle');
  const [coins, setCoins] = useState<Toss>([2, 2, 2]);
  const [lie, setLie] = useState([0, 0, 0]);
  // 누름, 놓음, 클릭이 잇달아 와도 한 번만 던지도록 화면보다 먼저 바뀌는 값을 함께 둔다
  const now = useRef(phase), timer = useRef(0), from = useRef([0, 0]), mat = useRef<HTMLButtonElement>(null);
  const to = (p: typeof phase) => { now.current = p; setPhase(p); };
  const shift = (x: number, y: number) => { mat.current?.style.setProperty('--dx', `${x}px`); mat.current?.style.setProperty('--dy', `${y}px`); };
  useEffect(() => () => clearTimeout(timer.current), []);
  const n = tosses.length, full = n === 6, last = tosses[n - 1];

  const hold = () => { if (now.current === 'idle' && !full) to('shake'); };
  const cancel = () => { if (now.current === 'shake') { shift(0, 0); to('idle'); } };
  const toss = () => {
    if (now.current === 'fly' || full) return;
    const t = tossCoins();
    shift(0, 0); setCoins(t); setLie(t.map(() => Math.round(Math.random() * 70 - 35))); to('fly');
    timer.current = window.setTimeout(() => { navigator.vibrate?.(25); setTosses((v) => [...v, t]); to('idle'); }, calm() ? 150 : 1050);
  };
  const rest = () => { const more = Array.from({ length: 6 - n }, () => tossCoins()); setCoins(more[more.length - 1]); setTosses([...tosses, ...more]); };
  const isKey = (e: React.KeyboardEvent) => e.key === ' ' || e.key === 'Enter';

  return (
    <section className="card center toss">
      <p className="ask">{full ? '여섯 줄이 모두 쌓여 괘가 되었습니다.' : <>묻고 싶은 일을 하나만 또렷이 떠올려 주세요.<br />같은 물음은 하루에 한 번이면 충분합니다.</>}</p>
      <HexagramArt lines={tosses.map((t) => lineOf(t) % 2 === 1)} moving={tosses.flatMap((t, i) => (lineOf(t) % 3 === 0 ? [i + 1] : []))} label={`여섯 줄 가운데 ${n}줄을 쌓았습니다`} />
      <button ref={mat} type="button" className={`mat ${phase}`} aria-disabled={full} aria-label={full ? '동전을 모두 던졌습니다' : `동전 던지기, 여섯 번 가운데 ${n + 1}번째`}
        onPointerDown={(e) => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); from.current = [e.clientX, e.clientY]; hold(); }}
        onPointerMove={(e) => { if (now.current !== 'shake') return; const c = (v: number, m: number) => Math.max(-m, Math.min(m, v)); shift(c(e.clientX - from.current[0], 14), c(e.clientY - from.current[1], 24)); }}
        onPointerUp={() => { if (now.current === 'shake') toss(); }} onPointerCancel={cancel} onBlur={cancel} onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => { if (isKey(e)) { e.preventDefault(); if (!e.repeat) hold(); } }} onKeyUp={(e) => { if (isKey(e)) { e.preventDefault(); if (now.current === 'shake') toss(); } }}
        onClick={() => { if (now.current === 'idle') toss(); }}>
        <span className="coins" aria-hidden="true">{coins.map((c, i) => <span key={i} className="drop" style={{ '--i': i, '--z': `${lie[i]}deg`, '--end': c === 3 ? '180deg' : '0deg' } as React.CSSProperties}><span className="coin"><Coin /></span></span>)}</span>
        <span className="cue">{full ? '다 던졌습니다' : phase === 'shake' ? '놓으면 던집니다' : phase === 'fly' ? '\u00a0' : '동전을 누르고 흔들다가 놓으세요'}</span>
      </button>
      <p className="lead" role="status">{last ? <>{say(last)} → {NTH[n - 1]} 번째 줄은 <b>{LINE_NAME[lineOf(last)]}</b> <span>({n} / 6)</span></> : <>여섯 번 던져 아래에서부터 한 줄씩 쌓습니다. <span>(0 / 6)</span></>}</p>
      {full ? <button type="button" className="primary big" onClick={() => onDone(tosses)}>풀이 보기</button> : <button type="button" className="ghost" disabled={phase !== 'idle'} onClick={rest}>{n ? '나머지 한 번에 던지기' : '여섯 번 한꺼번에 던지기'}</button>}
      <p className="hint">글자 면은 음, 뒷면은 양입니다. 셋 가운데 하나만 다르면 그 동전이 줄을 정하고, 셋이 모두 같으면 변하는 줄(붉은색)이 됩니다.</p>
    </section>
  );
}
