import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Audio, Easing, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {geoMercator, geoPath} from 'd3-geo';
import {feature} from 'topojson-client';
import world from 'world-atlas/countries-50m.json';
import '@fontsource/cairo/arabic-900.css';
import '@fontsource/cairo/latin-900.css';
import '@fontsource/cairo/arabic-600.css';
import '@fontsource/cairo/latin-600.css';
import {places, reel} from './reel-data.mjs';

const CREAM = '#F4EAD5';
const INK = '#16130F';
const RED = '#D7261E';
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ease = (t: number, a: number, b: number, from = 0, to = 1) => interpolate(t, [a, b], [from, to], {...clamp, easing: Easing.out(Easing.cubic)});
const pop = (t: number, at: number) => interpolate(t, [at, at + 0.28], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.7))});
const step = (t: number) => Math.floor(t * 12) / 12; // stop-motion: 12 poses per second
const shadow = '0 14px 22px rgba(0,0,0,.38)';

const ids = new Set(['368', '364', '760', '792', '682', '414', '400', '048', '634']);
const countries = (feature(world as any, (world as any).objects.countries) as any).features.filter((f: any) => ids.has(String(f.id)));
const ROAD: any = {type: 'LineString', coordinates: [places.BAGHDAD, [44.55, 32.6], [45.0, 31.95], places.BATHA, [46.6, 30.85], places.BASRA]};

const MapView: React.FC<{line: any; t: number}> = ({line, t}) => {
  const [a, b] = line.cam;
  const k = interpolate(t, [0, line.d], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const mix = (i: number) => a[i] + (b[i] - a[i]) * k;
  const proj = geoMercator().center([mix(0), mix(1)]).scale(mix(2)).translate([540, 760]);
  const path = geoPath(proj);
  const at = (name: string) => proj((places as any)[name])!;
  const [x1, y1] = at('BATHA');
  const [x2, y2] = at('JURF');
  return (
    <svg width={1080} height={1920} style={{position: 'absolute'}}>
      <defs>
        <pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="6" cy="6" r="2.6" fill="rgba(0,0,0,.16)" /></pattern>
      </defs>
      {countries.map((f: any) => (
        <path key={f.id} d={path(f) ?? ''} fill={String(f.id) === '368' ? CREAM : 'rgba(0,0,0,.22)'} stroke={String(f.id) === '368' ? '#fff' : 'rgba(255,255,255,.14)'} strokeWidth={String(f.id) === '368' ? 7 : 2} />
      ))}
      {countries.filter((f: any) => String(f.id) === '368').map((f: any) => <path key="d" d={path(f) ?? ''} fill="url(#dots)" />)}
      {line.road ? <path d={path(ROAD) ?? ''} fill="none" stroke={INK} strokeWidth={13} strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - ease(t, 0.2, 2.2)} /> : null}
      {line.link ? <line x1={x1} y1={y1} x2={x1 + (x2 - x1) * ease(t, 0.3, 1.3)} y2={y1 + (y2 - y1) * ease(t, 0.3, 1.3)} stroke={RED} strokeWidth={10} strokeDasharray="26 16" /> : null}
      {line.pins.map((p: string, i: number) => {
        const [name, label] = p.split(':');
        const [x, y] = at(name);
        const hot = i === line.pins.length - 1 || line.link;
        const s = pop(step(t), 0.25 + i * 0.35);
        const pulse = (t * 1.4) % 1;
        return (
          <g key={p} transform={`translate(${x} ${y})`}>
            {hot ? <circle r={20 + pulse * 70} fill="none" stroke={RED} strokeWidth={6} opacity={(1 - pulse) * s} /> : null}
            <g transform={`scale(${s})`}>
              <circle r={hot ? 22 : 15} fill={hot ? RED : INK} stroke="#fff" strokeWidth={6} />
              <text y={-44} textAnchor="middle" fontFamily="Cairo" fontWeight={900} fontSize={hot ? 54 : 42} fill={INK} stroke="#fff" strokeWidth={12} paintOrder="stroke" direction="rtl">{label}</text>
            </g>
          </g>
        );
      })}
    </svg>
  );
};

