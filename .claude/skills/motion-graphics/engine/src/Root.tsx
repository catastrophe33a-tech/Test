import React from 'react';
import {Composition} from 'remotion';
import {Main, calculateMetadata} from './Main';
import type {MainProps, Storyboard} from './lib/types';
import demo from './demo-storyboard.json';

const defaultProps: MainProps = {storyboard: demo as unknown as Storyboard};

export const Root: React.FC = () => (
  <>
    {/* Whole storyboard, transitions included. */}
    <Composition id="Storyboard" component={Main} width={1920} height={1080} fps={30} durationInFrames={300}
      defaultProps={defaultProps} calculateMetadata={calculateMetadata} />
    {/* One scene, standalone: pass --props with {storyboard, sceneId}. */}
    <Composition id="Scene" component={Main} width={1920} height={1080} fps={30} durationInFrames={150}
      defaultProps={{...defaultProps, sceneId: (demo as any).scenes[0].id}} calculateMetadata={calculateMetadata} />
  </>
);
