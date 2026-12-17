import React, {useMemo} from 'react';
import {AbsoluteFill} from 'remotion';
import {geoArea, geoCentroid, geoGraticule10, geoMercator, geoNaturalEarth1, geoPath, type GeoProjection} from 'd3-geo';
import {feature} from 'topojson-client';
import world50 from 'world-atlas/countries-50m.json';
import world110 from 'world-atlas/countries-110m.json';
import {DrawArrow} from '../components/Arrow';
import {Appear, MaskLine} from '../components/Text';
import {lerp, tween} from '../lib/easing';
import {useLayout, useMG, useT} from '../lib/context';
import type {EaseName} from '../lib/types';

// Natural Earth names used by world-atlas, plus common aliases.
const ALIASES: Record<string, string> = {
  usa: 'United States of America', us: 'United States of America', 'united states': 'United States of America',
  uk: 'United Kingdom', britain: 'United Kingdom', 'great britain': 'United Kingdom',
  drc: 'Dem. Rep. Congo', 'democratic republic of the congo': 'Dem. Rep. Congo', 'congo-kinshasa': 'Dem. Rep. Congo',
  'south sudan': 'S. Sudan', 'central african republic': 'Central African Rep.', 'bosnia and herzegovina': 'Bosnia and Herz.',
  'dominican republic': 'Dominican Rep.', 'czech republic': 'Czechia', 'ivory coast': "Côte d'Ivoire", uae: 'United Arab Emirates',
  'north korea': 'North Korea', 'south korea': 'South Korea', palestine: 'Palestine', 'western sahara': 'W. Sahara',
};

type Feat = {type: 'Feature'; id?: string; properties: {name: string}; geometry: any};
const toFeatures = (topo: any): Feat[] => (feature(topo, topo.objects.countries) as any).features;

export interface MapView { center: [number, number]; zoom?: number; focus?: string[] }

/** Drop small outlying islands (e.g. Easter Island for Chile) so camera fits frame the mainland. */
const mainland = (f: Feat): Feat => {
  if (f.geometry?.type !== 'MultiPolygon') return f;
  const polys = f.geometry.coordinates.map((c: any) => ({c, a: geoArea({type: 'Polygon', coordinates: c} as any)}));
  const max = Math.max(...polys.map((p: any) => p.a));
  return {...f, geometry: {type: 'MultiPolygon', coordinates: polys.filter((p: any) => p.a >= max * 0.15).map((p: any) => p.c)}};
};

const findCountry = (feats: Feat[], q: string) => {
  const key = ALIASES[q.toLowerCase()] ?? q;
  return feats.find((f) => f.id === q || f.properties.name.toLowerCase() === key.toLowerCase());
};

/**
 * Geopolitical map: world -> region camera move, highlighted countries, pulsing pins,
 * animated movement arrows and labels. All geography is bundled (Natural Earth via world-atlas), no network.
 */
