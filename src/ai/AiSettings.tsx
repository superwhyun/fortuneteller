import { useEffect, useId, useRef, useState } from 'react';
import { listModels } from './openai';
import { ask, baseOf, DIRECT, isHttps, loadKey, loadLocalServers, loadSettings, providerOf, PROVIDERS, saveKey, saveSettings, slotOf, type LocalServer, type ProviderId, type Settings } from './providers';
import type { AiInput } from './prompt';
import { AiError } from './types';

export const say = (e: unknown) => (e instanceof AiError ? e.message : '알 수 없는 문제가 생겼습니다. 다시 시도해 주세요.');

/** AI 서비스, 모델, 키를 고르고 기억한다. AI 설정 화면에서 쓴다. */
export function useAiConfig(onChange: () => void) {
  const [set, setSet] = useState<Settings>(loadSettings);
  const [servers, setServers] = useState<LocalServer[] | null>(null);
  const [key, setKey] = useState(() => loadKey(slotOf(set)));
  const [models, setModels] = useState<string[]>([]);
  const [listing, setListing] = useState(false);
  const [listNote, setListNote] = useState('');
  const lister = useRef<AbortController | null>(null);
  useEffect(() => () => lister.current?.abort(), []);
  const slot = slotOf(set), p = providerOf(set.provider), local = set.provider === 'local', direct = local && set.server === DIRECT;
  const model = set.models[slot] ?? p.model;
  const needsKey = local ? !!servers?.find((s) => s.id === set.server)?.needsKey : set.provider !== 'free';

  const change = (patch: Partial<Settings>) => {
    const next = { ...set, ...patch };
    setSet(next); saveSettings(next); onChange();
    if (slotOf(next) !== slot) setKey(loadKey(slotOf(next)));
    return next;
  };
  const pick = (m: string) => change({ models: { ...set.models, [slot]: m } });

  const load = async (s: Settings, k: string) => {
    lister.current?.abort();
    const c = new AbortController(); lister.current = c;
    setModels([]); setListNote(''); setListing(true);
    try {
      const l = await listModels({ base: baseOf(s), key: k.trim(), local: s.provider === 'local' }, c.signal);
      if (c.signal.aborted) return;
      setModels(l); setListNote(l.length ? '' : '쓸 수 있는 모델이 없습니다.');
      // 로컬 서버는 켜져 있는 모델이 정해져 있으므로 첫 모델을 바로 고른다
      if (s.provider === 'local' && l.length) setSet((v) => { const n = l.includes(v.models[slotOf(s)] ?? '') ? v : { ...v, models: { ...v.models, [slotOf(s)]: l[0] } }; saveSettings(n); return n; });
    } catch (e) { if (!c.signal.aborted) setListNote(say(e)); }
    finally { if (lister.current === c) setListing(false); }
  };

  // 서버 목록은 처음 한 번만 찾는다
  useEffect(() => {
    if (servers) return;
    let on = true;
    loadLocalServers().then((l) => {
      if (!on) return;
      setServers(l);
      setSet((v) => (l.some((s) => s.id === v.server) || (v.server === DIRECT) ? v : { ...v, server: l[0]?.id ?? DIRECT }));
    });
    return () => { on = false; };
  }, [servers]);
  useEffect(() => {
    lister.current?.abort(); setModels([]); setListNote(''); setListing(false);
    if (!servers) return;
    const k = loadKey(slot); setKey(k);
    // 목록을 보는 데 키가 필요한 곳은 키를 넣은 뒤 버튼으로 불러온다
    const ready = local ? !direct && (!needsKey || !!k) : set.provider === 'openrouter' || set.provider === 'vercel' || (set.provider === 'openai' && !!k);
    if (ready) void load(set, k);
  }, [servers, slot]); // eslint-disable-line

  const typeKey = (k: string) => { setKey(k); saveKey(slot, k.trim()); onChange(); };
  const clearKey = () => { setKey(''); saveKey(slot, ''); onChange(); };
  const send = async (input: AiInput, onText: (d: string) => void, signal: AbortSignal) => { const k = key.trim(); saveKey(slot, k); if (needsKey && !k) throw new AiError('API 키를 먼저 넣어 주세요.'); return ask(input, set, k, model.trim(), onText, signal); };
  return { set, servers, key, models, listing, listNote, slot, p, local, direct, model, needsKey, change, pick, load, typeKey, clearKey, send };
}

export function AiFields({ ai, disabled }: { ai: ReturnType<typeof useAiConfig>; disabled: boolean }) {
  const id = useId();
  const { set, servers, key, models, listing, listNote, slot, p, local, direct, model, needsKey, change, pick, load, typeKey } = ai;
  return (
        <fieldset className="aikey" disabled={disabled}>
          <legend>어떤 AI를 쓸까요?</legend>
          <label className="field"><span>AI 서비스</span>
            <select value={set.provider} onChange={(e) => change({ provider: e.target.value as ProviderId })}>{PROVIDERS.filter((x) => x.id !== 'free' || isHttps() || set.provider === 'free').map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          </label>
          <p className="hint">{local && servers?.length === 0 && isHttps() ? '이 사이트는 https 주소라서 다른 장비의 http 모델 서버에는 연결할 수 없습니다. 이 기기에서 도는 모델(http://localhost:…)이나 https 주소만 됩니다.' : p.note}</p>
          {local && !!servers?.length && <label className="field"><span>모델 서버</span>
            <select value={set.server} onChange={(e) => change({ server: e.target.value })}>{servers.map((s) => <option key={s.id} value={s.id}>{s.name}{s.needsKey ? ' (키 필요)' : ''}</option>)}<option value={DIRECT}>주소 직접 입력</option></select>
          </label>}
          {direct && <label className="field"><span>모델 서버 주소</span>
            <input inputMode="url" autoComplete="off" spellCheck={false} value={set.url} placeholder="http://192.168.0.10:11434" onChange={(e) => change({ url: e.target.value })} />
          </label>}
          {(needsKey || direct) && <label className="field"><span>{local ? `키${direct ? ' (필요한 서버만)' : ''}` : `${p.name} API 키`}</span>
            <input type="password" autoComplete="off" spellCheck={false} value={key} placeholder={p.keyHint} onChange={(e) => { typeKey(e.target.value); }} />
          </label>}
          {set.provider !== 'claude' && set.provider !== 'free' && <div className="model">
            <label className="field"><span>모델</span>
              <input list={`${id}m`} autoComplete="off" spellCheck={false} value={model} placeholder={listing ? '모델 목록을 불러오는 중…' : '모델 이름을 고르거나 적으세요'} onChange={(e) => pick(e.target.value)} />
            </label>
            <datalist id={`${id}m`}>{models.map((m) => <option key={m} value={m} />)}</datalist>
            <button type="button" className="ghost" disabled={listing} onClick={() => { saveKey(slot, key.trim()); void load(set, key); }}>{listing ? '불러오는 중' : '목록 불러오기'}</button>
          </div>}
          {(listNote || models.length > 1) && <p className="hint" role="status">{listNote || `${models.length}개 모델이 있습니다. 이름 일부를 적으면 골라 볼 수 있습니다.`}</p>}
          {(needsKey || direct) && <p className="hint">키는 이 탭에만 보관되고 탭을 닫으면 지워집니다. 공용 컴퓨터에서는 쓰지 마세요.</p>}
        </fieldset>
  );
}
