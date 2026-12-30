import React from 'react';
import {Audio, Sequence, staticFile, useVideoConfig} from 'remotion';
import {FX} from './engine';
import {CUES, Cue} from './cues';
import {SnowProps, SnowTransition} from './SnowTransition';

/** انتقال ويا صوته. sfx: مجلد الأصوات داخل public. cues: أصوات غيرها، أو [] بلا صوت. volume: يعلّي أو يخفّض الكل. */
export const SnowCut: React.FC<SnowProps & {sfx?: string; cues?: Cue[]; volume?: number}> = ({sfx = 'sfx', cues, volume = 1, ...p}) => {
  const {fps} = useVideoConfig(), speed = p.speed ?? 1, spec = FX[p.name];
  return <>
    <SnowTransition {...p} />
    {(cues ?? CUES[p.name]).map((c, i) => {
      const wait = c.afterHold && spec.hold ? (p.hold ?? spec.hold) / 24 : 0;
      return <Sequence key={i} from={Math.round(p.at + ((c.at + wait) * fps) / speed)} layout="none" name={c.file}>
        <Audio src={staticFile(`${sfx}/${c.file}.wav`)} volume={Math.min(1, c.v * volume)} />
      </Sequence>;
    })}
  </>;
};
