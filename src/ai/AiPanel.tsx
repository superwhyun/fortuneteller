import { useEffect, useRef, useState } from 'react';
import { copyText } from '../components/ui';
import { freeStatus, type FreeStatus } from './free';
import { buildCopyText, buildUserText } from './prompt';
import { ask, currentAi, loadSettings, resolve } from './providers';
import { AiError } from './types';

export function AiPanel({ topic, facts }: { topic: string; facts: string[] }) {
  const [question, setQuestion] = useState('');
  const [copied, setCopied] = useState<'' | 'ok' | 'fail'>('');
  const [name, setName] = useState(currentAi);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [free, setFree] = useState<FreeStatus | null | undefined>(undefined);
  const isFree = loadSettings().provider === 'free';
  const ctl = useRef<AbortController | null>(null);
  useEffect(() => () => ctl.current?.abort(), []);

  // 설정에 다녀오면 바뀐 AI를 보여 준다
  useEffect(() => { const f = () => { setName(currentAi()); setError(''); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  // 무료 AI를 쓸 때만 오늘 남은 횟수를 물어본다
  useEffect(() => { if (!isFree || busy) return; let on = true; void freeStatus().then((s) => { if (on) setFree(s); }); return () => { on = false; }; }, [isFree, busy]);
  const input = { topic, facts, question };
  const run = async () => {
    setAnswer(''); setError(''); setBusy(true);
    const c = new AbortController(); ctl.current = c;
    try { const to = await resolve(c.signal); await ask(input, to.settings, to.key, to.model, (d) => { if (!c.signal.aborted) setAnswer((a) => a + d); }, c.signal); }
    catch (e) { if (!c.signal.aborted) setError(e instanceof AiError ? e.message : '알 수 없는 문제가 생겼습니다. 다시 시도해 주세요.'); }
    finally { if (ctl.current === c) setBusy(false); }
  };

  return (
    <section className="card ai">
      <h2>AI에게 더 물어보기 <small>선택</small></h2>
      <p>위 결과를 근거로 내 고민에 맞춘 풀이를 받을 수 있습니다.</p>
      <label className="field"><span>고민이나 궁금한 점</span>
        <textarea rows={3} value={question} maxLength={1000} placeholder="예: 이직을 고민하고 있어요. 올해 움직여도 괜찮을까요?" onChange={(e) => { setQuestion(e.target.value); setCopied(''); }} />
      </label>
      <div className="row">
        {busy ? <button type="button" onClick={() => { ctl.current?.abort(); setBusy(false); }}>중단</button> : <button type="button" className="primary" onClick={run}>AI 풀이 받기</button>}
        <button type="button" className="ghost" onClick={async () => setCopied(await copyText(buildCopyText(input)) ? 'ok' : 'fail')}>{copied === 'ok' ? '복사했습니다' : '질문 복사'}</button>
      </div>
      <p className="hint" role="status">{copied === 'ok' ? '쓰시는 AI 채팅에 붙여넣으면 됩니다.' : copied === 'fail' ? '복사가 막혀 있습니다. 아래 "보내는 내용"을 직접 선택해 복사해 주세요.' : <>답하는 AI: {name}{isFree && free ? `, 오늘 ${free.left}번 남음` : ''}{isFree && free === null ? ' - 지금은 쓸 수 없습니다' : ''} (<a href="#/settings">AI 설정</a>에서 변경)</>}</p>
      {isFree && <p className="hint">질문은 이 사이트의 서버와 OpenRouter를 거쳐 DeepSeek 모델을 운영하는 회사로 갑니다. 이름이나 연락처는 적지 마세요.</p>}
      <details><summary>보내는 내용 보기</summary><p className="hint">이름과 생년월일은 들어 있지 않습니다.</p><pre>{buildUserText(input)}</pre></details>
      <div aria-live="polite" aria-busy={busy}>
        {busy && !answer && <p className="thinking">결과를 살펴보고 있습니다…</p>}
        {answer && <div className="answer">{answer}</div>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
