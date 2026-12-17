import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useVideoConfig, type CalculateMetadataFunction} from 'remotion';
import {TransitionSeries, linearTiming} from '@remotion/transitions';
import {Backdrop, FinishingLayer} from './components/Backdrop';
import {Camera} from './components/Camera';
import {SfxTrack} from './components/Sfx';
import {presentationFor} from './components/transitions';
import {MGProvider} from './lib/context';
import {FORMATS} from './lib/formats';
import {resolveTheme} from './lib/theme';
import {sceneStarts, totalSeconds, transitionSec, validateStoryboard} from './lib/timing';
import type {Format, MainProps, SceneBase} from './lib/types';
import {SCENES} from './scenes/registry';

const formatOf = (w: number, h: number): Format => (w > h ? '16:9' : w < h ? '9:16' : '1:1');

const SceneShell: React.FC<{scene: SceneBase; sfx: boolean}> = ({scene, sfx}) => {
  const Comp = SCENES[scene.type];
  const {width, height} = useVideoConfig();
  // Per-format prop overrides: {"overrides": {"9:16": {...props}}} shallow-merges into props.
  const props = {...(scene.props ?? {}), ...(scene.overrides?.[formatOf(width, height)] ?? {})};
  const isGrid = ['bar-chart', 'line-chart', 'timeline', 'diagram'].includes(scene.type) && scene.background !== 'paper';
  return (
    <AbsoluteFill>
      {scene.type !== 'collage' ? <Backdrop kind={scene.background ?? (scene.type === 'lower-third' ? 'transparent' : 'theme')} grid={isGrid && scene.props?.grid !== false} /> : null}
      <Camera spec={scene.camera} duration={scene.duration}>
        <Comp props={props} duration={scene.duration} />
      </Camera>
      <SfxTrack cues={scene.sfx} enabled={sfx} />
    </AbsoluteFill>
  );
};

export const Main: React.FC<MainProps> = ({storyboard, sceneId, alpha}) => {
  const {fps} = useVideoConfig();
  const sb = storyboard;
  const theme = resolveTheme(sb.meta.theme, sb.theme);
  const errors = validateStoryboard(sb, Object.keys(SCENES));
  if (errors.length) throw new Error('Invalid storyboard:\n' + errors.join('\n'));
  const ctx = {theme, direction: sb.meta.direction ?? 'ltr', alpha: !!alpha} as const;
  const f = (s: number) => Math.max(1, Math.round(s * fps));

  // Single-scene render: used to drop motion graphics between B-roll clips.
  if (sceneId) {
    const idx = sb.scenes.findIndex((s) => s.id === sceneId);
    if (idx < 0) throw new Error(`sceneId "${sceneId}" not in storyboard`);
    const scene = sb.scenes[idx];
    const start = sceneStarts(sb)[idx];
    return (
      <MGProvider value={ctx}>
        <AbsoluteFill>
          <SceneShell scene={scene} sfx />
          {sb.meta.voiceover && !alpha ? (
            <Audio src={staticFile(sb.meta.voiceover)} startFrom={f(start)} volume={sb.meta.voiceoverGain ?? 1} />
          ) : null}
          <FinishingLayer />
        </AbsoluteFill>
      </MGProvider>
    );
  }

  return (
    <MGProvider value={ctx}>
      <AbsoluteFill style={{background: alpha ? 'transparent' : theme.bg}}>
        <TransitionSeries>
          {sb.scenes.flatMap((scene, i) => {
            const pres = presentationFor(scene.transition, theme.paper);
            const tr = transitionSec(scene, i);
            const items: React.ReactNode[] = [];
            if (i > 0 && pres && tr > 0) {
              items.push(<TransitionSeries.Transition key={`t-${scene.id}`} presentation={pres} timing={linearTiming({durationInFrames: f(tr)})} />);
            }
            items.push(
              <TransitionSeries.Sequence key={scene.id} durationInFrames={f(scene.duration)} name={`${scene.id} · ${scene.type}`}>
                <SceneShell scene={scene} sfx />
              </TransitionSeries.Sequence>,
            );
            return items;
          })}
        </TransitionSeries>
        {sb.meta.voiceover ? <Audio src={staticFile(sb.meta.voiceover)} volume={sb.meta.voiceoverGain ?? 1} /> : null}
        {sb.meta.music ? (
          <Sequence layout="none">
            <Audio src={staticFile(sb.meta.music.src)} loop
              volume={sb.meta.voiceover ? sb.meta.music.duckTo ?? 0.15 : sb.meta.music.gain ?? 0.4} />
          </Sequence>
        ) : null}
        <FinishingLayer />
      </AbsoluteFill>
    </MGProvider>
  );
};

export const calculateMetadata: CalculateMetadataFunction<MainProps> = ({props}) => {
  const fps = props.storyboard.meta.fps ?? 30;
  const format = props.format ?? props.storyboard.meta.format ?? '16:9';
  const dims = FORMATS[format] ?? FORMATS['16:9'];
  let seconds = totalSeconds(props.storyboard);
  if (props.sceneId) {
    const s = props.storyboard.scenes.find((x) => x.id === props.sceneId);
    seconds = s?.duration ?? 1;
  }
  return {fps, durationInFrames: Math.max(1, Math.round(seconds * fps)), width: dims.width, height: dims.height};
};
