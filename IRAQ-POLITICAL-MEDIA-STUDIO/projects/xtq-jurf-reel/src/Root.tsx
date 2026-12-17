import React from 'react';
import {Composition} from 'remotion';
import {JurfReel} from './Video';
import {VIDEO} from './scenes';

/** The composition on its own, so the studio engine (engine/src/Root.tsx) can register it next to `Reel`. */
export const JurfReelComposition: React.FC = () => (
  <Composition
    id="JurfReel"
    component={JurfReel}
    durationInFrames={VIDEO.durationInFrames}
    fps={VIDEO.fps}
    width={VIDEO.width}
    height={VIDEO.height}
  />
);

/** Standalone root (src/index.ts), kept from the imported project: `npx remotion studio projects/xtq-jurf-reel/src/index.ts`. */
export const RemotionRoot: React.FC = () => <JurfReelComposition />;
