import React from 'react';
import {tween} from '../lib/easing';
import {useLayout, useMG, useT} from '../lib/context';

/**
 * Self-drawing arrow in absolute pixel space. Put it inside an <svg> that covers the frame.
 * `bend` curves the arrow (fraction of its length, sign = side).
 */
export const DrawArrow: React.FC<{
  from: [number, number];
  to: [number, number];
  at: number;
  dur?: number;
  bend?: number;
  color?: string;
  width?: number;
  dashed?: boolean;
  head?: boolean;
}> = ({from, to, at, dur = 0.8, bend = 0.2, color, width = 6, dashed, head = true}) => {
  const t = useT();
  const {theme} = useMG();
  const {u} = useLayout();
  const p = tween(t, at, dur, 0, 1, 'inOutCubic');
  if (p <= 0) return null;
  const [x1, y1] = from;
  const [x2, y2] = to;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const cx = mx - dy * bend;
  const cy = my + dx * bend;
  const d = `M${x1},${y1} Q${cx},${cy} ${x2},${y2}`;
  // point + tangent at p on the quadratic, for the moving head
  const q = (a: number, b: number, c: number, s: number) => (1 - s) * (1 - s) * a + 2 * (1 - s) * s * b + s * s * c;
  const hx = q(x1, cx, x2, p);
  const hy = q(y1, cy, y2, p);
  const tx = 2 * (1 - p) * (cx - x1) + 2 * p * (x2 - cx);
  const ty = 2 * (1 - p) * (cy - y1) + 2 * p * (y2 - cy);
  const ang = (Math.atan2(ty, tx) * 180) / Math.PI;
  const c = color ?? theme.accent;
  const sw = width * u;
  const hs = sw * 3.2;
  return (
    <g>
      <path
        d={d}
        pathLength={1}
        fill="none"
        stroke={c}
        strokeWidth={sw}
        strokeLinecap="round"
        strokeDasharray={dashed ? undefined : `${p} 1`}
        style={dashed ? {strokeDasharray: `${0.012} ${0.012}`, clipPath: undefined} : undefined}
        opacity={dashed ? p : 1}
      />
      {head ? (
        <polygon
          points={`0,0 ${-hs},${-hs * 0.55} ${-hs * 0.75},0 ${-hs},${hs * 0.55}`}
          fill={c}
          transform={`translate(${hx},${hy}) rotate(${ang})`}
        />
      ) : null}
    </g>
  );
};

/** Hand-drawn style circle that draws around a target point. */
export const DrawCircle: React.FC<{cx: number; cy: number; rx: number; ry?: number; at: number; dur?: number; color?: string; width?: number}> = ({
  cx, cy, rx, ry, at, dur = 0.7, color, width = 6,
}) => {
  const t = useT();
  const {theme} = useMG();
  const {u} = useLayout();
  const p = tween(t, at, dur, 0, 1, 'outCubic');
  if (p <= 0) return null;
  const r2 = ry ?? rx;
  // slightly open, overlapping ellipse reads as hand-drawn
  const pts: string[] = [];
  for (let i = 0; i <= 64; i++) {
    const a = -Math.PI * 0.6 + (i / 64) * Math.PI * 2.15;
    const k = 1 + 0.04 * Math.sin(i * 0.7);
    pts.push(`${cx + Math.cos(a) * rx * k},${cy + Math.sin(a) * r2 * k}`);
  }
  return (
    <polyline points={pts.join(' ')} pathLength={1} fill="none" stroke={color ?? theme.accent} strokeWidth={width * u}
      strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${p} 1`} />
  );
};
