import React, {createContext, useContext} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import type {Digits, Tone} from './types';
import {resolveTheme, type Theme} from '../brand/tokens';

export interface ReelCtx {theme: Theme; digits: Digits; tone: Tone; guides: boolean; synthetic: boolean}

const Ctx = createContext<ReelCtx>({theme: resolveTheme(), digits: 'arab', tone: 'standard', guides: false, synthetic: false});

export const ReelProvider: React.FC<{value: ReelCtx; children: React.ReactNode}> = ({value, children}) => (
  <Ctx.Provider value={value}>{children}</Ctx.Provider>
);
export const useReel = () => useContext(Ctx);

/** Scene-local time in seconds. */
export function useT(): number {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return frame / fps;
}
