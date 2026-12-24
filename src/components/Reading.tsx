import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { TraceStep } from '../engine/trace';
import type { FlowNode } from '../flow/defs';
import { FlowPlayer } from '../flow/FlowPlayer';

/** 계산 과정을 먼저 보여 주고, 끝나면 결과를 연다 */
export function Reading({ flow, trace, onReset, resetLabel = '다시 입력', children }: { flow: FlowNode[]; trace: TraceStep[]; onReset: () => void; resetLabel?: string; children: ReactNode }) {
  const [stage, setStage] = useState<'flow' | 'result' | 'replay'>('flow');
  const done = useCallback(() => setStage('result'), []);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => { top.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); }, [stage]);
  return (
    <div ref={top} tabIndex={-1} className="reading">
      {stage !== 'result' && <FlowPlayer flow={flow} trace={trace} onDone={done} doneLabel={stage === 'replay' ? '결과로 돌아가기' : '바로 결과 보기'} />}
      <div hidden={stage !== 'result'} className="stack">
        {stage !== 'flow' && children}
        <div className="row again">
          <button type="button" onClick={() => setStage('replay')}>계산 과정 다시 보기</button>
          <button type="button" onClick={onReset}>{resetLabel}</button>
        </div>
      </div>
    </div>
  );
}
