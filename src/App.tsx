import { useEffect, useRef, useState } from 'react';
import { FREE_LIMIT } from './ai/free';
import { isHttps } from './ai/providers';
import { loadDraft } from './components/BirthForm';
import { CompatPage } from './pages/compat';
import { IchingPage, TarotPage } from './pages/draw';
import { SajuPage, TodayPage, type PageProps } from './pages/saju';
import { SettingsPage } from './pages/settings';
import { TojeongPage } from './pages/tojeong';
import { ZodiacPage } from './pages/zodiac';

const PAGES: { path: string; seal: string; tone: string; title: string; desc: string; Page: (p: PageProps) => React.ReactNode }[] = [
  { path: 'saju', seal: '命', tone: 'red', title: '사주팔자', desc: '타고난 여덟 글자와 대운', Page: SajuPage },
  { path: 'today', seal: '日', tone: 'yellow', title: '오늘의 운세', desc: '내 사주로 보는 오늘', Page: TodayPage },
  { path: 'tojeong', seal: '卦', tone: 'blue', title: '토정비결', desc: '144괘로 보는 한 해', Page: TojeongPage },
  { path: 'compat', seal: '合', tone: 'red', title: '궁합', desc: '두 사람의 기운 견주기', Page: CompatPage },
  { path: 'zodiac', seal: '星', tone: 'yellow', title: '띠와 별자리', desc: '가볍게 보는 하루', Page: ZodiacPage },
  { path: 'tarot', seal: '占', tone: 'blue', title: '타로', desc: '일흔여덟 장의 카드', Page: () => <TarotPage /> },
  { path: 'iching', seal: '易', tone: 'ink', title: '주역점', desc: '동전으로 얻는 64괘', Page: () => <IchingPage /> },
];
const SETTINGS = { path: 'settings', title: 'AI 설정', Page: (_: PageProps) => <SettingsPage /> };
/** AI 설정은 메뉴에 없다. 집 안 서버(http)에서 모델을 바꿀 때만 주소를 직접 적어 연다 */
const read = () => { const p = location.hash.replace(/^#\/?/, ''); return p === 'settings' && isHttps() ? '' : p; };

export function App() {
  const [path, setPath] = useState(read);
  // 설정을 여는 동안에도 보던 화면을 그대로 둔다
  const [under, setUnder] = useState(() => (read() === 'settings' ? '' : read()));
  const [draft, setDraft] = useState(() => loadDraft().draft);
  const h1 = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  const y = useRef(0), was = useRef(path); // 설정에서 돌아올 때 보던 자리
  useEffect(() => { const f = () => { const p = read(); if (p === 'settings') y.current = scrollY; else if (!(was.current === 'settings' && p !== '')) y.current = 0; was.current = p; setPath(p); if (p !== 'settings') setUnder(p); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const setting = path === 'settings', below = PAGES.find((p) => p.path === under);
  const page = setting ? SETTINGS : below;
  useEffect(() => {
    document.title = page ? `${page.title} · 운세첩` : '운세첩';
    if (first.current) { first.current = false; return; }
    window.scrollTo(0, setting ? 0 : y.current); h1.current?.focus({ preventScroll: true });
  }, [page]);
  return (
    <div className="app">
      {page ? <header className="top"><a href={setting ? `#/${under}` : '#/'} aria-label={setting && below ? `${below.title} 화면으로 돌아가기` : '처음으로'}>←</a><h1 ref={h1} tabIndex={-1}>{page.title}</h1></header>
        : <header className="hero"><h1 ref={h1} tabIndex={-1}>운세첩</h1><p>계산 과정까지 보여 드리는 운세</p></header>}
      <main>
        {setting && <SETTINGS.Page draft={draft} setDraft={setDraft} />}
        {below ? <div key={below.path} hidden={setting}><below.Page draft={draft} setDraft={setDraft} /></div> : !setting && <nav aria-label="운세 고르기" className="menu">{PAGES.map((p) => <a key={p.path} href={`#/${p.path}`}><span className={`seal ${p.tone}`} aria-hidden="true">{p.seal}</span><span><b>{p.title}</b><small>{p.desc}</small></span></a>)}</nav>}
        {!page && isHttps() && <p className="hint center freenote">운세를 본 뒤 AI에게 무료로 더 물어볼 수 있습니다.<br />한 IP에서 하루 {FREE_LIMIT}번까지입니다.</p>}
      </main>
      <footer>운세는 나를 돌아보는 재미있는 거울입니다. 중요한 결정은 사실과 전문가의 도움을 바탕으로 하세요.<br />생년월일은 이 기기 안에서만 계산합니다.</footer>
    </div>
  );
}
