import {Easing, interpolate} from 'remotion';

export const EASES: Record<string, (t: number) => number> = {
  editorial: Easing.bezier(0.16, 1, 0.3, 1),
  outCubic: Easing.out(Easing.cubic),
  inOutCubic: Easing.inOut(Easing.cubic),
  inOutSine: Easing.inOut(Easing.sin),
  outBack: Easing.out(Easing.back(1.4)),
  linear: (t) => t,
};

/** Progress 0..1 of an animation starting at `start` seconds lasting `dur` seconds. */
export function prog(tSec: number, start: number, dur: number, ease = 'editorial'): number {
  return interpolate(tSec, [start, start + Math.max(dur, 0.001)], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASES[ease] ?? EASES.editorial,
  });
}
