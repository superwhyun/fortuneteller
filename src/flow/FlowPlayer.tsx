import { useEffect, useRef, useState } from 'react';
import type { TraceStep, TraceTable } from '../engine/trace';
import type { FlowNode } from './defs';

const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const KIND = { start: '시작', step: '계산', table: '표 찾기', decision: '갈림길', end: '결과' } as const;

function Table({ t }: { t: TraceTable }) {
  return (
    <figure className={`ftable${t.columns >= 6 ? ' tight' : ''}`}>
      <figcaption>{t.caption}</figcaption>
      <div style={{ gridTemplateColumns: `repeat(${t.columns}, 1fr)` }}>
        {t.cells.map((c, i) => c.label ? <span key={i} className={c.hit ? 'hit' : ''}><b>{c.label}</b>{c.value}</span> : <i key={i} />)}
      </div>
    </figure>
  );
}

function Node({ node, step, state, selected, onSelect }: { node: FlowNode; step: TraceStep; state: 'idle' | 'active' | 'done'; selected: boolean; onSelect: () => void }) {
  const shown = state !== 'idle';
  const label = `${node.title}${shown ? `, 결과 ${step.out}` : ''}`;
  const cls = `fnode ${node.kind} ${state}${selected ? ' selected' : ''}`;
  if (node.kind !== 'decision') return (
    <button type="button" className={cls} disabled={!shown} onClick={onSelect} aria-label={label} aria-current={state === 'active' ? 'step' : undefined}>
      <span>{node.title}</span>{shown && <strong>{step.out}</strong>}
    </button>
  );
  const pick = shown ? (step.yes ? 'yes' : 'no') : '';
  // 고른 길을 나중에 그려야 겹치는 가운데 선이 끊기지 않는다
  const ways = pick === 'no' ? ['y', 'n'] : ['n', 'y'];
  return (
    <div className={`fork ${pick}`}>
      <button type="button" className={cls} disabled={!shown} onClick={onSelect} aria-label={label} aria-current={state === 'active' ? 'step' : undefined}>
        <svg viewBox="0 0 240 84" preserveAspectRatio="none" aria-hidden="true"><path d="M120 2 238 42 120 82 2 42Z" /></svg>
        <span>{node.title}</span>
      </button>
      <svg className="split" viewBox="0 0 200 26" preserveAspectRatio="none" aria-hidden="true">{ways.map((w) => <path key={w} className={w} d={w === 'n' ? 'M100 0V8H50V26' : 'M100 0V8H150V26'} />)}</svg>
      <div className="ways">
        <div className="way n"><small>아니요</small>{node.no}</div>
        <div className="way y"><small>예</small>{node.yes}</div>
      </div>
      <svg className="split" viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden="true">{ways.map((w) => <path key={w} className={w} d={w === 'n' ? 'M50 0V12H100V20' : 'M150 0V12H100V20'} />)}</svg>
    </div>
  );
}

/** 계산 기록을 순서도 위에서 한 단계씩 재생한다 */
export function FlowPlayer({ flow, trace, onDone, doneLabel = '결과 보기', from = 0 }: { from?: number; flow: FlowNode[]; trace: TraceStep[]; onDone: () => void; doneLabel?: string }) {
  const still = useRef(reducedMotion()).current;
  const last = flow.length - 1;
  const [cur, setCur] = useState(from);
  const [playing, setPlaying] = useState(!still);
  const [speed, setSpeed] = useState(1);
  const [picked, setPicked] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null), detail = useRef<HTMLDivElement>(null);
  const view = picked ?? cur;
  const step = trace[view], node = flow[view];
  const finished = cur === last;

  useEffect(() => {
    if (!playing) return;
    const wait = (1100 + trace[cur].lines.length * 420 + (trace[cur].table ? 1800 : 0)) / speed;
    const id = setTimeout(() => { if (cur < last) { setCur(cur + 1); setPicked(null); } else { setPlaying(false); onDone(); } }, wait);
    return () => clearTimeout(id);
  }, [playing, cur, speed, last, trace, onDone]);

  useEffect(() => {
    const el = box.current, target = el?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!el || !target) return;
    const top = target.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
    el.scrollTo({ top: top - el.clientHeight / 2 + target.offsetHeight / 2, behavior: still ? 'auto' : 'smooth' });
  }, [cur, still]);

  // 작은 화면에서는 설명이 나온 뒤 표와 나온 값이 보이도록 설명 칸을 내린다
  useEffect(() => {
    if (still) return;
    const id = setTimeout(() => detail.current?.scrollTo({ top: detail.current.scrollHeight, behavior: 'smooth' }), (500 + trace[view].lines.length * 420) / speed);
    return () => clearTimeout(id);
  }, [view, speed, still, trace]);

  const go = (i: number) => { setPlaying(false); setPicked(null); setCur(Math.max(0, Math.min(last, i))); };

  return (
    <section className={`flow${still ? ' still' : ''}`} style={{ '--sp': speed } as React.CSSProperties} aria-label="계산 과정">
      <div className="fchart" ref={box} tabIndex={0} role="group" aria-label="순서도">
        {flow.map((f, i) => {
          const state = i < cur ? 'done' : i === cur ? 'active' : 'idle';
          return (
            <div className="frow" key={f.id}>
              {i > 0 && <div className={`fline ${i <= cur ? 'on' : ''}`} aria-hidden="true" />}
              <Node node={f} step={trace[i]} state={state} selected={i === view} onSelect={() => { setPlaying(false); setPicked(i); }} />
            </div>
          );
        })}
      </div>
      <div className="fside">
        <div className="fdetail" key={view} ref={detail} tabIndex={0} role="group" aria-label="이 단계 설명">
          <p className="fkind">{view + 1} / {flow.length} · {KIND[node.kind]}</p>
          <h3>{node.title}</h3>
          <p className="fdesc">{node.desc}</p>
          <ol className="flines">{step.lines.map((l, i) => <li key={i} style={{ '--i': i } as React.CSSProperties}>{l}</li>)}</ol>
          {step.table && <Table t={step.table} />}
          <p className="fout" style={{ '--i': step.lines.length } as React.CSSProperties}>{step.out}</p>
        </div>
        <div className="fctl">
          <button type="button" onClick={() => go(cur - 1)} disabled={cur === 0}>이전</button>
          {finished && !playing
            ? <button type="button" onClick={() => { setCur(0); setPicked(null); setPlaying(!still); }}>처음부터</button>
            : <button type="button" onClick={() => { setPicked(null); setPlaying(!playing); }}>{playing ? '멈춤' : '재생'}</button>}
          <button type="button" onClick={() => go(cur + 1)} disabled={finished}>다음</button>
          <button type="button" onClick={() => setSpeed(speed === 1 ? 2 : speed === 2 ? 4 : 1)} aria-label={`재생 속도 ${speed}배`}>{speed}배속</button>
          <button type="button" className="primary" onClick={onDone}>{doneLabel}</button>
        </div>
      </div>
    </section>
  );
}
