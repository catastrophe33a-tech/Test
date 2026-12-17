import React from 'react';
import {Audio, Sequence, staticFile, useVideoConfig} from 'remotion';
import type {SfxCue} from '../lib/types';

/** Library names map to files generated locally by scripts/make-sfx.sh into <project>/audio/sfx/. */
export const resolveSfx = (src: string) => (src.includes('/') || src.includes('.') ? src : `audio/sfx/${src}.wav`);

export const SfxTrack: React.FC<{cues?: SfxCue[]; enabled: boolean}> = ({cues, enabled}) => {
  const {fps} = useVideoConfig();
  if (!enabled || !cues?.length) return null;
  return (
    <>
      {cues.map((c, i) => (
        <Sequence key={i} from={Math.round(c.at * fps)} layout="none" name={`sfx:${c.src}`}>
          <Audio src={staticFile(resolveSfx(c.src))} volume={c.gain ?? 0.6} />
        </Sequence>
      ))}
    </>
  );
};
