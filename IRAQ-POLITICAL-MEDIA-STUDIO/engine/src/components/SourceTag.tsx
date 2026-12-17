import React from 'react';
import {typeStyle} from '../brand/tokens';
import {useReel} from '../lib/context';
import {ArabicText} from './ArabicText';

/** "المصدر: …" line. Required on every data/quote/document scene (validate enforces it). */
export const SourceTag: React.FC<{source?: string; onPaper?: boolean; style?: React.CSSProperties}> = ({source, onPaper, style}) => {
  const {theme} = useReel();
  if (!source) return null;
  return (
    <ArabicText
      text={`المصدر: ${source}`}
      style={{...typeStyle(theme, 'source'), color: onPaper ? '#5b5f63' : theme.muted, ...style}}
    />
  );
};
