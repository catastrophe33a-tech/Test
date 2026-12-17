import React from 'react';
import {AbsoluteFill, OffthreadVideo, Img, staticFile} from 'remotion';
import {prog} from '../lib/easing';
import {useReel, useT} from '../lib/context';
import {SAFE, typeStyle} from '../brand/tokens';
import {ArabicText} from '../components/ArabicText';
import type {SceneFC} from './Stage';

/**
 * broll: a clip slot. Filled by collage-broll-explainers output, own footage or licensed footage
 * (`ipms collage ingest` / `ipms library add`). Without `src` it renders a clearly labelled PENDING slate,
 * which `ipms render --final` refuses.
 * props: src (project-relative .mp4/.png/.jpg), fit (cover|contain), brief, overlay {text, kicker}, credit, illustrative
 */
export const Broll: SceneFC = ({props}) => {
  const t = useT();
  const {theme} = useReel();
  const isImg = props.src && /\.(png|jpe?g|webp|svg)$/i.test(props.src);
  return (
    <AbsoluteFill>
      {props.src ? (
        isImg ? <Img src={staticFile(props.src)} style={{width: '100%', height: '100%', objectFit: props.fit ?? 'cover', transform: `scale(${1 + 0.05 * prog(t, 0, 6, 'linear')})`}} />
          : <OffthreadVideo src={staticFile(props.src)} muted style={{width: '100%', height: '100%', objectFit: props.fit ?? 'cover', background: theme.paper}} />
      ) : (
        <AbsoluteFill style={{background: `repeating-linear-gradient(45deg, ${theme.inkSoft} 0 40px, ${theme.ink} 40px 80px)`, justifyContent: 'center', alignItems: 'center', padding: 120}}>
          <div dir="rtl" style={{border: `4px dashed ${theme.signal}`, padding: 40, borderRadius: 18, textAlign: 'center'}}>
            <div style={{...typeStyle(theme, 'h2'), color: theme.signal}}>لقطة B-roll قيد الإعداد</div>
            <ArabicText text={props.brief ?? ''} style={{...typeStyle(theme, 'body'), color: theme.text, marginTop: 16}} />
            <div style={{font: '30px monospace', color: theme.muted, marginTop: 20}}>PENDING B-ROLL</div>
          </div>
        </AbsoluteFill>
      )}
      {props.overlay?.text ? (
        <AbsoluteFill style={{justifyContent: 'flex-start', paddingTop: SAFE.top + 130, paddingRight: SAFE.left, paddingLeft: SAFE.right}}>
          <div dir="rtl" style={{background: theme.scrim, padding: '18px 28px', borderRadius: 14, alignSelf: 'flex-start', opacity: prog(t, props.overlay.at ?? 0.4, 0.4)}}>
            {props.overlay.kicker ? <ArabicText text={props.overlay.kicker} style={{...typeStyle(theme, 'label'), color: theme.signal}} /> : null}
            <ArabicText text={props.overlay.text} style={{...typeStyle(theme, 'h3'), color: theme.text}} />
          </div>
        </AbsoluteFill>
      ) : null}
      {props.illustrative || props.credit ? (
        <div dir="rtl" style={{position: 'absolute', bottom: SAFE.bottom - 60, right: SAFE.left, ...typeStyle(theme, 'source'), fontSize: 24, color: 'rgba(247,243,236,0.8)', textShadow: '0 1px 4px #000'}}>
          {[props.illustrative ? 'صورة توضيحية' : null, props.credit].filter(Boolean).join(' · ')}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
