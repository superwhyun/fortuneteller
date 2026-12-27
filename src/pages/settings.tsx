import { useEffect, useRef, useState } from 'react';
import { AiFields, say, useAiConfig } from '../ai/AiSettings';

/** 메뉴와 링크가 없는 AI 설정(#/settings). 집 안 서버에서만 열린다. 고른 값은 모든 운세의 AI 풀이에 쓰인다. */
export function SettingsPage() {
  const [state, setState] = useState<{ kind: 'idle' | 'busy' | 'ok' | 'fail'; text: string }>({ kind: 'idle', text: '' });
  const ctl = useRef<AbortController | null>(null);
  const reset = () => { ctl.current?.abort(); setState({ kind: 'idle', text: '' }); };
  const ai = useAiConfig(reset);
  useEffect(() => () => ctl.current?.abort(), []);
  const busy = state.kind === 'busy';
  const test = async () => {
    const c = new AbortController(); ctl.current = c;
    let got = false;
    setState({ kind: 'busy', text: '' });
    // 첫 글자가 오면 연결된 것이므로 바로 멈춰 요금을 줄인다
    const hit = () => { if (got || c.signal.aborted) return; got = true; setState({ kind: 'ok', text: '연결되었습니다. 이제 운세 결과에서 바로 물어볼 수 있습니다.' }); c.abort(); };
    try { await ai.send({ topic: '연결 확인', facts: ['연결을 시험하는 중입니다'], question: '"네" 한 글자로만 답해 주세요.' }, hit, c.signal); if (!got && !c.signal.aborted) setState({ kind: 'fail', text: '빈 답이 왔습니다. 다른 모델을 골라 보세요.' }); }
    catch (e) { if (!got && !c.signal.aborted) setState({ kind: 'fail', text: say(e) }); }
  };
  return (
    <section className="card ai">
      <p>여기서 고른 AI가 모든 운세의 "AI에게 더 물어보기"에 쓰입니다. 고르면 바로 저장됩니다.</p>
      <AiFields ai={ai} disabled={busy} />
      {ai.set.provider !== 'free' && <div className="row">
        {busy ? <button type="button" onClick={reset}>중단</button> : <button type="button" className="primary" onClick={test}>연결 확인</button>}
        {ai.key && !busy && <button type="button" className="ghost" onClick={ai.clearKey}>키 지우기</button>}
      </div>}
      <p className="hint" role="status">{ai.set.provider === 'free' ? '따로 넣을 것이 없습니다. 운세 결과에서 바로 물어보세요.' : busy ? '모델의 답을 기다리고 있습니다…' : state.kind === 'ok' ? state.text : '연결 확인은 짧은 질문을 한 번 보냅니다. 유료 서비스는 요금이 조금 들 수 있습니다.'}</p>
      {state.kind === 'fail' && <p className="error" role="alert">{state.text}</p>}
    </section>
  );
}
