import { useEffect, useRef, useState } from 'react';
import { copyText } from '../components/ui';
import { FREE_LIMIT, freeStatus, resetFree, type FreeStatus } from './free';
import { buildCopyText, buildUserText } from './prompt';
import { ask, currentAi, loadSettings, resolve } from './providers';
import { AiError } from './types';

const PRESSES = 10;
/** 오늘 몫을 다 쓴 사람에게 보인다. 언제 리셋되는지는 화면에 알리지 않는다 */
function ResetTicket({ onReset }: { onReset: (s: FreeStatus) => void }) {
  const [n, setN] = useState(0);
  const [note, setNote] = useState<'' | 'busy' | 'fail'>('');
  const count = useRef(0);
  const press = async () => {
    if (count.current >= PRESSES) return;
    setN(++count.current); setNote('');
    if (count.current < PRESSES) return;
    setNote('busy');
    const s = await resetFree();
    if (s) onReset(s); else { count.current = PRESSES - 1; setN(count.current); setNote('fail'); }
  };
  return (
    <div className="ticket">
      <p><b>오늘 {FREE_LIMIT}번을 모두 썼습니다.</b> 더 묻고 싶으면 리셋권을 요청해 보세요.</p>
      <button type="button" onClick={press}>리셋권 요청</button>
      <p className="hint" role="status">{note === 'busy' ? '리셋하는 중입니다…' : note === 'fail' ? '지금은 리셋할 수 없습니다. 잠시 뒤에 다시 눌러 주세요.' : n > 0 ? '아직 리셋되지 않았습니다.' : '\u00a0'}</p>
    </div>
  );
}

export function AiPanel({ topic, facts }: { topic: string; facts: string[] }) {
  const [question, setQuestion] = useState('');
  const [copied, setCopied] = useState<'' | 'ok' | 'fail'>('');
  const [name, setName] = useState(currentAi);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [free, setFree] = useState<FreeStatus | null | undefined>(undefined);
  const [wasReset, setWasReset] = useState(false);
  const isFree = loadSettings().provider === 'free';
  const ctl = useRef<AbortController | null>(null);
  useEffect(() => () => ctl.current?.abort(), []);

  // 설정에 다녀오면 바뀐 AI를 보여 준다
  useEffect(() => { const f = () => { setName(currentAi()); setError(''); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  // 무료 AI를 쓸 때만 오늘 남은 횟수를 물어본다
  useEffect(() => { if (!isFree || busy) return; let on = true; void freeStatus().then((s) => { if (on) setFree(s); }); return () => { on = false; }; }, [isFree, busy]);
  const input = { topic, facts, question };
  const out = isFree && !!free && free.left === 0;
  const run = async () => {
    setAnswer(''); setError(''); setWasReset(false); setBusy(true);
    const c = new AbortController(); ctl.current = c;
    try { const to = await resolve(c.signal); await ask(input, to.settings, to.key, to.model, (d) => { if (!c.signal.aborted) setAnswer((a) => a + d); }, c.signal); }
    catch (e) { if (!c.signal.aborted) setError(e instanceof AiError ? e.message : '알 수 없는 문제가 생겼습니다. 다시 시도해 주세요.'); }
    finally { if (ctl.current === c) setBusy(false); }
  };

  return (
    <section className="card ai">
      <h2>AI에게 더 물어보기 <small>선택</small></h2>
      <p>위 결과를 근거로 내 고민에 맞춘 풀이를 받을 수 있습니다.</p>
      {isFree && <p className="hint"><b>무료이며, 한 IP에서 하루 {FREE_LIMIT}번까지 물어볼 수 있습니다.</b> 같은 와이파이를 쓰는 사람과는 횟수를 함께 씁니다. 자정(한국 시각)에 새로 셉니다.</p>}
      <label className="field"><span>고민이나 궁금한 점</span>
        <textarea rows={3} value={question} maxLength={1000} placeholder="예: 이직을 고민하고 있어요. 올해 움직여도 괜찮을까요?" onChange={(e) => { setQuestion(e.target.value); setCopied(''); }} />
      </label>
      <div className="row">
        {busy ? <button type="button" onClick={() => { ctl.current?.abort(); setBusy(false); }}>중단</button> : <button type="button" className="primary" disabled={out} onClick={run}>AI 풀이 받기</button>}
        <button type="button" className="ghost" onClick={async () => setCopied(await copyText(buildCopyText(input)) ? 'ok' : 'fail')}>{copied === 'ok' ? '복사했습니다' : '질문 복사'}</button>
      </div>
      <p className="hint" role="status">{copied === 'ok' ? '쓰시는 AI 채팅에 붙여넣으면 됩니다.' : copied === 'fail' ? '복사가 막혀 있습니다. 아래 "보내는 내용"을 직접 선택해 복사해 주세요.' : !isFree ? `답하는 AI: ${name}` : free ? `오늘 ${free.left}번 남았습니다.` : free === null ? '무료 AI를 지금은 쓸 수 없습니다.' : '\u00a0'}</p>
      {out && (free.full ? <p className="error">오늘 이 사이트의 무료 질문이 모두 쓰였습니다. 내일 다시 와 주세요.</p> : <ResetTicket onReset={(s) => { setFree(s); setError(''); setWasReset(true); }} />)}
      {wasReset && !out && <div className="ticket" role="status"><p><b>리셋되었습니다.</b> 다시 {FREE_LIMIT}번까지 물어볼 수 있습니다.</p></div>}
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
