import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Appear, MaskLine, fmtNumber} from '../components/Text';
import {DrawArrow} from '../components/Arrow';
import {tween} from '../lib/easing';
import {useLayout, useMG, useT} from '../lib/context';

const Header: React.FC<{title?: string; subtitle?: string}> = ({title, subtitle}) => {
  const {theme} = useMG();
  const {u} = useLayout();
  if (!title) return null;
  return (
    <div style={{marginBottom: 40 * u}}>
      <MaskLine at={0.05}>
        <div style={{fontFamily: theme.fontDisplay, fontWeight: 800, fontSize: 64 * u, color: theme.ink, letterSpacing: '-0.02em', lineHeight: 1.05}}>{title}</div>
      </MaskLine>
      {subtitle ? (
        <Appear at={0.35} y={8}>
          <div style={{fontFamily: theme.fontBody, fontSize: 30 * u, color: theme.muted, marginTop: 10 * u}}>{subtitle}</div>
        </Appear>
      ) : null}
    </div>
  );
};

const Source: React.FC<{text?: string; at?: number}> = ({text, at = 1}) => {
  const {theme} = useMG();
  const {u, padX, padBottom} = useLayout();
  if (!text) return null;
  return (
    <div style={{position: 'absolute', left: padX, right: padX, bottom: padBottom * 0.55}}>
      <Appear at={at} y={0}>
        <div style={{fontFamily: theme.fontMono, fontSize: 22 * u, color: theme.muted, letterSpacing: '0.05em'}}>SOURCE: {text}</div>
      </Appear>
    </div>
  );
};

