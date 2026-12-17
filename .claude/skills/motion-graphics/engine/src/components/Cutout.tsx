import React, {useMemo} from 'react';
import {Img, staticFile} from 'remotion';
import {tween} from '../lib/easing';
import {useLayout, useMG, useT} from '../lib/context';

export interface CutoutLayer {
  /** project-relative image (e.g. assets/cutouts/minister.png) or omit for a solid paper piece */
  src?: string;
  /** solid colour for paper pieces */
  color?: string;
  /** text printed on the piece (headline strips, labels) */
  text?: string;
  textColor?: string;
  font?: 'display' | 'serif' | 'mono' | 'body';
  /** centre position as fraction of frame */
  x: number;
  y: number;
  /** width as fraction of frame width; height via aspect (w/h) */
  w: number;
  aspect?: number;
  rotate?: number;
  /** 0 background .. 1 foreground; drives parallax + shadow */
  depth?: number;
  /** seconds */
  at?: number;
  /** how it arrives */
  enter?: 'drop' | 'slide-left' | 'slide-right' | 'slide-up' | 'pop' | 'fade' | 'stamp';
  /** torn-paper edge strength in px (0 = clean cut) */
  tear?: number;
  /** white paper border around photos, px */
  border?: number;
  /** halftone overlay for a print look */
  halftone?: boolean;
  /** greyscale photo, common in editorial collage */
  mono?: boolean;
  /** tape strip on top */
  tape?: boolean;
  /** CSS mix-blend-mode */
  blend?: string;
  /** object-fit for images; use 'contain' for transparent PNG cut-outs */
  fit?: 'cover' | 'contain';
}

/**
 * A single paper cut-out: torn edges, paper border, drop shadow, optional tape and
 * halftone. Uses an SVG mask so the photo itself is never distorted.
 */
export const Cutout: React.FC<{layer: CutoutLayer; index: number; parallax: number}> = ({layer, index, parallax}) => {
  const t = useT();
  const {theme} = useMG();
  const {width, height, u} = useLayout();
  const L = layer;
  const w = L.w * width;
  const h = w / (L.aspect ?? 1.4);
  const at = L.at ?? index * 0.25;
  const p = tween(t, at, 0.7, 0, 1, L.enter === 'pop' || L.enter === 'stamp' ? 'outBack' : 'outExpo');
  const depth = L.depth ?? 0.5;
  const tear = (L.tear ?? (L.src ? 6 : 4)) * u;
  const border = (L.border ?? (L.src && L.fit !== 'contain' ? 10 : 0)) * u;
  const id = `cut-${index}`;
  const seed = (index * 37) % 97;

  let enterT = '';
  let opacity = 1;
  switch (L.enter ?? 'drop') {
    case 'slide-left': enterT = `translateX(${(1 - p) * -width * 0.6}px)`; break;
    case 'slide-right': enterT = `translateX(${(1 - p) * width * 0.6}px)`; break;
    case 'slide-up': enterT = `translateY(${(1 - p) * height * 0.6}px)`; break;
    case 'pop': enterT = `scale(${p})`; opacity = Math.min(1, p * 3); break;
    case 'stamp': enterT = `scale(${2 - p})`; opacity = Math.min(1, p * 2); break;
    case 'fade': opacity = p; break;
    default: enterT = `translateY(${(1 - p) * -60 * u}px) scale(${1.08 - 0.08 * p})`; opacity = Math.min(1, p * 2);
  }
  const shadow = 4 + depth * 22;
  const lift = (1 - p) * 20; // shadow grows while the piece is "in the air"

  const pad = tear * 3;
  const fam = {display: theme.fontDisplay, serif: theme.fontSerif, mono: theme.fontMono, body: theme.fontBody}[L.font ?? 'display'];
  const filterDef = useMemo(
    () => (
      <filter id={`${id}-torn`} x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves={4} seed={seed} result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale={tear * 2} xChannelSelector="R" yChannelSelector="G" />
      </filter>
    ),
    [id, seed, tear],
  );

  return (
    <div
      style={{
        position: 'absolute', left: L.x * width - w / 2 - pad, top: L.y * height - h / 2 - pad,
        width: w + pad * 2, height: h + pad * 2, opacity,
        transform: `translateX(${parallax * depth}px) ${enterT} rotate(${L.rotate ?? 0}deg)`,
        filter: `drop-shadow(${(shadow + lift) * 0.4 * u}px ${(shadow + lift) * 0.7 * u}px ${(shadow + lift) * u}px rgba(0,0,0,${0.25 + depth * 0.2}))`,
        mixBlendMode: (L.blend as any) ?? undefined,
      }}
    >
      <svg width={w + pad * 2} height={h + pad * 2} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <defs>
          {filterDef}
          <mask id={`${id}-mask`}>
            <rect x={pad} y={pad} width={w} height={h} fill="#fff" filter={tear > 0 ? `url(#${id}-torn)` : undefined} />
          </mask>
          <pattern id={`${id}-ht`} width={6 * u} height={6 * u} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <circle cx={3 * u} cy={3 * u} r={1.3 * u} fill="rgba(0,0,0,0.35)" />
          </pattern>
        </defs>
        <g mask={L.fit === 'contain' ? undefined : `url(#${id}-mask)`}>
          {L.src && L.fit !== 'contain' ? (
            <>
              <rect x={0} y={0} width={w + pad * 2} height={h + pad * 2} fill={theme.paper} />
              <foreignObject x={pad + border} y={pad + border} width={w - border * 2} height={h - border * 2}>
                <Img
                  src={staticFile(L.src)}
                  style={{width: '100%', height: '100%', objectFit: 'cover', filter: L.mono ? 'grayscale(1) contrast(1.15)' : undefined}}
                />
              </foreignObject>
            </>
          ) : !L.src ? (
            <rect x={0} y={0} width={w + pad * 2} height={h + pad * 2} fill={L.color ?? theme.paper} />
          ) : null}
          {L.halftone ? <rect x={0} y={0} width={w + pad * 2} height={h + pad * 2} fill={`url(#${id}-ht)`} style={{mixBlendMode: 'multiply'}} /> : null}
        </g>
      </svg>
      {L.src && L.fit === 'contain' ? (
        <Img src={staticFile(L.src)} style={{position: 'absolute', left: pad, top: pad, width: w, height: h, objectFit: 'contain',
          filter: L.mono ? 'grayscale(1) contrast(1.15)' : undefined}} />
      ) : null}
      {L.text ? (
        <div
          style={{position: 'absolute', left: pad, top: pad, width: w, height: h, display: 'flex', alignItems: 'center',
            justifyContent: 'center', padding: `0 ${h * 0.25}px`, boxSizing: 'border-box', fontFamily: fam, fontWeight: 800,
            fontSize: h * 0.5, lineHeight: 1, color: L.textColor ?? theme.ink, textTransform: L.font === 'mono' ? 'uppercase' : undefined,
            letterSpacing: '-0.01em', whiteSpace: 'nowrap'}}
        >
          {L.text}
        </div>
      ) : null}
      {L.tape ? (
        <div style={{position: 'absolute', left: '50%', top: pad - 14 * u, width: w * 0.28, height: 34 * u,
          transform: 'translateX(-50%) rotate(-3deg)', background: 'rgba(240,230,200,0.75)', boxShadow: '0 1px 2px rgba(0,0,0,0.15)'}} />
      ) : null}
    </div>
  );
};
