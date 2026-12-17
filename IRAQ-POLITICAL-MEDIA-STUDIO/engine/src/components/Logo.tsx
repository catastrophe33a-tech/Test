import React from 'react';
import {brand, typeStyle} from '../brand/tokens';
import {useReel} from '../lib/context';

/** Live-text wordmark: red bar + Arabic wordmark. Replace with an SVG from library/assets/logos when final. */
export const Logo: React.FC<{scale?: number; onPaper?: boolean}> = ({scale = 1, onPaper}) => {
  const {theme} = useReel();
  return (
    <div dir="rtl" style={{display: 'flex', alignItems: 'center', gap: 14 * scale}}>
      <div style={{width: 10 * scale, height: 54 * scale, background: theme.accent, borderRadius: 2}} />
      <div style={{...typeStyle(theme, 'label', scale), fontFamily: theme.fontHeadline, color: onPaper ? theme.textOnPaper : theme.text, fontSize: 36 * scale, fontWeight: 700}}>
        {brand.logo.wordmark.ar}
      </div>
    </div>
  );
};
