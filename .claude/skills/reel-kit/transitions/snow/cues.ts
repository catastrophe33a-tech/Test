import type {FxName} from './engine';

/** at: ثواني من أول الانتقال (سالب = قبله). afterHold: ينتظر وراء التجمّد مال shake. v: علو الصوت. */
export type Cue = {file: string; at: number; v: number; afterHold?: boolean};

// أي صوت يركب على أي انتقال. الأسماء ملفات بمجلد sfx.
export const CUES: Record<FxName, Cue[]> = {
  ballAction: [{file: 'glitch-burst', at: 0, v: 0.5}],
  pixelSorter: [{file: 'pixel-melt', at: 0, v: 0.6}],
  hotspots: [{file: 'flash-pop', at: 0, v: 0.6}, {file: 'light-bloom', at: 0.2, v: 0.5}],
  mosaic: [{file: 'ticks', at: 0, v: 0.6}],
  stretchWipe: [{file: 'whip', at: -0.06, v: 0.7}],
  fanWipe: [{file: 'whoosh-short', at: 0, v: 0.7}],
  shake: [{file: 'whip', at: -0.08, v: 0.6}, {file: 'boom', at: 0.125, v: 0.8, afterHold: true}],
  dust: [{file: 'whoosh-deep', at: 0, v: 0.6}, {file: 'dust-puff', at: 0.35, v: 0.7}],
  streakWipe: [{file: 'whoosh-short', at: -0.04, v: 0.7}],
  minimax: [{file: 'zap-invert', at: 0.12, v: 0.55}],
  oneFramers: [{file: 'glitch-burst', at: 0, v: 0.45}],
  trapcode: [{file: 'light-streaks', at: 0, v: 0.55}],
};
