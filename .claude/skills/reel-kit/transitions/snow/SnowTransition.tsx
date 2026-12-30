import React, {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, OffthreadVideo, continueRender, delayRender, cancelRender, useCurrentFrame, useVideoConfig} from 'remotion';
import {FX, FxName, SnowEngine, fxLength} from './engine';

export type Clip = {src: string; type?: 'image' | 'video'; /** 0..1: وين يبقى التركيز لمن تنقص الصورة */ focus?: [number, number]; /** لازم كادر البداية للفيديو */ startFrom?: number; zoom?: number};
export type SnowProps = {
  name: FxName;
  from: Clip | null; // null = أسود (للطبقات الشفافة)
  to: Clip | null;
  /** الكادر اللي يبدي بيه الانتقال داخل هذا الـ Sequence */
  at: number;
  /** كم كادر (على 24) يبقى التجمّد، للـ shake و minimax و dust بس. بدونه نفس الريل */
  hold?: number;
  /** أسود وأبيض مثل الريل. false يخلي الألوان */
  mono?: boolean;
  seed?: number;
  /** مكان الضوء 0..1. بدونه ينختار أفتح مكان بالصورة الجديدة */
  hot?: [number, number];
  /** 1 = سرعة الريل، 0.25 = أبطأ أربع مرات */
  speed?: number;
};

/** طول الانتقال بكادرات مشروعك */
export const snowDuration = (name: FxName, fps: number, hold?: number, speed = 1) => Math.ceil((fxLength(name, hold) * fps) / 24 / speed);

const useImage = (c: Clip | null) => {
  const [img, set] = useState<HTMLImageElement | null>(null);
  const src = c && c.type !== 'video' ? c.src : null;
  useEffect(() => { if (!src) return; const h = delayRender('load ' + src); const i = new Image(); i.crossOrigin = 'anonymous'; i.src = src;
    i.decode().then(() => { set(i); continueRender(h); }).catch((e) => cancelRender(e)); }, [src]);
  return img;
};

export const SnowTransition: React.FC<SnowProps> = ({name, from, to, at, hold, mono = true, seed = 1, hot, speed = 1}) => {
  const frame = useCurrentFrame(); const {fps, width, height} = useVideoConfig();
  const cv = useRef<HTMLCanvasElement>(null); const eng = useRef<SnowEngine | null>(null); const up = useRef<[any, any]>([undefined, undefined]);
  const a = useImage(from), b = useImage(to);
  const f = Math.floor(((frame - at) * 24 * speed) / fps + 1e-6);
  const paint = useCallback(() => { if (!cv.current) return; if (!eng.current) eng.current = new SnowEngine(cv.current, width, height); const e = eng.current;
    ([[from, a], [to, b]] as const).forEach(([c, i], n) => { if (c?.type === 'video') return; const key = i ?? (c ? undefined : null); if (key !== undefined && up.current[n] !== key) { e.set(n as 0 | 1, i, c?.focus?.[0], c?.focus?.[1], c?.zoom); up.current[n] = key; } });
    e.draw(name, f, {hold, mono, seed, hot}); }, [a, b, f, name, hold, mono, seed, hot, width, height, from, to]);
  useLayoutEffect(paint, [paint]);
  const vid = (c: Clip | null, n: 0 | 1) => c?.type === 'video' ? <OffthreadVideo muted src={c.src} trimBefore={c.startFrom} style={{opacity: 0, position: 'absolute'}} crossOrigin="anonymous"
    onVideoFrame={(v) => { if (!eng.current && cv.current) eng.current = new SnowEngine(cv.current, width, height); eng.current?.set(n, v, c.focus?.[0], c.focus?.[1], c.zoom); eng.current?.draw(name, f, {hold, mono, seed, hot}); }} /> : null;
  return <AbsoluteFill style={{backgroundColor: 'black'}}>{vid(from, 0)}{vid(to, 1)}<canvas ref={cv} style={{width: '100%', height: '100%'}} /></AbsoluteFill>;
};
export {FX, fxLength}; export type {FxName};
