import React from 'react';
import {brand} from '../brand/tokens';
import {useReel} from '../lib/context';

/**
 * Programmatic typographic wordmark (approved 2026-12-17): red bar + "XTQ" (Cairo 900) + "REPORTS" (IBM Plex 500).
 * No image file. Synthetic reels show the neutral demo wordmark instead, so the real brand never sits on invented data.
 */
export const Logo: React.FC<{scale?: number; onPaper?: boolean}> = ({scale = 1, onPaper}) => {
  const {theme, synthetic} = useReel();
  const wm = synthetic ? brand.synthetic.wordmark : brand.logo.wordmark;
  const ink = onPaper ? theme.textOnPaper : theme.text;
  return (
    <div dir="ltr" style={{display: 'flex', alignItems: 'center', gap: 14 * scale}}>
      <div style={{width: 10 * scale, height: 54 * scale, background: synthetic ? theme.muted : theme.accent, borderRadius: 2}} />
      <div style={{display: 'flex', alignItems: 'baseline', gap: 10 * scale, lineHeight: 1}}>
        <span style={{fontFamily: theme.fontDisplay, fontWeight: 900, fontSize: 46 * scale, color: ink, letterSpacing: 0.02 * 46 * scale}}>{wm.primary}</span>
        <span style={{fontFamily: theme.fontBody, fontWeight: 500, fontSize: 22 * scale, color: ink, opacity: 0.85, letterSpacing: 0.18 * 22 * scale}}>{wm.secondary}</span>
      </div>
    </div>
  );
};
