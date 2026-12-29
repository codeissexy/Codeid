import React, { useMemo } from 'react';
import { DataProductNode, TableEdge } from '../types/catalog';
import { ENGINE_THEME } from '../lib/metadata';

interface Props {
  node: DataProductNode;
  edges: TableEdge[];
  isHero?: boolean;
}

export const ConstellationArt: React.FC<Props> = ({ node, edges, isHero = false }) => {
  const uid = useMemo(
    () => `mc_${node.id}_${isHero ? 'h' : 'c'}_${Math.random().toString(36).slice(2, 7)}`,
    [node.id, isHero]
  );

  const th = ENGINE_THEME[node.engine] || ENGINE_THEME.SNOWFLAKE;
  const isBreach = node.status === 'BREACH';
  const isDrift = node.status === 'DRIFT';
  const bgA = isBreach ? '#5c0615' : isDrift ? '#4d2b06' : th.a;
  const bgB = isBreach ? '#0d0407' : '#08080c';
  const glow = isBreach ? '#ff3b47' : isDrift ? '#fbbf24' : th.accent;

  const W = isHero ? 1280 : 300;
  const H = isHero ? 480 : 190;
  const cx = isHero ? W * 0.74 : W * 0.68;
  const cy = isHero ? H * 0.56 : H * 0.44;
  const baseR = isHero ? 68 : 34;

  const upCount = edges.filter((e) => e.to === node.id).length;
  const dnCount = edges.filter((e) => e.from === node.id).length;
  const vals = node.spark?.length >= 2 ? node.spark : [10, 12, 11, 14, 15, 16, 18];
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);
  const rng = maxV - minV || 1;
  const xs0 = isHero ? W * 0.34 : 0;

  const wavePts = vals
    .map((v, i) => {
      const x = xs0 + (i / (vals.length - 1)) * (W - xs0);
      const y = (isHero ? H * 0.8 : H * 0.72) - ((v - minV) / rng) * (isHero ? 150 : 48);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
      <defs>
        <linearGradient id={`${uid}_bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={bgA} />
          <stop offset="100%" stopColor={bgB} />
        </linearGradient>
        <radialGradient id={`${uid}_rad`} cx={isHero ? '74%' : '68%'} cy={isHero ? '56%' : '44%'} r="54%">
          <stop offset="0%" stopColor={glow} stopOpacity={isHero ? 0.28 : 0.26} />
          <stop offset="100%" stopColor={glow} stopOpacity={0} />
        </radialGradient>
        <linearGradient id={`${uid}_area`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={glow} stopOpacity={0.22} />
          <stop offset="100%" stopColor={glow} stopOpacity={0} />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${uid}_bg)`} />
      <rect width={W} height={H} fill={`url(#${uid}_rad)`} />
      <polygon points={`${xs0},${H} ${wavePts} ${W},${H}`} fill={`url(#${uid}_area)`} />
      <polyline points={wavePts} fill="none" stroke={glow} strokeOpacity={0.34} strokeWidth={isHero ? 2 : 1.2} />

      {Array.from({ length: upCount }).map((_, i) => {
        const fy = cy + (i - (upCount - 1) / 2) * (isHero ? 72 : 28);
        const sx = isHero ? W * 0.4 : -10;
        return (
          <path
            key={`up-${i}`}
            d={`M ${sx} ${fy} C ${sx + (cx - sx) * 0.55} ${fy}, ${cx - baseR * 1.4} ${cy}, ${cx - baseR * 0.4} ${cy}`}
            fill="none"
            stroke={glow}
            strokeOpacity={isHero ? 0.36 : 0.32}
            strokeWidth={isHero ? 2.2 : 1.2}
          />
        );
      })}

      {Array.from({ length: dnCount }).map((_, i) => {
        const ty = cy + (i - (dnCount - 1) / 2) * (isHero ? 82 : 30);
        const ex = W + 12;
        return (
          <path
            key={`dn-${i}`}
            d={`M ${cx + baseR * 0.4} ${cy} C ${cx + baseR * 1.5} ${cy}, ${ex - (ex - cx) * 0.45} ${ty}, ${ex} ${ty}`}
            fill="none"
            stroke={isBreach ? '#ff3b47' : glow}
            strokeOpacity={isHero ? 0.46 : 0.36}
            strokeWidth={isHero ? 2.4 : 1.3}
          />
        );
      })}

      <circle cx={cx} cy={cy} r={baseR + (isHero ? 56 : 22)} fill="none" stroke={glow} strokeOpacity={0.1} strokeDasharray="3 6" />
      <circle cx={cx} cy={cy} r={baseR} fill="none" stroke={glow} strokeOpacity={0.24} strokeWidth={1} />

      {node.columns.map((c, idx) => {
        const ang = -Math.PI * 0.8 + (idx / Math.max(1, node.columns.length)) * Math.PI * 2;
        const rad = baseR + (idx % 2 === 0 ? (isHero ? 22 : 9) : isHero ? 56 : 22);
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        const dotCol = c.pii === 'EXPOSED' ? '#ff3b47' : c.pii === 'HASHED' || c.drifted ? '#fbbf24' : c.isPk ? '#38bdf8' : c.transform === 'AGG' ? '#34d399' : '#d4d4d8';
        const dotR = isHero ? (c.pii || c.isPk ? 6 : 4) : c.pii || c.isPk ? 3.2 : 2.2;
        const lx = cx + Math.cos(ang) * (rad + 16);
        const ly = cy + Math.sin(ang) * (rad + 16);
        const anc = Math.cos(ang) < -0.2 ? 'end' : Math.cos(ang) > 0.2 ? 'start' : 'middle';
        return (
          <g key={c.name}>
            <line x1={cx} y1={cy} x2={px} y2={py} stroke={dotCol} strokeOpacity={0.22} strokeWidth={isHero ? 1.2 : 0.7} />
            <circle cx={px} cy={py} r={dotR} fill={dotCol} fillOpacity={0.92} />
            {isHero && (c.pii || c.isPk || idx < 5) && (
              <text x={lx} y={ly + 3} textAnchor={anc} fontFamily="ui-monospace,Menlo,monospace" fontSize={11} fill={dotCol} fillOpacity={0.9}>
                {c.name}
              </text>
            )}
          </g>
        );
      })}

      <circle cx={cx} cy={cy} r={isHero ? 15 : 6.5} fill={glow} fillOpacity={0.24} className="pulse-ring" />
      <circle cx={cx} cy={cy} r={isHero ? 7 : 3.4} fill={glow} />
    </svg>
  );
};
