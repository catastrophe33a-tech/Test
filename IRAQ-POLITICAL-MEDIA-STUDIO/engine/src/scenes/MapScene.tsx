import React, {useMemo} from 'react';
import {geoMercator, geoPath} from 'd3-geo';
import {feature} from 'topojson-client';
import {useVideoConfig} from 'remotion';
import topo from 'world-atlas/countries-50m.json';
import {prog} from '../lib/easing';
import {useReel, useT} from '../lib/context';
import {color, SAFE, typeStyle} from '../brand/tokens';
import {ArabicText} from '../components/ArabicText';
import {SourceTag} from '../components/SourceTag';
import type {SceneFC} from './Stage';

// ISO 3166 numeric ids (Natural Earth / world-atlas). Iraq and its neighbours.
export const COUNTRY_IDS: Record<string, string> = {iraq: '368', iran: '364', syria: '760', turkey: '792', jordan: '400', kuwait: '414', 'saudi-arabia': '682'};

/**
 * map: Iraq-centred map with pins and highlighted neighbours. Geometry is bundled Natural Earth (public domain).
 * props: title, highlight[countryKey], pins[{lon,lat,label,at,color,labelSide:'left'|'right'}], note, source.
 * Shows a "boundaries approximate" note by default (disputed internal boundaries are NOT drawn).
 */
export const MapScene: SceneFC = ({props}) => {
  const t = useT();
  const {theme} = useReel();
  const {width, height} = useVideoConfig();
  const countries = useMemo(() => (feature(topo as any, (topo as any).objects.countries) as any).features as any[], []);
  const iraq = countries.find((f) => f.id === COUNTRY_IDS.iraq);
  const box: [[number, number], [number, number]] = [[SAFE.right + 20, SAFE.top + 330], [width - SAFE.left - 20, height - SAFE.bottom - 160]];
  const proj = geoMercator().fitExtent(box, iraq);
  const zoom = 1 + 0.06 * prog(t, 0, props.moveDur ?? 3, 'inOutSine');
  const path = geoPath(proj);
  const hl = new Set<string>((props.highlight ?? []).map((k: string) => COUNTRY_IDS[k] ?? k));
  const ip = prog(t, 0.2, 0.8);
  return (
    <div style={{position: 'absolute', inset: 0}}>
      <svg width={width} height={height} style={{position: 'absolute', transform: `scale(${zoom})`, transformOrigin: '50% 50%'}}>
        {countries.map((f) => (
          <path key={f.id ?? f.properties?.name} d={path(f) ?? ''} fill={f.id === COUNTRY_IDS.iraq ? theme.inkSoft : hl.has(f.id) ? theme.tigris : '#16232e'}
            stroke={f.id === COUNTRY_IDS.iraq ? theme.text : 'rgba(247,243,236,0.25)'} strokeWidth={f.id === COUNTRY_IDS.iraq ? 4 * ip : 1.5}
            opacity={f.id === COUNTRY_IDS.iraq ? 1 : 0.6 + 0.4 * ip} />
        ))}
        {(props.pins ?? []).map((p: any, i: number) => {
          const [x, y] = proj([p.lon, p.lat]) ?? [0, 0];
          const pp = prog(t, p.at ?? 0.8 + i * 0.3, 0.4);
          return (
            <g key={i} opacity={pp}>
              <circle cx={x} cy={y} r={14 + 26 * ((t * 1.2 + i * 0.3) % 1)} fill="none" stroke={color(theme, p.color ?? 'accent')} strokeWidth={3} opacity={1 - ((t * 1.2 + i * 0.3) % 1)} />
              <circle cx={x} cy={y} r={13} fill={color(theme, p.color ?? 'accent')} stroke={theme.text} strokeWidth={4} />
            </g>
          );
        })}
      </svg>
      {(props.pins ?? []).map((p: any, i: number) => {
        const [x, y] = proj([p.lon, p.lat]) ?? [0, 0];
        if (!p.label) return null;
        const right = p.labelSide === 'right';
        const X = x * zoom + (1 - zoom) * width / 2;
        return <ArabicText key={i} text={p.label} style={{position: 'absolute', left: right ? X + 26 : X - 326, width: 300, top: y * zoom + (1 - zoom) * height / 2 - 30, textAlign: right ? 'left' : 'right', ...typeStyle(theme, 'label'), color: theme.text, textShadow: '0 2px 8px rgba(0,0,0,0.8)', opacity: prog(t, p.at ?? 0.8 + i * 0.3, 0.4)}} />;
      })}
      <div dir="rtl" style={{position: 'absolute', top: SAFE.top + 130, right: SAFE.left, left: SAFE.right}}>
        {props.title ? <ArabicText text={props.title} style={{...typeStyle(theme, 'h2'), color: theme.text}} /> : null}
      </div>
      <div dir="rtl" style={{position: 'absolute', bottom: SAFE.bottom + 20, right: SAFE.left, left: SAFE.right, display: 'flex', flexDirection: 'column', gap: 8}}>
        <ArabicText text={props.note ?? 'الحدود تقريبية لأغراض التوضيح'} style={{...typeStyle(theme, 'source'), color: theme.muted}} />
        <SourceTag source={props.source} />
      </div>
    </div>
  );
};
