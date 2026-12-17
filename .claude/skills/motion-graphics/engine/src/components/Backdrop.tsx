import React from 'react';
import {AbsoluteFill, random, useCurrentFrame} from 'remotion';
import {useLayout, useMG} from '../lib/context';

/** Background plate: solid theme colour, paper stock, or transparent (overlay renders). */
export const Backdrop: React.FC<{kind?: string; grid?: boolean}> = ({kind = 'theme', grid}) => {
  const {theme, alpha} = useMG();
  const {u} = useLayout();
  if (kind === 'transparent' || (alpha && kind === 'theme')) return null;
  const color = kind === 'paper' ? theme.paper : kind === 'theme' ? theme.bg : kind;
  return (
    <AbsoluteFill style={{background: color}}>
      {kind === 'paper' ? <PaperTexture /> : null}
      {grid ? (
        <AbsoluteFill
          style={{
            backgroundImage: `linear-gradient(${theme.grid} 1px, transparent 1px), linear-gradient(90deg, ${theme.grid} 1px, transparent 1px)`,
            backgroundSize: `${60 * u}px ${60 * u}px`,
            opacity: 0.6,
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};

// Noise tiles are rasterised once by the browser and reused every frame (much cheaper than a
// full-frame SVG filter per frame).
const tile = (svg: string) => `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
const GRAIN_TILE = tile(
  '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="256" height="256" filter="url(#n)"/></svg>',
);
const PAPER_TILE = tile(
  '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><filter id="p"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" seed="7" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 0.55  0 0 0 0 0.50  0 0 0 0 0.42  0 0 0 -1.6 1.25"/></filter><rect width="512" height="512" filter="url(#p)"/></svg>',
);

/** Static fibre texture for paper backgrounds (procedural, no image assets needed). */
export const PaperTexture: React.FC<{opacity?: number}> = ({opacity = 0.5}) => (
  <AbsoluteFill style={{opacity, mixBlendMode: 'multiply', backgroundImage: PAPER_TILE, backgroundSize: '512px 512px'}} />
);

/** Film grain (tile offset re-randomised every 2 frames) + vignette. Adds a finished look. */
export const FinishingLayer: React.FC = () => {
  const {theme, alpha} = useMG();
  const frame = useCurrentFrame();
  if (alpha) return null;
  const seed = Math.floor(frame / 2);
  const ox = Math.floor(random(`gx${seed}`) * 256);
  const oy = Math.floor(random(`gy${seed}`) * 256);
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {theme.grain > 0 ? (
        <AbsoluteFill style={{opacity: theme.grain, mixBlendMode: 'overlay', backgroundImage: GRAIN_TILE, backgroundSize: '256px 256px',
          backgroundPosition: `${ox}px ${oy}px`}} />
      ) : null}
      {theme.vignette > 0 ? (
        <AbsoluteFill
          style={{background: `radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,${theme.vignette}) 100%)`}}
        />
      ) : null}
    </AbsoluteFill>
  );
};
