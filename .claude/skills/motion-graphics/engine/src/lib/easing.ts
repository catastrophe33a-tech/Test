import {Easing, interpolate} from 'remotion';
import type {EaseName} from './types';

export const EASES: Record<EaseName, (t: number) => number> = {
  linear: Easing.linear,
  outCubic: Easing.bezier(0.33, 1, 0.68, 1),
  inOutCubic: Easing.bezier(0.65, 0, 0.35, 1),
  outQuart: Easing.bezier(0.25, 1, 0.5, 1),
  outQuint: Easing.bezier(0.22, 1, 0.36, 1),
  outExpo: Easing.bezier(0.16, 1, 0.3, 1),
  inOutExpo: Easing.bezier(0.87, 0, 0.13, 1),
  outBack: Easing.bezier(0.34, 1.56, 0.64, 1),
  inOutSine: Easing.bezier(0.37, 0, 0.63, 1),
  // fast attack, long settle: good for UI-like snaps (charts, labels)
  snap: Easing.bezier(0.7, 0, 0.1, 1),
  // documentary/editorial default: calm, confident deceleration
  editorial: Easing.bezier(0.2, 0.8, 0.2, 1),
};

export const ease = (name: EaseName | undefined) => EASES[name ?? 'editorial'] ?? EASES.editorial;

/**
 * Seconds-based tween. `t` is the current time in seconds; animates over [start, start+dur].
 */
export function tween(
  t: number,
  start: number,
  dur: number,
  from = 0,
  to = 1,
  e: EaseName = 'editorial',
): number {
  if (dur <= 0) return t >= start ? to : from;
  return interpolate(t, [start, start + dur], [from, to], {
    easing: ease(e),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
}

/** 0..1 progress with in/out: rises over `inDur` from `start`, falls over `outDur` ending at `end`. */
export function inOut(t: number, start: number, inDur: number, end: number, outDur: number, e: EaseName = 'editorial') {
  return Math.min(tween(t, start, inDur, 0, 1, e), tween(t, end - outDur, outDur, 1, 0, 'inOutCubic'));
}

export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