const CarTop: React.FC = () => (
  <g>
    <rect x={-62} y={-125} width={124} height={250} rx={34} fill="#EDE6D8" stroke="#fff" strokeWidth={6} />
    <path d="M-46 -62 L46 -62 L38 -22 L-38 -22Z M-38 62 L38 62 L46 94 L-46 94Z" fill={INK} />
    <rect x={-42} y={-14} width={84} height={68} rx={8} fill="#CFC6B3" />
  </g>
);
const DroneTop: React.FC = () => (
  <path d="M0 -70 L14 -20 L96 26 L96 44 L14 30 L12 58 L34 74 L34 84 L-34 84 L-34 74 L-12 58 L-14 30 L-96 44 L-96 26 L-14 -20Z" fill={INK} stroke={CREAM} strokeWidth={6} strokeLinejoin="round" />
);
const RoadTop: React.FC<{t: number; speed: number}> = ({t, speed}) => (
  <g>
    <rect x={270} width={540} height={1920} fill="#3A3733" />
    <rect x={288} width={8} height={1920} fill={CREAM} /><rect x={784} width={8} height={1920} fill={CREAM} />
    {Array.from({length: 14}, (_, i) => <rect key={i} x={533} y={((i * 160 + t * speed) % 2240) - 160} width={14} height={90} fill={CREAM} />)}
  </g>
);
const Tag: React.FC<{children: React.ReactNode}> = ({children}) => (
  <div style={{position: 'absolute', top: 262, left: 0, right: 0, textAlign: 'center'}}><span style={{background: 'rgba(0,0,0,.62)', color: CREAM, font: '600 30px Cairo', padding: '4px 22px', borderRadius: 6}}>{children}</span></div>
);

const Photo: React.FC<{label: string; x: number; y: number; w: number; h: number; rot: number; p: number; from?: number; labelTop?: boolean}> = ({label, x, y, w, h, rot, p, from = -1, labelTop}) => (
  <div style={{position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h, transform: `translateX(${(1 - p) * 1100 * from}px) rotate(${rot + (1 - p) * 12}deg)`, background: '#8E887C', border: `16px solid ${CREAM}`, boxShadow: shadow, display: 'flex', alignItems: labelTop ? 'flex-start' : 'center', paddingTop: labelTop ? 60 : 0, justifyContent: 'center', boxSizing: 'border-box',
    backgroundImage: 'radial-gradient(rgba(0,0,0,.34) 28%, transparent 30%)', backgroundSize: '14px 14px'}}>
    <div dir="rtl" style={{background: CREAM, color: INK, font: '600 36px Cairo', padding: '10px 20px', textAlign: 'center', maxWidth: '80%'}}>{label}<div style={{fontSize: 25, opacity: 0.6}}>مكان الصورة</div></div>
  </div>
);

