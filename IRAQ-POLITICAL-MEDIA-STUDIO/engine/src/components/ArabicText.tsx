import React from 'react';
import {splitBidi, localizeDigits} from '../../../shared/arabic.mjs';
import {useReel} from '../lib/context';

/** RTL text block. Isolates Latin runs with <bdi>, applies the reel's digit system, never letter-spaces Arabic. */
export const ArabicText: React.FC<{text: string; style?: React.CSSProperties; digits?: boolean; as?: 'div' | 'span'}> = ({text, style, digits = true, as = 'div'}) => {
  const {digits: system} = useReel();
  const runs = splitBidi(digits ? localizeDigits(text, system) : text);
  const Tag = as as any;
  return (
    <Tag dir="rtl" lang="ar" style={{letterSpacing: 0, unicodeBidi: 'plaintext', whiteSpace: 'pre-line', textAlign: 'right', ...style}}>
      {runs.map((r: {text: string; latin: boolean}, i: number) => (r.latin ? <bdi key={i} dir="ltr">{r.text}</bdi> : <React.Fragment key={i}>{r.text}</React.Fragment>))}
    </Tag>
  );
};
