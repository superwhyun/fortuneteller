import { useState } from 'react';
import { AiPanel } from '../ai/AiPanel';
import { BirthForm } from '../components/BirthForm';
import { Why } from '../components/Topics';
import { Reading } from '../components/Reading';
import { Card, Notes, Segmented, ShareButton, Mood } from '../components/ui';
import { ANIMAL_DAY, ANIMAL_TEXT, SIGN_DAY, SIGN_MODE, SIGN_TEXT } from '../content/saju';
import { todayYmd } from '../engine/birth';
import { ANIMALS, branchOf, josa } from '../engine/ganji';
import type { Traced } from '../engine/trace';
import { ASPECTS, computeAnimal, computeSign, SIGNS, type AnimalFortune, type SignFortune } from '../engine/zodiac';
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
        <Card className="center"><p className="face" aria-hidden="true">{FACE[a.animal]}</p><h2>{ANIMALS[a.animal]}띠, {head}</h2><Mood n={a.score} /><p>{text}</p><Notes list={a.notes} /><Why><p>오늘은 {ANIMALS[branchOf(a.todayGz)]}의 날이고, 내 띠와의 관계는 {a.rel}입니다. 띠와 날의 합, 충, 형, 해, 원진을 보는 전통 방법입니다.</p></Why></Card>
        <Card title={`${ANIMALS[a.animal]}띠는`}><p>{ANIMAL_TEXT[a.animal]}</p><p className="hint">예부터 전해 오는 띠별 성격 이야기입니다.</p></Card>
        <AiPanel topic="띠 운세" facts={[`${ANIMALS[a.animal]}띠`, `오늘은 ${ANIMALS[branchOf(a.todayGz)]}의 날, 관계는 ${a.rel}`, `오늘: ${head}. ${text}`, `성격: ${ANIMAL_TEXT[a.animal]}`]} />
        <ShareButton text={`${ANIMALS[a.animal]}띠 오늘의 운세 \n${head}: ${text}`} />
      </Reading>
    );
  }
  const s = r.sign.result, [head, text, level] = SIGN_DAY[s.aspect], modeText = SIGN_MODE[s.moon % 3];
  return (
    <Reading flow={SIGN_FLOW} trace={r.sign.trace} onReset={() => setR(null)}>
      <Card className="center"><p className="lead">오늘의 {SIGNS[s.sign]}</p><h2>{head}</h2><Mood n={level} /><p>{text}</p><p>{modeText}</p><Notes list={s.notes} />
        <Why><p>오늘 달은 {SIGNS[s.moon]}에 있습니다. {s.aspect ? `내 별자리에서 ${s.aspect}칸 떨어져 있습니다.` : '내 별자리와 같은 자리입니다.'}</p><p>2칸과 4칸은 어울리고, 3칸과 6칸은 부딪친다고 보는 것은 고대 점성술 책 테트라비블로스의 방법입니다. 오늘 할 일은 그 뜻을 생활에 맞게 푼 것입니다.</p></Why></Card>
      <Card title="타고난 성격"><p>{josa(SIGN_TEXT[s.sign][0], '이/가')} 돋보입니다. {SIGN_TEXT[s.sign][1]}</p><p className="hint">태양 별자리의 널리 알려진 성격 풀이입니다.</p></Card>
      <AiPanel topic="별자리 운세" facts={[`태양 별자리: ${SIGNS[s.sign]}`, `오늘의 달: ${SIGNS[s.moon]}(${ASPECTS[s.aspect]})`, `오늘: ${head}. ${text} ${modeText}`, `돋보이는 점: ${SIGN_TEXT[s.sign][0]}, 조심할 점: ${SIGN_TEXT[s.sign][1]}`]} />
      <ShareButton text={`오늘의 ${SIGNS[s.sign]}\n${head}: ${text}\n${modeText}`} />
    </Reading>
  );
}
