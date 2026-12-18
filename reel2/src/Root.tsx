import React from 'react';
import {Composition} from 'remotion';
import {Reel2} from './Reel2';

// 9:16, 5 s, 30 fps — the collage-broll-explainers default delivery spec.
export const RemotionRoot: React.FC = () => (
  <Composition id="Reel2" component={Reel2} durationInFrames={150} fps={30} width={1080} height={1920} />
);
