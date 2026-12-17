import React from 'react';
import {tween, inOut} from '../lib/easing';
import {useLayout, useMG, useT} from '../lib/context';
import type {EaseName} from '../lib/types';

export interface WordCue { text: string; at?: number; emphasis?: boolean; color?: string }

/** Turn plain text into word cues spread evenly from `start` at `wps` words per second. */
export function autoCues(text: string, start = 0, wps = 2.6): WordCue[] {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((w, i) => {
      const emphasis = /^\*.*\*$/.test(w);
      return {text: w.replace(/^\*|\*$/g, ''), at: start + i / wps, emphasis};
    });
}

export type KineticStyle = 'rise' | 'pop' | 'slide' | 'mask' | 'typewriter' | 'blur' | 'stomp';

/**
 * Per-word animated text. Each word animates at its own cue time, so it can be
 * locked to voiceover word timings.
 */
export const KineticWords: React.FC<{
  words: WordCue[];
  style?: KineticStyle;
  size?: number;
  weight?: number;
  font?: 'display' | 'body' | 'serif' | 'mono';
  color?: string;
  emphasisColor?: string;
  align?: 'left' | 'center' | 'right';
  lineHeight?: number;
  wordDur?: number;
  exitAt?: number;
  uppercase?: boolean;
  ease?: EaseName;
}> = ({
  words, style = 'rise', size = 96, weight = 800, font = 'display', color, emphasisColor,
  align = 'center', lineHeight = 1.08, wordDur = 0.45, exitAt, uppercase, ease = 'outExpo',
}) => {
  const t = useT();
  const {theme, direction} = useMG();
  const {u} = useLayout();
  const fam = {display: theme.fontDisplay, body: theme.fontBody, serif: theme.fontSerif, mono: theme.fontMono}[font];
  const exit = exitAt !== undefined ? tween(t, exitAt, 0.35, 0, 1, 'inOutCubic') : 0;
  return (
    <div
      dir={direction}
      style={{
        fontFamily: fam, fontWeight: weight, fontSize: size * u, lineHeight, color: color ?? theme.ink,
        textAlign: align, textTransform: uppercase ? 'uppercase' : undefined, letterSpacing: '-0.02em',
        display: 'flex', flexWrap: 'wrap', justifyContent: align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start',
        columnGap: '0.26em', opacity: 1 - exit, transform: `translateY(${-exit * 30 * u}px)`,
      }}
    >
      {words.map((w, i) => {
        const at = w.at ?? i * 0.3;
        const p = tween(t, at, wordDur, 0, 1, ease);
        const c = w.color ?? (w.emphasis ? emphasisColor ?? theme.accent : undefined);
        let inner: React.CSSProperties = {};
        let outer: React.CSSProperties = {display: 'inline-block'};
        let text = w.text;
        switch (style) {
          case 'pop':
            inner = {opacity: p > 0 ? 1 : 0, transform: `scale(${tween(t, at, wordDur, 0.4, 1, 'outBack')})`};
            break;
          case 'slide':
            inner = {opacity: p, transform: `translateX(${(1 - p) * 60 * u * (direction === 'rtl' ? -1 : 1)}px)`};
            break;
          case 'mask':
            outer = {...outer, overflow: 'hidden', paddingBottom: '0.08em', marginBottom: '-0.08em'};
            inner = {display: 'inline-block', transform: `translateY(${(1 - p) * 110}%)`};
            break;
          case 'typewriter': {
            const n = Math.floor(tween(t, at, Math.max(0.05, w.text.length * 0.035), 0, w.text.length, 'linear'));
            text = w.text.slice(0, n);
            inner = {opacity: n > 0 ? 1 : 0};
            break;
          }
          case 'blur':
            inner = {opacity: p, filter: `blur(${(1 - p) * 18 * u}px)`, transform: `scale(${1.15 - 0.15 * p})`};
            break;
          case 'stomp':
            inner = {opacity: p > 0 ? 1 : 0, transform: `scale(${tween(t, at, 0.22, 2.2, 1, 'outCubic')})`};
            break;
          default:
            inner = {opacity: p, transform: `translateY(${(1 - p) * 0.5}em)`};
        }
        return (
          <span key={i} style={outer}>
            <span style={{display: 'inline-block', color: c, ...inner}}>{text}</span>
          </span>
        );
      })}
    </div>
  );
};

/** A block of text that reveals line-by-line behind a rising mask. */
export const MaskLine: React.FC<{children: React.ReactNode; at: number; dur?: number; style?: React.CSSProperties}> = ({
  children, at, dur = 0.7, style,
}) => {
  const t = useT();
  const p = tween(t, at, dur, 0, 1, 'outExpo');
  return (
    <div style={{overflow: 'hidden', paddingBottom: '0.06em', ...style}}>
      <div style={{transform: `translateY(${(1 - p) * 105}%)`}}>{children}</div>
    </div>
  );
};

/** Marker-pen highlight that wipes in behind inline text. */
export const Highlight: React.FC<{at: number; dur?: number; color?: string; children: React.ReactNode; mode?: 'marker' | 'underline' | 'box'}> = ({
  at, dur = 0.5, color, children, mode = 'marker',
}) => {
  const t = useT();
  const {theme, direction} = useMG();
  const p = tween(t, at, dur, 0, 1, 'outCubic');
  const c = color ?? theme.accent2;
  const origin = direction === 'rtl' ? 'right' : 'left';
  const bar: React.CSSProperties =
    mode === 'underline'
      ? {left: 0, right: 0, bottom: '-0.02em', height: '0.12em'}
      : {left: '-0.12em', right: '-0.12em', top: '0.1em', bottom: '0.02em'};
  return (
    <span style={{position: 'relative', display: 'inline-block'}}>
      {mode === 'box' ? (
        <span
          style={{position: 'absolute', inset: '-0.08em -0.18em', border: `0.06em solid ${c}`, borderRadius: '0.1em',
            clipPath: `inset(0 ${(1 - p) * 100}% 0 0)`}}
        />
      ) : (
        <span
          style={{position: 'absolute', ...bar, background: c, opacity: mode === 'marker' ? 0.85 : 1,
            transform: `scaleX(${p}) skewX(-8deg)`, transformOrigin: origin, zIndex: 0, borderRadius: '0.08em'}}
        />
      )}
      <span style={{position: 'relative', zIndex: 1}}>{children}</span>
    </span>
  );
};

/** Fades a child in and out on its own schedule (seconds, scene-relative). */
export const Appear: React.FC<{at: number; until?: number; dur?: number; y?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({
  at, until, dur = 0.5, y = 20, children, style,
}) => {
  const t = useT();
  const {u} = useLayout();
  const p = until !== undefined ? inOut(t, at, dur, until, dur) : tween(t, at, dur);
  return <div style={{opacity: p, transform: `translateY(${(1 - p) * y * u}px)`, ...style}}>{children}</div>;
};

export const fmtNumber = (v: number, decimals = 0, locale = 'en-US') =>
  v.toLocaleString(locale, {minimumFractionDigits: decimals, maximumFractionDigits: decimals});
