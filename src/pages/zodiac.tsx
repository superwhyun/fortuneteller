import { useState } from 'react';
import { AiPanel } from '../ai/AiPanel';
import { BirthForm } from '../components/BirthForm';
import { Reading } from '../components/Reading';
import { Card, Notes, Segmented, ShareButton, Stars } from '../components/ui';
import { ANIMAL_DAY, ANIMAL_TEXT, SIGN_MOOD, SIGN_PEOPLE, SIGN_TEXT, SIGN_TIP } from '../content/saju';
import { todayYmd } from '../engine/birth';
import { ANIMALS, branchOf, josa } from '../engine/ganji';
import type { Traced } from '../engine/trace';
import { computeAnimal, computeSign, SIGNS, type AnimalFortune, type SignFortune } from '../engine/zodiac';
import { ANIMAL_FLOW, SIGN_FLOW } from '../flow/defs';
import type { PageProps } from './saju';

const FACE = ['🐭', '🐮', '🐯', '🐰', '🐲', '🐍', '🐴', '🐑', '🐵', '🐔', '🐶', '🐷'];
export function ZodiacPage({ draft, setDraft }: PageProps) {
  const [mode, setMode] = useState<'animal' | 'sign'>('animal');
  const [r, setR] = useState<{ animal: Traced<AnimalFortune> } | { sign: Traced<SignFortune> } | null>(null);
  if (!r) return <><Segmented label="종류" value={mode} options={[['animal', '띠 운세'], ['sign', '별자리 운세']]} onChange={setMode} />
    <BirthForm draft={draft} setDraft={setDraft} need={{ time: mode === 'sign' }} submit={mode === 'animal' ? '띠 운세 보기' : '별자리 운세 보기'} onSubmit={(b) => setR(mode === 'animal' ? { animal: computeAnimal({ ...b, hour: null }, todayYmd()) } : { sign: computeSign(b, todayYmd()) })} /></>;
  if ('animal' in r) {
    const a = r.animal.result, [head, text] = ANIMAL_DAY[a.rel];
    return (
      <Reading flow={ANIMAL_FLOW} trace={r.animal.trace} onReset={() => setR(null)}>
        <Card className="center"><p className="face" aria-hidden="true">{FACE[a.animal]}</p><h2>{ANIMALS[a.animal]}띠, {head}</h2><Stars n={a.score} /><p>{text}</p><Notes list={a.notes} /></Card>
        <Card title={`${ANIMALS[a.animal]}띠는`}><p>{ANIMAL_TEXT[a.animal]}</p></Card>
        <AiPanel topic="띠 운세" facts={[`${ANIMALS[a.animal]}띠`, `오늘은 ${ANIMALS[branchOf(a.todayGz)]}의 날, 관계는 ${a.rel}`, `오늘: ${head}. ${text}`, `성격: ${ANIMAL_TEXT[a.animal]}`]} />
        <ShareButton text={`${ANIMALS[a.animal]}띠 오늘의 운세 ${'★'.repeat(a.score)}\n${head}: ${text}`} />
      </Reading>
    );
  }
  const s = r.sign.result, pick = (l: string[]) => l[s.seed % l.length];
  return (
    <Reading flow={SIGN_FLOW} trace={r.sign.trace} onReset={() => setR(null)}>
      <Card className="center"><p className="lead">오늘의</p><h2>{SIGNS[s.sign]}</h2><p>{pick(SIGN_MOOD)} {pick(SIGN_PEOPLE)}</p><p className="tip">{pick(SIGN_TIP)}</p><Notes list={s.notes} /><p className="hint">별자리는 태양의 위치로 정확히 구하지만, 오늘의 문구는 재미로 고른 글입니다.</p></Card>
      <Card title="타고난 성격"><p>{josa(SIGN_TEXT[s.sign][0], '이/가')} 돋보입니다. {SIGN_TEXT[s.sign][1]}</p></Card>
      <AiPanel topic="별자리 운세" facts={[`태양 별자리: ${SIGNS[s.sign]}`, `돋보이는 점: ${SIGN_TEXT[s.sign][0]}, 조심할 점: ${SIGN_TEXT[s.sign][1]}`, `오늘의 문구(재미용): ${pick(SIGN_MOOD)} ${pick(SIGN_PEOPLE)}`]} />
      <ShareButton text={`오늘의 ${SIGNS[s.sign]}\n${pick(SIGN_MOOD)} ${pick(SIGN_PEOPLE)}`} />
    </Reading>
  );
}