/** Big animated number. */
export const StatScene: React.FC<{props: any; duration: number}> = ({props, duration}) => {
  const t = useT();
  const {theme, direction} = useMG();
  const {u, padX, vertical} = useLayout();
  const from = props.from ?? 0;
  const v = tween(t, props.countAt ?? 0.3, props.countDur ?? 1.6, from, props.value, 'outExpo');
  const out = tween(t, duration - 0.4, 0.4);
  const delta = props.delta as number | undefined;
  return (
    <AbsoluteFill dir={direction} style={{justifyContent: 'center', alignItems: vertical ? 'center' : 'flex-start', padding: `0 ${padX}px`, opacity: 1 - out}}>
      {props.label ? (
        <Appear at={0}>
          <div style={{fontFamily: theme.fontMono, fontSize: 30 * u, letterSpacing: '0.2em', color: theme.muted, textTransform: 'uppercase'}}>{props.label}</div>
        </Appear>
      ) : null}
      <div style={{fontFamily: theme.fontDisplay, fontWeight: 900, fontSize: (props.size ?? (vertical ? 230 : 280)) * u, lineHeight: 1, color: props.color ?? theme.ink,
        letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums', direction: 'ltr'}}>
        <span style={{color: theme.accent}}>{props.prefix ?? ''}</span>
        {fmtNumber(v, props.decimals ?? 0, props.locale)}
        <span style={{fontSize: '0.45em', color: theme.accent, marginInlineStart: '0.1em'}}>{props.suffix ?? ''}</span>
      </div>
      {delta !== undefined ? (
        <Appear at={(props.countAt ?? 0.3) + (props.countDur ?? 1.6) * 0.7}>
          <div style={{fontFamily: theme.fontBody, fontWeight: 700, fontSize: 44 * u, color: delta >= 0 ? theme.positive : theme.negative}}>
            {delta >= 0 ? '▲' : '▼'} {Math.abs(delta)}{props.deltaSuffix ?? '%'} {props.deltaLabel ?? ''}
          </div>
        </Appear>
      ) : null}
      {props.caption ? (
        <Appear at={1.0}>
          <div style={{fontFamily: theme.fontBody, fontSize: 40 * u, color: theme.ink, opacity: 0.85, marginTop: 20 * u, maxWidth: 1200 * u,
            textAlign: vertical ? 'center' : undefined}}>{props.caption}</div>
        </Appear>
      ) : null}
      <Source text={props.source} at={1.4} />
    </AbsoluteFill>
  );
};

/** Horizontal bar chart: bars grow in sequence, values count, highlighted bar takes the accent. */
export const BarChartScene: React.FC<{props: any; duration: number}> = ({props}) => {
  const t = useT();
  const {theme, direction} = useMG();
  const {u, padX, padTop, width, vertical} = useLayout();
  let data: {label: string; value: number; highlight?: boolean; color?: string}[] = [...(props.data ?? [])];
  if (props.sort) data.sort((a, b) => b.value - a.value);
  const max = props.max ?? Math.max(...data.map((d) => d.value));
  const labelW = (vertical ? 260 : 340) * u;
  const valueW = 200 * u;
  const trackW = width - padX * 2 - labelW - valueW;
  const barH = Math.min(70 * u, ((vertical ? 1100 : 640) * u) / Math.max(1, data.length) - 18 * u);
  const stagger = props.stagger ?? 0.12;
  const start = props.start ?? 0.5;
  return (
    <AbsoluteFill dir={direction} style={{padding: `${padTop}px ${padX}px`, justifyContent: vertical ? 'center' : 'flex-start'}}>
      <Header title={props.title} subtitle={props.subtitle} />
      <div style={{display: 'flex', flexDirection: 'column', gap: 18 * u}}>
        {data.map((d, i) => {
          const at = start + i * stagger;
          const p = tween(t, at, props.barDur ?? 1.0, 0, 1, 'outExpo');
          const col = d.color ?? (d.highlight ? theme.accent : props.barColor ?? theme.muted);
          return (
            <div key={i} style={{display: 'flex', alignItems: 'center', height: barH}}>
              <div style={{width: labelW, fontFamily: theme.fontBody, fontWeight: d.highlight ? 800 : 500, fontSize: Math.min(36 * u, barH * 0.6), color: theme.ink,
                opacity: tween(t, at - 0.2, 0.4), paddingInlineEnd: 20 * u, textAlign: 'end', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{d.label}</div>
              <div style={{width: trackW + valueW, height: '100%', position: 'relative'}}>
                <div style={{position: 'absolute', insetInlineStart: 0, top: 0, bottom: 0, width: (d.value / max) * trackW * p, background: col, borderRadius: 4 * u}} />
                <div style={{position: 'absolute', insetInlineStart: (d.value / max) * trackW * p + 16 * u, top: 0, bottom: 0, display: 'flex', alignItems: 'center',
                  fontFamily: theme.fontMono, fontWeight: 700, fontSize: Math.min(34 * u, barH * 0.55), color: d.highlight ? theme.accent : theme.ink,
                  opacity: p > 0.02 ? 1 : 0, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'}}>
                  {props.prefix ?? ''}{fmtNumber(d.value * p, props.decimals ?? 0)}{props.unit ?? ''}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <Source text={props.source} at={start + data.length * stagger + 0.5} />
    </AbsoluteFill>
  );
};

/** Line chart with self-drawing line(s), area fill, axis ticks and timed annotations. */
export const LineChartScene: React.FC<{props: any; duration: number}> = ({props}) => {
  const t = useT();
  const {theme} = useMG();
  const {u, padX, padTop, padBottom, width, height, vertical} = useLayout();
  const series: {name: string; points: [number, number][]; color?: string; area?: boolean}[] = props.series ?? [];
  const all = series.flatMap((s) => s.points);
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const xMin = props.xMin ?? Math.min(...xs);
  const xMax = props.xMax ?? Math.max(...xs);
  const yMin = props.yMin ?? Math.min(0, ...ys);
  const yMax = props.yMax ?? Math.max(...ys) * 1.1;
  const headerH = props.title ? 170 * u : 0;
  const L = padX + 90 * u;
  const R = width - padX - (vertical ? 20 : 60) * u;
  const T = padTop + headerH;
  const B = height - padBottom - 60 * u;
  const sx = (x: number) => L + ((x - xMin) / (xMax - xMin)) * (R - L);
  const sy = (y: number) => B - ((y - yMin) / (yMax - yMin)) * (B - T);
  const drawAt = props.drawAt ?? 0.6;
  const drawDur = props.drawDur ?? 2.4;
  const p = tween(t, drawAt, drawDur, 0, 1, 'inOutCubic');
  const xNow = xMin + (xMax - xMin) * p;
  const yTicks: number[] = props.yTicks ?? [0, 0.25, 0.5, 0.75, 1].map((k) => yMin + (yMax - yMin) * k);
  const xTicks: number[] = props.xTicks ?? [xMin, Math.round((xMin + xMax) / 2), xMax];
  const palette = [theme.accent, theme.accent2, theme.positive, theme.muted];
  return (
    <AbsoluteFill style={{padding: `${padTop}px ${padX}px`}}>
      <Header title={props.title} subtitle={props.subtitle} />
      <svg style={{position: 'absolute', inset: 0}} width={width} height={height}>
        <defs>
          <clipPath id="lc-reveal"><rect x={0} y={0} width={sx(xNow)} height={height} /></clipPath>
        </defs>
        {yTicks.map((v, i) => (
          <g key={`y${i}`} opacity={tween(t, 0.2 + i * 0.05, 0.4)}>
            <line x1={L} x2={R} y1={sy(v)} y2={sy(v)} stroke={theme.grid} strokeWidth={2 * u} />
            <text x={L - 16 * u} y={sy(v)} dy="0.35em" textAnchor="end" fill={theme.muted} fontFamily={theme.fontMono} fontSize={24 * u}>
              {fmtNumber(v, props.yDecimals ?? 0)}{props.unit ?? ''}
            </text>
          </g>
        ))}
        {xTicks.map((v, i) => (
          <text key={`x${i}`} x={sx(v)} y={B + 44 * u} textAnchor="middle" fill={theme.muted} fontFamily={theme.fontMono} fontSize={24 * u} opacity={tween(t, 0.3, 0.4)}>{v}</text>
        ))}
        {series.map((s, si) => {
          const c = s.color ?? palette[si % palette.length];
          const d = s.points.map((pt, i) => `${i ? 'L' : 'M'}${sx(pt[0])},${sy(pt[1])}`).join(' ');
          const area = `${d} L${sx(s.points[s.points.length - 1][0])},${B} L${sx(s.points[0][0])},${B} Z`;
          // current head position for the moving dot/label
          let head = s.points[0];
          for (let i = 1; i < s.points.length; i++) {
            const a = s.points[i - 1]; const b = s.points[i];
            if (xNow >= a[0] && xNow <= b[0]) { const k = (xNow - a[0]) / (b[0] - a[0] || 1); head = [xNow, a[1] + (b[1] - a[1]) * k]; break; }
            if (xNow > b[0]) head = b;
          }
          return (
            <g key={si}>
              {s.area !== false ? <path d={area} fill={c} opacity={0.14} clipPath="url(#lc-reveal)" /> : null}
              <path d={d} fill="none" stroke={c} strokeWidth={6 * u} strokeLinejoin="round" strokeLinecap="round" clipPath="url(#lc-reveal)" />
              {p > 0 ? (
                <g>
                  <circle cx={sx(head[0])} cy={sy(head[1])} r={11 * u} fill={c} />
                  <circle cx={sx(head[0])} cy={sy(head[1])} r={(11 + 10 * ((t * 1.5) % 1)) * u} fill="none" stroke={c} strokeWidth={2 * u} opacity={1 - ((t * 1.5) % 1)} />
                  <text x={sx(head[0]) + (sx(head[0]) > R - 220 * u ? -20 : 20) * u} textAnchor={sx(head[0]) > R - 220 * u ? 'end' : 'start'}
                    y={sy(head[1]) + (si % 2 ? 44 : -18) * u} fill={c} fontFamily={theme.fontBody} fontWeight={800} fontSize={30 * u}>{s.name}</text>
                </g>
              ) : null}
            </g>
          );
        })}
        {(props.annotations ?? []).map((a: {x: number; label: string; y?: number}, i: number) => {
          const reached = xNow >= a.x;
          const ap = reached ? tween(t, drawAt + ((a.x - xMin) / (xMax - xMin)) * drawDur, 0.5, 0, 1, 'outBack') : 0;
          return (
            <g key={`a${i}`} opacity={ap > 0 ? 1 : 0}>
              <line x1={sx(a.x)} x2={sx(a.x)} y1={T} y2={B} stroke={theme.ink} strokeWidth={2 * u} strokeDasharray={`${8 * u} ${8 * u}`} opacity={0.5} />
              <g transform={`translate(${sx(a.x)}, ${T + 10 * u + (a.y ?? i % 2) * 70 * u}) scale(${ap})`}>
                <rect x={-8 * u} y={-34 * u} width={(a.label.length * 15 + 26) * u} height={48 * u} fill={theme.ink} rx={4 * u} />
                <text x={6 * u} y={0} fill={theme.bg} fontFamily={theme.fontBody} fontWeight={700} fontSize={26 * u}>{a.label}</text>
              </g>
            </g>
          );
        })}
      </svg>
      <Source text={props.source} at={drawAt + drawDur} />
    </AbsoluteFill>
  );
};

/** Timeline: progress line runs along, events pop on as it passes. Horizontal in landscape, vertical in portrait. */
export const TimelineScene: React.FC<{props: any; duration: number}> = ({props}) => {
  const t = useT();
  const {theme, direction} = useMG();
  const {u, padX, padTop, padBottom, width, height, vertical} = useLayout();
  const events: {date: string; label: string; highlight?: boolean}[] = props.events ?? [];
  const start = props.start ?? 0.6;
  const per = props.per ?? 0.7;
  const n = events.length;
  const p = tween(t, start, per * n, 0, 1, 'linear');
  const horizontal = !vertical;
  const headerH = props.title ? 160 * u : 0;
  const a0 = horizontal ? padX + 40 * u : padTop + headerH + 40 * u;
  const a1 = horizontal ? width - padX - 40 * u : height - padBottom - 40 * u;
  const axis = horizontal ? height * 0.58 : padX + 70 * u;
  const pos = (i: number) => (n === 1 ? (a0 + a1) / 2 : a0 + ((a1 - a0) * i) / (n - 1));
  const rtlFlip = direction === 'rtl' && horizontal;
  const mapPos = (v: number) => (rtlFlip ? a0 + a1 - v : v);
  return (
    <AbsoluteFill dir={direction} style={{padding: `${padTop}px ${padX}px`}}>
      <Header title={props.title} subtitle={props.subtitle} />
      <svg style={{position: 'absolute', inset: 0}} width={width} height={height}>
        {horizontal ? (
          <>
            <line x1={a0} x2={a1} y1={axis} y2={axis} stroke={theme.grid} strokeWidth={6 * u} />
            <line x1={mapPos(a0)} x2={mapPos(a0 + (a1 - a0) * p)} y1={axis} y2={axis} stroke={theme.accent} strokeWidth={6 * u} />
          </>
        ) : (
          <>
            <line y1={a0} y2={a1} x1={axis} x2={axis} stroke={theme.grid} strokeWidth={6 * u} />
            <line y1={a0} y2={a0 + (a1 - a0) * p} x1={axis} x2={axis} stroke={theme.accent} strokeWidth={6 * u} />
          </>
        )}
      </svg>
      {events.map((e, i) => {
        const at = start + per * (n === 1 ? 0 : (i / (n - 1)) * n) - 0.05;
        const ep = tween(t, at, 0.5, 0, 1, 'outBack');
        const c = e.highlight ? theme.accent : theme.ink;
        const v = mapPos(pos(i));
        const up = i % 2 === 0;
        const dot = (
          <div style={{position: 'absolute', width: 28 * u, height: 28 * u, borderRadius: '50%', background: ep > 0 ? (e.highlight ? theme.accent : theme.bg) : theme.bg,
            border: `${5 * u}px solid ${ep > 0 ? c : theme.grid}`, transform: `translate(-50%,-50%) scale(${0.6 + 0.4 * Math.min(1, ep)})`,
            left: horizontal ? v : axis, top: horizontal ? axis : v}} />
        );
        const cw = horizontal ? Math.min(340 * u, ((a1 - a0) / Math.max(1, n - 1)) * 1.6) : width - axis - padX - 60 * u;
        const cl = horizontal ? Math.min(Math.max(v - cw / 2, padX * 0.4), width - padX * 0.4 - cw) : axis + 50 * u;
        const card = (
          <div style={{position: 'absolute', opacity: Math.min(1, ep), width: cw, left: cl, top: horizontal ? (up ? axis - 40 * u : axis + 40 * u) : v,
            transform: horizontal ? `translateY(${up ? '-100%' : '0'}) translateY(${(1 - Math.min(1, ep)) * (up ? 20 : -20) * u}px)` : 'translateY(-50%)',
            textAlign: horizontal ? 'center' : 'start'}}>
            <div style={{fontFamily: theme.fontMono, fontWeight: 700, fontSize: 30 * u, color: e.highlight ? theme.accent : theme.accent2}}>{e.date}</div>
            <div style={{fontFamily: theme.fontBody, fontWeight: e.highlight ? 800 : 500, fontSize: 30 * u, color: theme.ink, lineHeight: 1.25, marginTop: 6 * u}}>{e.label}</div>
          </div>
        );
        return <React.Fragment key={i}>{dot}{card}</React.Fragment>;
      })}
    </AbsoluteFill>
  );
};

/** Box-and-arrow diagram; nodes in normalised coords (0..1), edges draw in order. */
export const DiagramScene: React.FC<{props: any; duration: number}> = ({props}) => {
  const t = useT();
  const {theme} = useMG();
  const {u, width, height, padX, padTop} = useLayout();
  type N = {id: string; label: string; x: number; y: number; at?: number; accent?: boolean; sub?: string};
  // Portrait: rotate a landscape layout 90° into the area under the header (disable with "autoRotate": false).
  const rotate = height > width && props.autoRotate !== false;
  const nodes: N[] = (props.nodes ?? []).map((n: N) => (rotate ? {...n, x: 0.2 + n.y * 0.6, y: 0.24 + n.x * 0.66} : n));
  const edges: {from: string; to: string; at?: number; label?: string; dashed?: boolean; bend?: number}[] = props.edges ?? [];
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  // shrink boxes so neighbours on the same row never overlap
  let minDx = Infinity;
  nodes.forEach((a, i) => nodes.forEach((b, j) => {
    if (i < j && Math.abs(a.y - b.y) * height < 140 * u) minDx = Math.min(minDx, Math.abs(a.x - b.x) * width);
  }));
  const nw = Math.min((props.nodeWidth ?? 320) * u, minDx * 0.8);
  const nh = (props.nodeHeight ?? 120) * u * Math.min(1, nw / (300 * u) + 0.2);
  const fs = Math.min(1, nw / (320 * u));
  const P = (n: {x: number; y: number}): [number, number] => [n.x * width, n.y * height];
  // shorten the arrow so it stops at the node box edge
  const clipTo = (a: [number, number], b: [number, number]): [[number, number], [number, number]] => {
    const dx = b[0] - a[0]; const dy = b[1] - a[1];
    const k = (s: number) => {
      const tx = Math.abs(dx) > 0 ? (nw / 2 + 14 * u) / Math.abs(dx) : Infinity;
      const ty = Math.abs(dy) > 0 ? (nh / 2 + 14 * u) / Math.abs(dy) : Infinity;
      return Math.min(tx, ty) * s;
    };
    const ka = k(1); const kb = k(1);
    return [[a[0] + dx * ka, a[1] + dy * ka], [b[0] - dx * kb, b[1] - dy * kb]];
  };
  return (
    <AbsoluteFill style={{padding: `${padTop}px ${padX}px`}}>
      <Header title={props.title} subtitle={props.subtitle} />
      <svg style={{position: 'absolute', inset: 0}} width={width} height={height}>
        {edges.map((e, i) => {
          const a = byId[e.from]; const b = byId[e.to];
          if (!a || !b) return null;
          const [p1, p2] = clipTo(P(a), P(b));
          const at = e.at ?? 0.8 + i * 0.5;
          return (
            <g key={i}>
              <DrawArrow from={p1} to={p2} at={at} bend={e.bend ?? 0.12} dashed={e.dashed} width={5} color={theme.accent} />
              {e.label ? (
                <text x={rotate ? (p1[0] + p2[0]) / 2 + 30 * u : (p1[0] + p2[0]) / 2} y={rotate ? (p1[1] + p2[1]) / 2 : Math.min(p1[1], p2[1]) - nh / 2 - 22 * u}
                  textAnchor={rotate ? 'start' : 'middle'} dominantBaseline={rotate ? 'middle' : undefined} fill={theme.ink} fontFamily={theme.fontMono}
                  fontSize={24 * u} opacity={tween(t, at + 0.5, 0.4)}>{e.label}</text>
              ) : null}
            </g>
          );
        })}
      </svg>
      {nodes.map((n, i) => {
        const at = n.at ?? 0.3 + i * 0.25;
        const p = tween(t, at, 0.6, 0, 1, 'outBack');
        const [x, y] = P(n);
        return (
          <div key={n.id} style={{position: 'absolute', left: x - nw / 2, top: y - nh / 2, width: nw, height: nh, boxSizing: 'border-box',
            background: n.accent ? theme.accent : theme.paper, color: n.accent ? '#fff' : '#1b1a17', borderRadius: 10 * u,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 12 * u,
            transform: `scale(${p})`, opacity: Math.min(1, p * 2), boxShadow: `0 ${10 * u}px ${30 * u}px rgba(0,0,0,0.3)`}}>
            <div style={{fontFamily: theme.fontDisplay, fontWeight: 800, fontSize: 36 * u * fs, lineHeight: 1.05}}>{n.label}</div>
            {n.sub ? <div style={{fontFamily: theme.fontBody, fontSize: 22 * u * Math.max(fs, 0.8), opacity: 0.75, marginTop: 6 * u}}>{n.sub}</div> : null}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
