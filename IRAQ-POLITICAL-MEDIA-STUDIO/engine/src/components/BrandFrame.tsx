import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {brand, SAFE, typeStyle, color} from '../brand/tokens';
import {useReel} from '../lib/context';
import {Logo} from './Logo';
import type {Category, Format, LabelKey} from '../lib/types';

/** Persistent chrome: logo + editorial label (top-right), RTL progress bar, synthetic watermark, safe-area guides. */
type Chip = {ar: string; color: string};
const CATS = brand.categories as Record<string, Chip>;
const FORMATS = brand.formats as Record<string, {ar: string}>;
const LEGACY = brand.labels as unknown as Record<string, Chip>;

/** Category chip (خبر/تحليل/رأي/تحقيق) + optional format chip (تدقيق/شرح/عاجل); legacy `label` still supported. */
export const BrandFrame: React.FC<{category?: Category; format?: Format; label?: LabelKey; progress?: boolean}> = ({category, format, label, progress = true}) => {
  const {theme, guides, synthetic} = useReel();
  const frame = useCurrentFrame();
  const {durationInFrames, width, height} = useVideoConfig();
  const cat: Chip | undefined = category ? CATS[category] : label ? LEGACY[label] : undefined;
  const fmt = format ? FORMATS[format] : undefined;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div style={{position: 'absolute', top: SAFE.top, right: SAFE.left, display: 'flex', alignItems: 'center', gap: 22, flexDirection: 'row-reverse'}}>
        {cat ? (
          <div dir="rtl" style={{...typeStyle(theme, 'label'), fontSize: 30, color: theme.text, background: color(theme, cat.color), padding: '4px 22px', borderRadius: 999}}>{cat.ar}</div>
        ) : null}
        {fmt ? (
          <div dir="rtl" style={{...typeStyle(theme, 'label'), fontSize: 28, color: theme.text, border: `2px solid ${theme.text}`, padding: '2px 18px', borderRadius: 999}}>{fmt.ar}</div>
        ) : null}
        <Logo scale={0.9} />
      </div>
      {progress ? (
        <div style={{position: 'absolute', top: SAFE.top + 84, right: SAFE.left, left: SAFE.right, height: 6, background: 'rgba(247,243,236,0.15)', borderRadius: 3, overflow: 'hidden'}}>
          <div style={{position: 'absolute', right: 0, top: 0, bottom: 0, width: `${(100 * (frame + 1)) / durationInFrames}%`, background: theme.accent}} />
        </div>
      ) : null}
      {synthetic ? (
        <div dir="rtl" style={{position: 'absolute', top: height * 0.42, left: 0, right: 0, textAlign: 'center', transform: 'rotate(-18deg)', ...typeStyle(theme, 'h2'), color: 'rgba(232,178,58,0.35)', fontSize: 70}}>
          مثال تجريبي — بيانات وهمية
        </div>
      ) : null}
      {guides ? (
        <>
          <div style={{position: 'absolute', top: SAFE.top, bottom: SAFE.bottom, left: SAFE.left, right: SAFE.right, outline: '3px dashed rgba(0,255,200,0.8)'}} />
          <div style={{position: 'absolute', top: height - SAFE.bottom, left: 0, right: 0, bottom: 0, background: 'rgba(255,0,80,0.18)'}} />
          <div style={{position: 'absolute', top: 0, right: 0, width: SAFE.right, bottom: 0, background: 'rgba(255,0,80,0.12)'}} />
          <div style={{position: 'absolute', bottom: 8, left: 8, color: '#0fc', font: '22px monospace'}}>{`safe area ${width}x${height}`}</div>
        </>
      ) : null}
    </AbsoluteFill>
  );
};
