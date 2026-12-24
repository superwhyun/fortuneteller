import { branchEl, branchOf, BRANCHES, BRANCHES_H, ELEMENTS, ELEMENT_NAME, stemEl, stemOf, STEMS, STEMS_H, type Element } from '../engine/ganji';
import type { PillarKey, Saju } from '../engine/saju';
import { PILLAR_MEANING } from '../content/saju';

const COLS: [PillarKey, string][] = [['hour', '시주'], ['day', '일주'], ['month', '월주'], ['year', '연주']];
const EL_CLASS: Record<Element, string> = { 목: 'wood', 화: 'fire', 토: 'earth', 금: 'metal', 수: 'water' };

export function PillarTable({ saju, compact }: { saju: Saju; compact?: boolean }) {
  return (
    <table className={`pillars${compact ? ' compact' : ''}`}>
      <caption className="sr">사주 네 기둥</caption>
      <thead><tr>{COLS.map(([k, t]) => <th key={k} scope="col">{t}{!compact && <small>{PILLAR_MEANING[k]}</small>}</th>)}</tr></thead>
      <tbody>
        {!compact && <tr className="god">{COLS.map(([k]) => <td key={k}>{saju.gods[k] ? (saju.gods[k]!.stem === '일간' ? '나' : saju.gods[k]!.stem) : ''}</td>)}</tr>}
        <tr>{COLS.map(([k]) => { const g = saju.pillars[k]; if (g === null) return <td key={k} className="none">모름</td>; const s = stemOf(g); return <td key={k} className={`gl ${EL_CLASS[stemEl(s)]}`}><b>{STEMS_H[s]}</b><span>{STEMS[s]} · {stemEl(s)}</span></td>; })}</tr>
        <tr>{COLS.map(([k]) => { const g = saju.pillars[k]; if (g === null) return <td key={k} className="none">모름</td>; const b = branchOf(g); return <td key={k} className={`gl ${EL_CLASS[branchEl(b)]}`}><b>{BRANCHES_H[b]}</b><span>{BRANCHES[b]} · {branchEl(b)}</span></td>; })}</tr>
        {!compact && <tr className="god">{COLS.map(([k]) => <td key={k}>{saju.gods[k]?.branch}</td>)}</tr>}
      </tbody>
    </table>
  );
}

export function ElementBars({ counts }: { counts: Record<Element, number> }) {
  const max = Math.max(...Object.values(counts), 1);
  return (
    <dl className="bars">
      {ELEMENTS.map((e) => (
        <div key={e} title={`${ELEMENT_NAME[e]} ${counts[e]}개`}><dt>{ELEMENT_NAME[e]}</dt><dd><i className={EL_CLASS[e]} style={{ width: `${(counts[e] / max) * 100}%` }} /><span>{counts[e]}</span></dd></div>
      ))}
    </dl>
  );
}
