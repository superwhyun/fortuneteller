import type { TarotCard } from '../content/tarot';

export function HexagramArt({ lines, moving = [], label }: { lines: boolean[]; moving?: number[]; label: string }) {
  return (
    <svg className="hexagram" viewBox="0 0 120 112" role="img" aria-label={label}>
      {Array.from({ length: 6 - lines.length }, (_, i) => <rect key={`e${i}`} className="nil" x="10" y={6 + i * 18} width="100" height="10" rx="2" />)}
      {lines.map((yang, i) => { const y = 96 - i * 18; const c = moving.includes(i + 1) ? 'mv' : ''; return yang ? <rect key={i} className={c} x="10" y={y} width="100" height="10" rx="2" /> : <g key={i} className={c}><rect x="10" y={y} width="43" height="10" rx="2" /><rect x="67" y={y} width="43" height="10" rx="2" /></g>; })}
    </svg>
  );
}

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
/** 큰 비밀 카드 22장의 그림 (80x80) */
const MAJOR = [
  'M18 66 62 30M22 30a8 8 0 1 0 16 0 8 8 0 1 0-16 0M30 38v16l-8 12M30 54l8 12M58 26l8-6', // 바보: 지팡이를 멘 나그네
  'M40 14v40M28 66h24M22 26c0-8 12-8 18 0s18 8 18 0-12-8-18 0-18 8-18 0M20 54h40', // 마법사: 무한대와 지팡이
  'M20 14v52M60 14v52M40 24a12 12 0 1 0 0 24 9 9 0 1 1 0-24M30 60h20', // 여사제: 두 기둥과 달
  'M40 22v44M40 34c-10 0-14-6-14-12 10 0 14 6 14 12M40 34c10 0 14-6 14-12-10 0-14 6-14 12M40 52c-10 0-14-6-14-12 10 0 14 6 14 12M40 52c10 0 14-6 14-12-10 0-14 6-14 12', // 여황제: 이삭
  'M18 60h44M20 54 16 26l14 12 10-18 10 18 14-12-4 28Z', // 황제: 관
  'M40 12v56M28 24h24M24 36h32M32 68h16', // 교황: 겹십자 지팡이
  'M40 62C16 46 18 24 30 24c6 0 10 6 10 10 0-4 4-10 10-10 12 0 14 22-10 38Z', // 연인
  'M16 48h48l-6-24H22ZM26 60a7 7 0 1 0 .1 0M54 60a7 7 0 1 0 .1 0M40 24V12', // 전차
  'M22 40c0-14 36-14 36 0s-10 24-18 24-18-10-18-24M32 42h.1M48 42h.1M34 52c4 4 8 4 12 0M22 30l-6-8M58 30l6-8', // 힘: 사자
  'M40 12v8M30 20h20l4 34H26ZM40 32v12M34 38h12M24 62h32', // 은둔자: 등불
  'M40 14a26 26 0 1 0 .1 0M40 30a10 10 0 1 0 .1 0M40 14v16M40 50v16M14 40h16M50 40h16', // 수레바퀴
  'M40 14v50M20 26h40M20 26 12 46h16ZM60 26 52 46h16ZM28 66h24', // 정의: 저울
  'M18 14h44M40 14v14M40 28v18M40 46a7 7 0 1 0 .1 0M40 36l-12 6M40 36l12 6', // 매달린 사람
  'M20 60C20 30 40 18 62 22 48 26 34 38 30 62M22 66l12-12', // 죽음: 낫
  'M20 20h16l-4 16h-8ZM44 44h16l-4 18h-8ZM34 30c8 2 12 8 16 14', // 절제: 두 그릇
  'M28 36a10 10 0 1 0 .1 0M52 36a10 10 0 1 0 .1 0M38 46h4M26 28 20 14M54 28l6-14', // 악마: 사슬
  'M28 66V30h24v36M24 30l4-10h24l4 10M36 44h8M50 8 40 24h10L42 38', // 탑
  'M40 12l7 19 20 1-16 12 6 20-17-12-17 12 6-20L13 32l20-1Z', // 별
  'M50 14a28 28 0 1 0 12 40A24 24 0 0 1 50 14M20 68h.1', // 달
  'M40 26a14 14 0 1 0 .1 0M40 8v8M40 64v8M8 40h8M64 40h8M17 17l6 6M57 57l6 6M63 17l-6 6M23 57l-6 6', // 태양
  'M18 34 50 22v28L18 40ZM50 28c8 0 8 16 0 16M58 22l8-6M60 36h10M58 50l8 6', // 심판: 나팔
  'M40 14c16 0 24 12 24 26S56 66 40 66 16 54 16 40s8-26 24-26M40 26l4 10 10 1-8 7 3 10-9-6-9 6 3-10-8-7 10-1Z', // 세계
];
const PIP: Record<string, string> = { wand: 'M12 3v18M12 8l4-3M12 13 8 10', cup: 'M6 5h12c0 7-3 9-6 9s-6-2-6-9M12 14v5M8 20h8', sword: 'M12 3v13M8 16h8M12 16v5', coin: 'M12 3a9 9 0 1 0 .1 0M12 8l4 4-4 4-4-4Z' };
export function TarotArt({ card, reversed }: { card: TarotCard; reversed: boolean }) {
  const i = card.suit === 'major' ? -1 : (card.id - 22) % 14;
  const count = i < 10 ? i + 1 : 1;
  const cols = count <= 3 ? 1 : count <= 8 ? 2 : 3;
  const rows = Math.ceil(count / cols);
  const size = count === 1 ? 52 : Math.min(26, 72 / rows);
  return (
    <svg className={`tarot ${card.suit}`} viewBox="0 0 120 190" role="img" aria-label={`${card.name}${reversed ? ', 역방향' : ', 정방향'}`} style={reversed ? { transform: 'rotate(180deg)' } : undefined}>
      <rect x="2" y="2" width="116" height="186" rx="8" className="paper" /><rect x="8" y="8" width="104" height="174" rx="4" className="frame" />
      <text x="60" y="28" textAnchor="middle" className="rank">{card.rank}</text>
      {i < 0 ? <g transform="translate(12 44) scale(1.2)"><path d={MAJOR[card.id]} {...S} /></g>
        : Array.from({ length: count }, (_, k) => { const r = Math.floor(k / cols), inRow = r === rows - 1 ? count - r * cols : cols; const x = 60 + ((k % cols) - (inRow - 1) / 2) * 30 - size / 2; const y = 92 + (r - (rows - 1) / 2) * (size + 2) - size / 2; return <g key={k} transform={`translate(${x} ${y}) scale(${size / 24})`}><path d={PIP[card.suit]} {...S} strokeWidth={count === 1 ? 1.4 : 2} /></g>; })}
      {i >= 10 && <path d="M44 50h32l3-13-10 6-9-10-9 10-10-6Z" {...S} />}
      <text x="60" y="168" textAnchor="middle" className="nm">{card.name}</text>
    </svg>
  );
}