export const MapScene: React.FC<{props: any; duration: number}> = ({props, duration}) => {
  const t = useT();
  const {theme} = useMG();
  const {u, width, height, padX, padTop, vertical} = useLayout();
  const feats = useMemo(() => toFeatures(props.detail === '110m' ? world110 : world50), [props.detail]);
  const makeProj = (): GeoProjection => (props.projection === 'naturalEarth' ? geoNaturalEarth1() : geoMercator());
  const base = width / (2 * Math.PI);

  // resolve a view: explicit centre/zoom, or fit to a list of countries
  const resolve = (v: MapView | undefined, fallback: MapView): {center: [number, number]; scale: number} => {
    const view = v ?? fallback;
    if (view.focus?.length) {
      const fc = {type: 'FeatureCollection', features: view.focus.map((c) => findCountry(feats, c)).filter(Boolean).map((f) => mainland(f as Feat))} as any;
      if (fc.features.length) {
        const m = (vertical ? 0.14 : 0.18) * Math.min(width, height);
        const pr = makeProj().fitExtent([[m, m + padTop * 0.5], [width - m, height - m]], fc);
        const c = pr.invert!([width / 2, height / 2]) as [number, number];
        return {center: c, scale: pr.scale() * (view.zoom ?? 1)};
      }
    }
    return {center: view.center ?? [10, 25], scale: base * (view.zoom ?? 1)};
  };
  const from = resolve(props.from, {center: [15, 25], zoom: vertical ? 1.6 : 1});
  const to = resolve(props.to, props.from ?? {center: [15, 25], zoom: 1});
  const moveAt = props.moveAt ?? 0.3;
  const moveDur = props.moveDur ?? Math.min(2.6, duration * 0.45);
  const k = tween(t, moveAt, moveDur, 0, 1, (props.ease as EaseName) ?? 'inOutCubic');
  const scale = Math.exp(lerp(Math.log(from.scale), Math.log(to.scale), k));
  const center: [number, number] = [lerp(from.center[0], to.center[0], k), lerp(from.center[1], to.center[1], k)];
  const proj = makeProj().scale(scale).center(center).translate([width / 2, height / 2]);
  const path = geoPath(proj);

  const highlights: {country: string; color?: string; at?: number; label?: string; labelAt?: [number, number]}[] = props.highlight ?? [];
  const hlMap = new Map<string, {color: string; p: number}>();
  highlights.forEach((h, i) => {
    const f = findCountry(feats, h.country);
    if (!f) return;
    hlMap.set(f.properties.name, {color: h.color ?? (i === 0 ? theme.accent : theme.accent2), p: tween(t, h.at ?? moveAt + moveDur * 0.8 + i * 0.25, 0.6)});
  });
  const land = props.landColor ?? (theme.bg.startsWith('#e') || theme.bg.startsWith('#f') ? '#d8cfbd' : '#2a2f38');
  const dim = props.dimOthers ? tween(t, moveAt + moveDur * 0.7, 0.6, 0, 0.55) : 0;

  const pins: {lon: number; lat: number; label?: string; at?: number; color?: string}[] = props.pins ?? [];
  const arrows: {from: [number, number]; to: [number, number]; at?: number; label?: string; color?: string; bend?: number; dashed?: boolean}[] = props.arrows ?? [];
  const P = (lon: number, lat: number) => proj([lon, lat]) as [number, number];

  return (
    <AbsoluteFill style={{background: props.ocean ?? 'transparent'}}>
      <svg width={width} height={height} style={{position: 'absolute', inset: 0}}>
        {props.graticule !== false ? <path d={path(geoGraticule10()) ?? ''} fill="none" stroke={theme.grid} strokeWidth={1 * u} /> : null}
        {feats.map((f) => {
          const hl = hlMap.get(f.properties.name);
          return (
            <path key={f.properties.name + (f.id ?? '')} d={path(f as any) ?? ''} fill={land} stroke={theme.bg} strokeWidth={0.8 * u}
              opacity={hl ? 1 : 1 - dim} />
          );
        })}
        {feats.map((f) => {
          const hl = hlMap.get(f.properties.name);
          if (!hl || hl.p <= 0) return null;
          return <path key={`hl-${f.properties.name}`} d={path(f as any) ?? ''} fill={hl.color} opacity={hl.p * 0.92} stroke={theme.ink}
            strokeWidth={1.5 * u * hl.p} />;
        })}
        {arrows.map((a, i) => (
          <DrawArrow key={i} from={P(...a.from)} to={P(...a.to)} at={a.at ?? moveAt + moveDur + 0.3 + i * 0.4} color={a.color ?? theme.ink}
            bend={a.bend ?? 0.22} width={5} dashed={a.dashed} />
        ))}
        {pins.map((p, i) => {
          const at = p.at ?? moveAt + moveDur + i * 0.3;
          const s = tween(t, at, 0.5, 0, 1, 'outBack');
          if (s <= 0) return null;
          const [x, y] = P(p.lon, p.lat);
          const pulse = ((t - at) * 0.8) % 1;
          return (
            <g key={`pin${i}`}>
              <circle cx={x} cy={y} r={(14 + 40 * pulse) * u} fill="none" stroke={p.color ?? theme.accent} strokeWidth={3 * u} opacity={(1 - pulse) * s} />
              <circle cx={x} cy={y} r={12 * u * s} fill={p.color ?? theme.accent} stroke={theme.bg} strokeWidth={3 * u} />
            </g>
          );
        })}
      </svg>
      {/* HTML labels so text stays crisp and editable */}
      {highlights.map((h, i) => {
        const f = findCountry(feats, h.country);
        if (!f || h.label === '') return null;
        const [x, y] = h.labelAt ? P(...h.labelAt) : P(...(geoCentroid(mainland(f) as any) as [number, number]));
        const hl = hlMap.get(f.properties.name);
        return (
          <div key={`hl${i}`} style={{position: 'absolute', left: x, top: y, transform: 'translate(-50%,-50%)', fontFamily: theme.fontDisplay, fontWeight: 800,
            fontSize: 34 * u, color: '#fff', textTransform: 'uppercase', letterSpacing: '0.08em', textShadow: '0 2px 8px rgba(0,0,0,0.6)',
            opacity: hl?.p ?? 0, whiteSpace: 'nowrap'}}>{h.label ?? f.properties.name}</div>
        );
      })}
      {pins.map((p, i) => {
        if (!p.label) return null;
        const at = (p.at ?? moveAt + moveDur + i * 0.3) + 0.2;
        const [x, y] = P(p.lon, p.lat);
        return (
          <div key={`pl${i}`} style={{position: 'absolute', left: x + 22 * u, top: y - 22 * u, transform: 'translateY(-50%)'}}>
            <Appear at={at} y={6}>
              <div style={{background: theme.ink, color: theme.bg, fontFamily: theme.fontBody, fontWeight: 700, fontSize: 28 * u, padding: `${6 * u}px ${14 * u}px`,
                borderRadius: 4 * u, whiteSpace: 'nowrap'}}>{p.label}</div>
            </Appear>
          </div>
        );
      })}
      {arrows.map((a, i) => {
        if (!a.label) return null;
        const at = (a.at ?? moveAt + moveDur + 0.3 + i * 0.4) + 0.6;
        const [x1, y1] = P(...a.from); const [x2, y2] = P(...a.to);
        return (
          <div key={`al${i}`} style={{position: 'absolute', left: (x1 + x2) / 2, top: (y1 + y2) / 2, transform: 'translate(-50%, -150%)'}}>
            <Appear at={at} y={6}>
              <div style={{fontFamily: theme.fontMono, fontWeight: 700, fontSize: 24 * u, color: a.color ?? theme.ink, background: theme.bg + 'cc',
                padding: `${4 * u}px ${10 * u}px`, whiteSpace: 'nowrap'}}>{a.label}</div>
            </Appear>
          </div>
        );
      })}
      {props.title ? (
        <div style={{position: 'absolute', left: padX, top: padTop * 0.8, right: padX}}>
          <MaskLine at={0.1}>
            <div style={{fontFamily: theme.fontDisplay, fontWeight: 900, fontSize: (vertical ? 70 : 64) * u, color: theme.ink, letterSpacing: '-0.02em',
              textShadow: `0 2px 20px ${theme.bg}`}}>{props.title}</div>
          </MaskLine>
          {props.subtitle ? <Appear at={0.4}><div style={{fontFamily: theme.fontMono, fontSize: 26 * u, color: theme.muted, marginTop: 8 * u}}>{props.subtitle}</div></Appear> : null}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