const Visual: React.FC<{line: any; t: number}> = ({line, t}) => {
  const s = step(t);
  switch (line.visual) {
    case 'map':
      return <MapView line={line} t={t} />;
    case 'strike': {
      const hit = 1.2;
      const p = interpolate(t, [0, hit], [0, 1], {...clamp, easing: Easing.in(Easing.quad)});
      if (t < hit) return (
        <><svg width={1080} height={1920} style={{position: 'absolute'}}>
          <RoadTop t={t} speed={1500} />
          <g transform="translate(660 760) scale(1.25)"><CarTop /></g>
          <g transform={`translate(${800 - 140 * p} ${1900 - 960 * p}) scale(1.35)`}><DroneTop /></g>
        </svg><Tag>رسم توضيحي</Tag></>
      );
      const q = t - hit;
      const shake = Math.max(0, 1 - q / 0.8) * 34;
      return (
        <AbsoluteFill style={{background: INK, transform: `translate(${Math.sin(q * 90) * shake}px, ${Math.cos(q * 71) * shake}px)`}}>
          <Photo label="صورة حادث السيارة" x={540} y={800} w={940} h={860} rot={-3} p={1} />
          <AbsoluteFill style={{background: '#fff', opacity: interpolate(q, [0, 0.45], [1, 0], clamp)}} />
          <Tag>مؤثر صوتي</Tag>
        </AbsoluteFill>
      );
    }
    case 'path': {
      const p = ease(t, 0.6, 3.3);
      return (
        <><svg width={1080} height={1920} style={{position: 'absolute'}}>
          <rect y={960} width={1080} height={26} fill={INK} />
          <g transform="translate(300 960)">
            <path d="M-190 -30 L-190 -100 Q-185 -118 -150 -122 L-90 -130 L-30 -196 Q-20 -206 0 -206 L120 -206 Q138 -206 146 -192 L176 -128 Q200 -122 200 -96 L200 -30Z" fill={CREAM} stroke="#fff" strokeWidth={7} />
            <path d="M-62 -130 L-14 -184 L34 -184 L34 -130Z M50 -130 L50 -184 L112 -184 L136 -130Z" fill={INK} />
            <circle cx={-110} cy={-28} r={42} fill={INK} stroke={CREAM} strokeWidth={9} /><circle cx={118} cy={-28} r={42} fill={INK} stroke={CREAM} strokeWidth={9} />
          </g>
          <path d="M1120 560 Q820 800 452 796" fill="none" stroke={INK} strokeWidth={8} strokeDasharray="22 16" opacity={0.7} />
          <g transform={`translate(${(1 - p) ** 2 * 1120 + 2 * p * (1 - p) * 820 + p * p * 462} ${(1 - p) ** 2 * 560 + 2 * p * (1 - p) * 800 + p * p * 796}) rotate(-90) scale(.72)`}><DroneTop /></g>
        </svg><Tag>رسم توضيحي</Tag></>
      );
    }
    case 'number':
      return <div style={{position: 'absolute', top: 330, width: '100%', textAlign: 'center', font: '900 760px/1 Cairo', color: RED, transform: `scale(${interpolate(t, [0.1, 0.35], [2.4, 1], clamp)})`, opacity: t > 0.1 ? 1 : 0}}>4</div>;
    case 'photos': {
      const n = line.photos.length;
      return (
        <>
          {line.photos.map((label: string, i: number) => (
            <Photo key={label} label={label} x={n === 1 ? 540 : 400 + i * 280} y={n === 1 ? 710 : 600 + i * 260} w={n === 1 ? 760 : 640} h={n === 1 ? 760 : 500} rot={i ? 5 : -4} p={pop(s, i * line.d * 0.32)} from={i ? 1 : -1} labelTop={n > 1 && i === 0} />
          ))}
          {Array.from({length: line.shadows ?? 0}, (_, i) => (
            <svg key={i} viewBox="0 0 200 240" width={230} style={{position: 'absolute', left: 170 + i * 255, top: 900, transform: `translateY(${(1 - pop(s, 3.2 + i * 0.15)) * 1200}px)`}}>
              <path d="M100 20 a44 48 0 0 1 0 96 a44 48 0 0 1 0 -96 M10 235 Q14 130 100 130 Q186 130 190 235Z" fill={INK} stroke={CREAM} strokeWidth={8} />
            </svg>
          ))}
        </>
      );
    }
    case 'question':
      return <div style={{position: 'absolute', top: 260, width: '100%', textAlign: 'center', font: '900 820px/1.05 Cairo', color: CREAM, transform: `rotate(${-6 + Math.floor(t * 6) % 2 * 3}deg) scale(${1 + t * 0.05})`}}>؟</div>;
    case 'calendar':
      return (
        <div style={{position: 'absolute', left: 240, top: 380, width: 600, height: 640, background: CREAM, boxShadow: shadow, transform: `rotate(-3deg) scale(${pop(s, 0)})`, textAlign: 'center', color: INK}}>
          <div style={{background: RED, color: CREAM, font: '900 76px/150px Cairo'}}>ديسمبر</div>
          <div style={{font: '900 370px/460px Cairo'}}>18</div>
          <svg width={600} height={640} style={{position: 'absolute', left: 0, top: 0}}><path d="M90 220 L510 590 M510 220 L90 590" stroke={RED} strokeWidth={34} strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - ease(t, 1.4, 1.8)} opacity={t > 1.4 ? 0.88 : 0} /></svg>
        </div>
      );
    case 'brigades':
      return (
        <>{['45', '46', '47'].map((n, i) => (
          <div key={n} style={{position: 'absolute', left: 90 + i * 310, top: 520 + (i % 2) * 70, width: 280, height: 380, background: CREAM, boxShadow: shadow, transform: `rotate(${[-6, 3, 7][i]}deg) scale(${pop(s, 0.2 + i * 0.2)})`, textAlign: 'center', color: INK, font: '900 170px/290px Cairo'}}>
            {n}<div style={{font: '600 44px/40px Cairo'}}>لواء</div>
            <svg width={280} height={380} style={{position: 'absolute', left: 0, top: 0}}><line x1={20} y1={300} x2={20 + 240 * ease(t, 1.6 + i * 0.5, 1.9 + i * 0.5)} y2={300 - 220 * ease(t, 1.6 + i * 0.5, 1.9 + i * 0.5)} stroke={RED} strokeWidth={26} strokeLinecap="round" opacity={t > 1.6 + i * 0.5 ? 1 : 0} /></svg>
          </div>
        ))}</>
      );
    case 'rewind': {
      const past = interpolate(t, [0, 1.8], [reel.find((l) => l.id === 'why')!.t - 0.1, 0.5], clamp);
      const day = 21 - Math.min(3, Math.floor(t / 0.6));
      return (
        <AbsoluteFill>
          <AbsoluteFill style={{filter: 'grayscale(.7) contrast(1.15)', transform: `translateX(${Math.sin(t * 60) * 12}px) skewX(${Math.sin(t * 23) * 2}deg)`}}><Stage time={past} bare /></AbsoluteFill>
          <AbsoluteFill style={{background: 'repeating-linear-gradient(0deg, rgba(0,0,0,.42) 0 4px, transparent 4px 10px)'}} />
          {[0, 1, 2].map((i) => <div key={i} style={{position: 'absolute', width: '100%', height: 46 + i * 30, top: ((t * 1500 + i * 700) % 2100) - 120, background: 'rgba(255,255,255,.3)'}} />)}
          <div style={{position: 'absolute', top: 560, width: '100%', textAlign: 'center', font: '900 520px/1 Cairo', color: CREAM, textShadow: `12px 0 ${RED}, -12px 0 #1E8C9B`}}>{day}</div>
          <div style={{position: 'absolute', top: 1110, width: '100%', textAlign: 'center', font: '900 84px Cairo', color: CREAM}}>ديسمبر</div>
          <svg width={200} height={90} style={{position: 'absolute', top: 280, left: 440}}><path d="M95 5 L10 45 L95 85Z M190 5 L105 45 L190 85Z" fill={CREAM} /></svg>
        </AbsoluteFill>
      );
    }
    case 'end':
      return <div style={{position: 'absolute', top: 640, width: '100%', textAlign: 'center', font: '900 128px Cairo', color: CREAM, transform: `scale(${pop(s, 0.8)})`}}>@xtqreports</div>;
    default:
      return null;
  }
};

