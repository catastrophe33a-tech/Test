import React from 'react';
import {formatNumber} from '../../../shared/arabic.mjs';
import {prog} from '../lib/easing';
import {useReel, useT} from '../lib/context';
import {color, typeStyle} from '../brand/tokens';
import {ArabicText} from '../components/ArabicText';
import {SourceTag} from '../components/SourceTag';
import {Stage, type SceneFC} from './Stage';

/** stat: one big number counting up. props: value, from, decimals, prefix, suffix, label, caption, delta, source */
export const Stat: SceneFC = ({props}) => {
  const t = useT();
  const {theme, digits} = useReel();
  const p = prog(t, props.countAt ?? 0.3, props.countDur ?? 1.4, 'outCubic');
  const v = (props.from ?? 0) + ((props.value ?? 0) - (props.from ?? 0)) * p;
  const num = formatNumber(v, {decimals: props.decimals ?? 0, digits});
  const d = props.delta;
  return (
    <Stage gap={20}>
      {props.label ? <ArabicText text={props.label} style={{...typeStyle(theme, 'h3'), color: theme.muted, opacity: prog(t, 0, 0.4)}} /> : null}
      <div dir="rtl" style={{...typeStyle(theme, 'stat'), fontSize: props.size ?? 240, color: color(theme, props.color, 'highlight'), display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'nowrap', whiteSpace: 'nowrap'}}>
        {props.prefix ? <span style={{fontSize: '0.4em'}}>{props.prefix}</span> : null}
        <span>{num}</span>
        {props.suffix ? <span style={{fontSize: '0.35em', color: theme.text}}>{props.suffix}</span> : null}
      </div>
      {d !== undefined ? (
        <ArabicText text={`${d >= 0 ? '▲' : '▼'} ${formatNumber(Math.abs(d), {decimals: props.deltaDecimals ?? 1, digits})}${props.deltaSuffix ?? '٪'} ${props.deltaLabel ?? ''}`}
          style={{...typeStyle(theme, 'h3'), color: d >= 0 ? theme.positive : theme.negative, opacity: prog(t, 1.6, 0.4)}} digits={false} />
      ) : null}
      {props.caption ? <ArabicText text={props.caption} style={{...typeStyle(theme, 'body'), color: theme.text, opacity: prog(t, 1.2, 0.5)}} /> : null}
      <SourceTag source={props.source} />
    </Stage>
  );
};

/** bars: horizontal comparison, bars grow from the right (RTL). props: title, unit, data[{label,value,highlight,color}], sort, decimals, source */
export const Bars: SceneFC = ({props}) => {
  const t = useT();
  const {theme, digits} = useReel();
  let data: any[] = [...(props.data ?? [])];
  if (props.sort !== false) data.sort((a, b) => b.value - a.value);
  const max = props.max ?? Math.max(...data.map((d) => d.value), 1);
  return (
    <Stage gap={26}>
      {props.title ? <ArabicText text={props.title} style={{...typeStyle(theme, 'h2'), color: theme.text}} /> : null}
      {props.unit ? <ArabicText text={props.unit} style={{...typeStyle(theme, 'label'), color: theme.muted}} /> : null}
      {data.map((d, i) => {
        const p = prog(t, (props.start ?? 0.5) + i * (props.stagger ?? 0.12), props.barDur ?? 1.0);
        const c = d.color ? color(theme, d.color) : d.highlight ? theme.accent : theme.tigris;
        return (
          <div key={i} dir="rtl" style={{display: 'flex', flexDirection: 'column', gap: 6}}>
            <ArabicText text={d.label} style={{...typeStyle(theme, 'label'), color: theme.text}} />
            <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
              <div style={{height: 54, width: `${(78 * p * d.value) / max}%`, background: c, borderRadius: 6}} />
              <span style={{...typeStyle(theme, 'h3'), color: theme.text, opacity: p}}>{formatNumber(d.value * p, {decimals: props.decimals ?? 0, digits})}</span>
            </div>
          </div>
        );
      })}
      <SourceTag source={props.source} />
    </Stage>
  );
};

/** timeline: vertical, right-aligned events. props: title, events[{date,label,highlight}], start, per, source */
export const Timeline: SceneFC = ({props}) => {
  const t = useT();
  const {theme} = useReel();
  const ev: any[] = props.events ?? [];
  const start = props.start ?? 0.5, per = props.per ?? 0.7;
  const lineP = prog(t, start - 0.2, per * ev.length + 0.2, 'linear');
  return (
    <Stage gap={30}>
      {props.title ? <ArabicText text={props.title} style={{...typeStyle(theme, 'h2'), color: theme.text}} /> : null}
      <div dir="rtl" style={{position: 'relative', paddingRight: 60, display: 'flex', flexDirection: 'column', gap: 46}}>
        <div style={{position: 'absolute', right: 16, top: 10, width: 6, height: `${lineP * 100}%`, background: theme.muted, borderRadius: 3}} />
        {ev.map((e, i) => {
          const p = prog(t, start + i * per, 0.45);
          return (
            <div key={i} style={{position: 'relative', opacity: p, transform: `translateX(${(p - 1) * -40}px)`}}>
              <div style={{position: 'absolute', right: -58, top: 14, width: 30, height: 30, borderRadius: 15, background: e.highlight ? theme.accent : theme.tigris, border: `5px solid ${theme.ink}`}} />
              <ArabicText text={e.date} style={{...typeStyle(theme, 'label'), color: e.highlight ? theme.accent : theme.signal}} />
              <ArabicText text={e.label} style={{...typeStyle(theme, 'body'), color: theme.text}} />
            </div>
          );
        })}
      </div>
      <SourceTag source={props.source} />
    </Stage>
  );
};
