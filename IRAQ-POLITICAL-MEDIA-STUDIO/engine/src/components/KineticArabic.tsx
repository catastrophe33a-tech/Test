import React from 'react';
import {tokenizeEmphasis, localizeDigits} from '../../../shared/arabic.mjs';
import {prog} from '../lib/easing';
import {useReel, useT} from '../lib/context';
import {color} from '../brand/tokens';

export interface Word {text: string; at?: number; emphasis?: boolean; color?: string}

/**
 * Word-by-word Arabic typography. Animates WHOLE words only (never letters: that would break Arabic joining).
 * Styles: rise (default), fade, mask, stomp (disabled to rise on grave tone).
 */
export const KineticArabic: React.FC<{
  text?: string; words?: Word[]; start?: number; wps?: number; style?: string;
  fontStyle: React.CSSProperties; emphasisColor?: string; align?: 'right' | 'center';
}> = ({text, words, start = 0.15, wps = 3.2, style = 'rise', fontStyle, emphasisColor, align = 'right'}) => {
  const t = useT();
  const {theme, digits, tone} = useReel();
  const list: Word[] = words ?? tokenizeEmphasis(text ?? '').map((w: Word, i: number) => ({...w, at: start + i / wps}));
  const anim = tone === 'grave' && style === 'stomp' ? 'rise' : style;
  return (
    <div dir="rtl" lang="ar" style={{display: 'flex', flexWrap: 'wrap', justifyContent: align === 'center' ? 'center' : 'flex-start', columnGap: '0.28em', rowGap: '0.05em', ...fontStyle, letterSpacing: 0}}>
      {list.map((w, i) => {
        const p = prog(t, w.at ?? start, 0.45);
        let transform = `translateY(${(1 - p) * 0.5}em)`;
        let opacity = p;
        if (anim === 'fade') transform = 'none';
        if (anim === 'stomp') { transform = `scale(${1 + (1 - p) * 0.6})`; opacity = Math.min(1, p * 2); }
        const inner = (
          <span style={{display: 'inline-block', transform, opacity, color: w.emphasis ? (w.color ?? emphasisColor ?? color(theme, 'emphasis')) : w.color}}>
            {localizeDigits(w.text, digits)}
          </span>
        );
        return anim === 'mask' ? <span key={i} style={{overflow: 'hidden', display: 'inline-block', paddingBlock: '0.1em'}}>{inner}</span> : <React.Fragment key={i}>{inner}</React.Fragment>;
      })}
    </div>
  );
};