const Words: React.FC<{line: any; t: number}> = ({line, t}) => (
  <div dir="rtl" style={{position: 'absolute', top: line.visual === 'date' ? 720 : 1085, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26}}>
    {line.words.map(([text, at, hot]: [string, number, number], i: number) => {
      const p = pop(step(t), at);
      const size = line.visual === 'date' ? 158 : text.length > 18 ? 72 : text.length > 12 ? 92 : 108;
      return <div key={text} style={{background: hot ? RED : CREAM, color: hot ? '#fff' : INK, font: `900 ${size}px/1.6 Cairo`, padding: '0 34px', whiteSpace: 'nowrap', boxShadow: shadow, transform: `rotate(${i % 2 ? 1.5 : -2}deg) scale(${p ? 1.5 - 0.5 * p : 0})`, opacity: p > 0 ? 1 : 0}}>{text}</div>;
    })}
  </div>
);

const Stage: React.FC<{time: number; bare?: boolean}> = ({time, bare}) => {
  const line: any = [...reel].reverse().find((l) => l.t <= time + 1e-6) ?? reel[0];
  const t = time - line.t;
  return (
    <AbsoluteFill style={{background: line.bg, overflow: 'hidden'}}>
      <AbsoluteFill style={{backgroundImage: 'radial-gradient(rgba(0,0,0,.13) 22%, transparent 24%)', backgroundSize: '16px 16px'}} />
      <Visual line={line} t={t} />
      <Words line={line} t={t} />
      {bare || !line.say ? null : (
        <div dir="rtl" style={{position: 'absolute', top: 1490, left: 90, right: 90, textAlign: 'center'}}>
          <span style={{background: 'rgba(0,0,0,.72)', color: '#fff', font: '600 42px/1.7 Cairo', padding: '4px 18px', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone'}}>{line.say}</span>
        </div>
      )}
    </AbsoluteFill>
  );
};

export const Reel: React.FC = () => {
  const {fps} = useVideoConfig();
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all(['900', '600'].flatMap((w) => [document.fonts.load(`${w} 40px Cairo`, 'شنو'), document.fonts.load(`${w} 40px Cairo`, '18')])).then(() => continueRender(handle));
  }, [handle]);
  return (
    <AbsoluteFill>
      <Stage time={useCurrentFrame() / fps} />
      <Audio src={staticFile('reel-sfx.wav')} />
    </AbsoluteFill>
  );
};
