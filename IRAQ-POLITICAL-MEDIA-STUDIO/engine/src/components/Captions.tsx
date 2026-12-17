import React from 'react';
import {AbsoluteFill} from 'remotion';
import {SAFE, typeStyle} from '../brand/tokens';
import {useReel, useT} from '../lib/context';
import {ArabicText} from './ArabicText';
import type {Caption} from '../lib/types';

/** Burned-in Arabic captions, max 2 lines, kept above the bottom safe area. Times are reel seconds. */
export const Captions: React.FC<{captions: Caption[]}> = ({captions}) => {
  const t = useT();
  const {theme} = useReel();
  const c = captions.find((x) => t >= x.start && t < x.end);
  if (!c) return null;
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: SAFE.bottom + 20, paddingLeft: SAFE.left, paddingRight: SAFE.right}}>
      <ArabicText
        text={c.text}
        style={{...typeStyle(theme, 'caption'), color: theme.text, background: theme.scrim, padding: '10px 26px', borderRadius: 14, textAlign: 'center', maxWidth: '100%'}}
      />
    </AbsoluteFill>
  );
};
