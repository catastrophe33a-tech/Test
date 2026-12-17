import React from 'react';
import {Composition} from 'remotion';
import {JurfReel} from './Video';
import {VIDEO} from './scenes';

export const RemotionRoot: React.FC = () => (
  <Composition
    id="JurfReel"
    component={JurfReel}
    durationInFrames={VIDEO.durationInFrames}
    fps={VIDEO.fps}
    width={VIDEO.width}
    height={VIDEO.height}
  />
);
