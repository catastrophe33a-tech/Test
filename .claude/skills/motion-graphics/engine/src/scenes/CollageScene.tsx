import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Cutout, type CutoutLayer} from '../components/Cutout';
import {PaperTexture} from '../components/Backdrop';
import {KineticWords, autoCues} from '../components/Text';
import {tween} from '../lib/easing';
import {useLayout, useMG, useT} from '../lib/context';
import type {Format} from '../lib/types';

/**
 * Editorial collage: layered paper cut-outs with depth-based parallax, torn edges,
 * tape, halftone, plus an optional kinetic headline on top.
 * Images come from the shared project folder (assets/...), e.g. cut-outs made by
 * the collage-broll-explainers skill.
 */
export const CollageScene: React.FC<{props: any; duration: number}> = ({props, duration}) => {
  const t = useT();
  const {theme} = useMG();
  const {width, padX, padBottom, vertical} = useLayout();
  const {height} = useLayout();
  const fmt: Format = width > height ? '16:9' : width < height ? '9:16' : '1:1';
  // each layer may carry per-format geometry: {"x": .3, "9:16": {"x": .5, "y": .3, "w": .7}}
  const layers: CutoutLayer[] = (props.layers ?? []).map((l: any) => ({...l, ...(l[fmt] ?? {})}));
  const travel = props.parallax ?? 0.05;
  const parallax = -tween(t, 0, duration, -0.5, 0.5, 'linear') * travel * width;
  const sorted = layers.map((l, i) => ({l, i})).sort((a, b) => (a.l.depth ?? 0.5) - (b.l.depth ?? 0.5));
  return (
    <AbsoluteFill>
      {props.paperBackground !== false ? (
        <AbsoluteFill style={{background: props.backgroundColor ?? theme.paper}}>
          <PaperTexture opacity={0.6} />
        </AbsoluteFill>
      ) : null}
      {sorted.map(({l, i}) => <Cutout key={i} layer={l} index={i} parallax={parallax} />)}
      {props.headline ? (
        <AbsoluteFill style={{justifyContent: 'flex-end', padding: `0 ${padX}px ${padBottom}px`}}>
          <div style={{alignSelf: 'flex-start', background: props.headlineBg ?? theme.accent, padding: '0.15em 0.35em', transform: 'rotate(-1.5deg)'}}>
            <KineticWords words={autoCues(props.headline, props.headlineAt ?? 1.0, 4)} style="stomp" size={vertical ? 78 : 84} color={props.headlineColor ?? '#ffffff'}
              align="left" uppercase font="display" weight={900} />
          </div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
