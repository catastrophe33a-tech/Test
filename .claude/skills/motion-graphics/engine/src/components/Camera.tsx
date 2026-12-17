import React from 'react';
import {AbsoluteFill, useVideoConfig} from 'remotion';
import {lerp, tween} from '../lib/easing';
import {useT} from '../lib/context';
import type {CameraSpec} from '../lib/types';

/**
 * Virtual camera over a whole scene: push-in / pull-out / pan / dutch roll,
 * plus optional slow drift. x/y are fractions of the frame (0.05 = 5% pan).
 */
export const Camera: React.FC<{spec?: CameraSpec; duration: number; children: React.ReactNode}> = ({
  spec,
  duration,
  children,
}) => {
  const t = useT();
  const {width, height} = useVideoConfig();
  if (!spec) return <AbsoluteFill>{children}</AbsoluteFill>;
  const p = tween(t, 0, duration, 0, 1, spec.ease ?? 'inOutSine');
  const f = spec.from ?? {};
  const to = spec.to ?? {};
  const scale = lerp(f.scale ?? 1, to.scale ?? f.scale ?? 1, p);
  const x = lerp(f.x ?? 0, to.x ?? f.x ?? 0, p) * width;
  const y = lerp(f.y ?? 0, to.y ?? f.y ?? 0, p) * height;
  const r = lerp(f.rotate ?? 0, to.rotate ?? f.rotate ?? 0, p);
  const d = spec.drift ?? 0;
  const dx = d * Math.sin(t * 0.9) * width * 0.004;
  const dy = d * Math.cos(t * 0.7) * height * 0.004;
  return (
    <AbsoluteFill
      style={{transform: `translate(${x + dx}px, ${y + dy}px) scale(${scale}) rotate(${r}deg)`, transformOrigin: '50% 50%'}}
    >
      {children}
    </AbsoluteFill>
  );
};

/** Parallax layer: shifts with camera progress proportionally to depth (0 = background, 1 = foreground). */
export const useParallax = (depth: number, duration: number, travel = 0.04) => {
  const t = useT();
  const {width} = useVideoConfig();
  const p = tween(t, 0, duration, -0.5, 0.5, 'linear');
  return {transform: `translateX(${-p * travel * width * depth}px) scale(${1 + depth * 0.02 * (p + 0.5)})`};
};
