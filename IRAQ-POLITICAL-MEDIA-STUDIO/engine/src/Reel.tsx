import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useVideoConfig} from 'remotion';
import {TransitionSeries, linearTiming} from '@remotion/transitions';
import {fade} from '@remotion/transitions/fade';
import {slide} from '@remotion/transitions/slide';
import {wipe} from '@remotion/transitions/wipe';
import {toFrames, transitionFrames} from '../../shared/timeline.mjs';
import {ensureFonts} from './brand/fonts';
import {resolveTheme} from './brand/tokens';
import {ReelProvider} from './lib/context';
import {SCENES} from './scenes/registry';
import {Backdrop, Finish} from './components/Backdrop';
import {BrandFrame} from './components/BrandFrame';
import {Captions} from './components/Captions';
import {AuthorLine} from './components/AuthorLine';
import type {ReelInput, Scene, Transition} from './lib/types';

ensureFonts();

// RTL reading order: the next scene enters from the left edge (like turning a page in an Arabic book).
function presentation(tr: Transition) {
  const dir = tr.direction ?? 'from-left';
  if (tr.type === 'slide' || tr.type === 'push') return slide({direction: dir});
  if (tr.type === 'wipe') return wipe({direction: dir});
  return fade();
}

const SceneBody: React.FC<{scene: Scene}> = ({scene}) => {
  const C = SCENES[scene.type];
  const {fps} = useVideoConfig();
  return (
    <AbsoluteFill>
      <Backdrop background={scene.background} />
      {C ? <C props={scene.props ?? {}} duration={scene.duration} /> : <AbsoluteFill style={{color: 'red', fontSize: 60, padding: 100}}>unknown scene type: {scene.type}</AbsoluteFill>}
      {(scene.sfx ?? []).map((s, i) => (
        <Sequence key={i} from={Math.round(s.at * fps)} layout="none"><Audio src={staticFile(s.src)} volume={s.gain ?? 0.8} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};

/** Full reel: scenes with overlapping transitions + persistent brand frame + captions + VO. */
export const Reel: React.FC<ReelInput> = ({reel, captions = [], guides = false, sceneId}) => {
  const {fps} = useVideoConfig();
  const m = reel.meta;
  const ctx = {theme: resolveTheme(reel.theme), digits: m.digits ?? 'arab', tone: m.tone ?? 'standard', guides, synthetic: !!m.synthetic};
  const scenes = sceneId ? reel.scenes.filter((s) => s.id === sceneId) : reel.scenes;
  return (
    <ReelProvider value={ctx}>
      <AbsoluteFill style={{background: ctx.theme.ink}}>
        <TransitionSeries>
          {scenes.flatMap((s, i) => {
            const items = [];
            const tf = transitionFrames(scenes, i, fps);
            if (tf > 0) items.push(<TransitionSeries.Transition key={`t-${s.id}`} presentation={presentation(s.transition!) as any} timing={linearTiming({durationInFrames: tf})} />);
            items.push(<TransitionSeries.Sequence key={s.id} durationInFrames={toFrames(s.duration, fps)}><SceneBody scene={s} /></TransitionSeries.Sequence>);
            return items;
          })}
        </TransitionSeries>
        <Finish />
        {m.captions !== false && !sceneId ? <Captions captions={captions} /> : null}
        <BrandFrame category={m.category} format={m.format} label={m.label} progress={m.progress !== false && !sceneId} />
        {m.author && !sceneId ? <AuthorLine author={m.author} /> : null}
        {m.voiceover && !sceneId ? <Audio src={staticFile(m.voiceover)} volume={m.voiceoverGain ?? 1} /> : null}
      </AbsoluteFill>
    </ReelProvider>
  );
};
