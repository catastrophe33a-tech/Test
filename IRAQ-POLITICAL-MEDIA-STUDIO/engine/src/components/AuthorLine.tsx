import React from 'react';
import {SAFE, typeStyle} from '../brand/tokens';
import {useReel} from '../lib/context';
import {ArabicText} from './ArabicText';

/** Opinion reels: the author is named on screen for the whole reel (style guide §2). */
export const AuthorLine: React.FC<{author: string}> = ({author}) => {
  const {theme} = useReel();
  return (
    <ArabicText text={`بقلم: ${author}`} style={{position: 'absolute', top: SAFE.top + 96, right: SAFE.left, left: SAFE.right, ...typeStyle(theme, 'source'), fontSize: 24, color: theme.muted}} />
  );
};
