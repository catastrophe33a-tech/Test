import React, {createContext, useContext} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import type {Theme} from './types';

export interface MGContext {
  theme: Theme;
  direction: 'ltr' | 'rtl';
  alpha: boolean;
}

const Ctx = createContext<MGContext | null>(null);
export const MGProvider: React.FC<{value: MGContext; children: React.ReactNode}> = ({value, children}) => (
  <Ctx.Provider value={value}>{children}</Ctx.Provider>
);
export const useMG = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('useMG outside MGProvider');
  return v;
};

/** Current time in seconds, relative to the enclosing Sequence (i.e. the scene). */
export const useT = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return frame / fps;
};

/**
 * Responsive layout. `u` is one "design pixel" on a 1080-short-side canvas, so
 * sizes written as n*u look the same in 16:9, 9:16 and 1:1.
 */
export const useLayout = () => {
  const {width, height} = useVideoConfig();
  const u = Math.min(width, height) / 1080;
  const vertical = height > width;
  const square = height === width;
  // title-safe margins: 5% horizontal, 6% vertical (9:16 keeps room for platform UI)
  const padX = width * (vertical ? 0.07 : 0.06);
  const padTop = height * (vertical ? 0.12 : 0.08);
  const padBottom = height * (vertical ? 0.18 : 0.08);
  return {width, height, u, vertical, square, padX, padTop, padBottom};
};
