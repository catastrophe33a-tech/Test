import React from 'react';
import {AbsoluteFill} from 'remotion';
import type {TransitionPresentation, TransitionPresentationComponentProps} from '@remotion/transitions';
import {fade} from '@remotion/transitions/fade';
import {slide} from '@remotion/transitions/slide';
import {wipe} from '@remotion/transitions/wipe';
import type {TransitionSpec} from '../lib/types';

type P = {color: string};

/** Dip through a colour (white flash for impact, black for a beat). */
const FlashComp: React.FC<TransitionPresentationComponentProps<P>> = ({children, presentationDirection, presentationProgress, passedProps}) => {
  const entering = presentationDirection === 'entering';
  const sceneOpacity = entering ? Math.max(0, (presentationProgress - 0.5) * 2) : Math.max(0, 1 - presentationProgress * 2);
  const flash = 1 - Math.abs(presentationProgress - 0.5) * 2;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{opacity: sceneOpacity}}>{children}</AbsoluteFill>
      {entering ? <AbsoluteFill style={{background: passedProps.color, opacity: flash}} /> : null}
    </AbsoluteFill>
  );
};
export const flash = (color = '#ffffff'): TransitionPresentation<P> => ({component: FlashComp, props: {color}});

/** Torn-paper sheet sweeps across: pairs with collage B-roll. */
const PaperComp: React.FC<TransitionPresentationComponentProps<P>> = ({children, presentationDirection, presentationProgress, passedProps}) => {
  const p = presentationProgress;
  if (presentationDirection === 'exiting') return <AbsoluteFill>{children}</AbsoluteFill>;
  // entering scene revealed behind a jagged torn edge that sweeps left -> right, with a paper strip on the edge
  const edgePath = (offset: number) => {
    const pts: string[] = [];
    const edge = -10 + p * 130 + offset; // percent
    for (let i = 0; i <= 24; i++) {
      const y = (i / 24) * 100;
      const jag = (i % 2 === 0 ? 1.6 : -1.6) + Math.sin(i * 1.7 + offset) * 1.2;
      pts.push(`${edge + jag}% ${y}%`);
    }
    return `polygon(0% 0%, ${pts.join(', ')}, 0% 100%)`;
  };
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{clipPath: edgePath(1.4), background: passedProps.color, filter: 'drop-shadow(6px 0 10px rgba(0,0,0,0.35))'}} />
      <AbsoluteFill style={{clipPath: edgePath(0)}}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};
export const paper = (color = '#f3ecdc'): TransitionPresentation<P> => ({component: PaperComp, props: {color}});

export function presentationFor(spec: TransitionSpec | undefined, paperColor: string): TransitionPresentation<any> | null {
  if (!spec || spec.type === 'none') return null;
  const dir = spec.direction ?? 'from-right';
  switch (spec.type) {
    case 'fade': return fade();
    case 'slide': return slide({direction: dir});
    case 'push': return slide({direction: dir});
    case 'wipe': return wipe({direction: dir});
    case 'flash': return flash();
    case 'paper': return paper(paperColor);
    default: return fade();
  }
}
