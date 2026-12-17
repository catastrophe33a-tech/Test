import React from 'react';
import {AbsoluteFill, random, useCurrentFrame} from 'remotion';
import {useReel} from '../lib/context';

export const Backdrop: React.FC<{background?: string}> = ({background}) => {
  const {theme} = useReel();
  const bg = !background || background === 'theme' ? theme.ink : background === 'paper' ? theme.paper : background === 'transparent' ? 'transparent' : (theme[background] as string) ?? background;
  return <AbsoluteFill style={{background: bg}} />;
};

/** Film grain (seeded per frame, deterministic) + vignette over the whole reel. */
export const Finish: React.FC = () => {
  const frame = useCurrentFrame();
  const {theme} = useReel();
  const seed = Math.floor(random(`g${frame}`) * 1000);
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <svg width="100%" height="100%" style={{position: 'absolute', opacity: theme.grain as number, mixBlendMode: 'overlay'}}>
        <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={seed} /></filter>
        <rect width="100%" height="100%" filter="url(#grain)" />
      </svg>
      <AbsoluteFill style={{background: `radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,${theme.vignette}) 100%)`}} />
    </AbsoluteFill>
  );
};
