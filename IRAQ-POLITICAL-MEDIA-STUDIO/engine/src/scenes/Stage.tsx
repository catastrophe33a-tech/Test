import React from 'react';
import {AbsoluteFill} from 'remotion';
import {SAFE} from '../brand/tokens';

/** Content area inside the safe zone, RTL flow. */
export const Stage: React.FC<{children: React.ReactNode; justify?: 'center' | 'flex-start' | 'flex-end'; gap?: number}> = ({children, justify = 'center', gap = 36}) => (
  <AbsoluteFill dir="rtl" style={{paddingTop: SAFE.top + 130, paddingBottom: SAFE.bottom + 20, paddingRight: SAFE.left, paddingLeft: SAFE.right, display: 'flex', flexDirection: 'column', justifyContent: justify, gap}}>
    {children}
  </AbsoluteFill>
);

export type SceneFC = React.FC<{props: Record<string, any>; duration: number}>;
