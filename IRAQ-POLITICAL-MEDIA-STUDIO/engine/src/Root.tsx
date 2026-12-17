import React from 'react';
import {Composition, type CalculateMetadataFunction} from 'remotion';
import {layout} from '../../shared/timeline.mjs';
import {tokens} from './brand/tokens';
import {Reel} from './Reel';
import {TypeSpecimen} from './TypeSpecimen';
import type {ReelInput} from './lib/types';
import example from '../../projects/example-budget-explainer/reel.json';
// Custom-composition projects (their own scene files, studio brand chrome).
import {JurfReelComposition} from '../../projects/xtq-jurf-reel/src/Root';

const {width, height, fps} = tokens.canvas;

const calc: CalculateMetadataFunction<ReelInput> = ({props}) => {
  const f = props.reel.meta.fps ?? fps;
  const scenes = props.sceneId ? props.reel.scenes.filter((s) => s.id === props.sceneId) : props.reel.scenes;
  return {durationInFrames: layout(scenes, f).total, fps: f, width, height};
};

export const Root: React.FC = () => (
  <>
    <Composition id="Reel" component={Reel as any} width={width} height={height} fps={fps} durationInFrames={300}
      defaultProps={{reel: example as any, captions: [], guides: false} satisfies ReelInput} calculateMetadata={calc as any} />
    <Composition id="TypeSpecimen" component={TypeSpecimen} width={width} height={height} fps={fps} durationInFrames={1} />
    <JurfReelComposition />
  </>
);
