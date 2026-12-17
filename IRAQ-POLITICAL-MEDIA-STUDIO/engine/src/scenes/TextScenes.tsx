import React from 'react';
import {prog} from '../lib/easing';
import {useReel, useT} from '../lib/context';
import {brand, color, typeStyle} from '../brand/tokens';
import {ArabicText} from '../components/ArabicText';
import {KineticArabic} from '../components/KineticArabic';
import {SourceTag} from '../components/SourceTag';
import {Logo} from '../components/Logo';
import {Stage, type SceneFC} from './Stage';

/** hook: the opening question. props: kicker, text ("*emphasis*"), sub */
export const Hook: SceneFC = ({props}) => {
  const t = useT();
  const {theme} = useReel();
  return (
    <Stage>
      {props.kicker ? <ArabicText text={props.kicker} style={{...typeStyle(theme, 'label'), color: theme.signal, opacity: prog(t, 0, 0.4)}} /> : null}
      <KineticArabic text={props.text} fontStyle={{...typeStyle(theme, 'hero'), fontSize: props.size ?? 120, color: theme.text}} style={props.style ?? 'rise'} />
      {props.sub ? <ArabicText text={props.sub} style={{...typeStyle(theme, 'body'), color: theme.muted, opacity: prog(t, 1.0, 0.5)}} /> : null}
    </Stage>
  );
};

/** headline: kinetic statement. props: text | words[], style, size, align */
export const Headline: SceneFC = ({props}) => {
  const {theme} = useReel();
  return (
    <Stage>
      <KineticArabic text={props.text} words={props.words} style={props.style} align={props.align}
        fontStyle={{...typeStyle(theme, 'h1'), fontSize: props.size ?? 96, color: theme.text}} />
      <SourceTag source={props.source} />
    </Stage>
  );
};

/** quote: Naskh pull quote. props: text, speaker, role, date, source, highlight[] */
export const Quote: SceneFC = ({props}) => {
  const t = useT();
  const {theme} = useReel();
  const p = prog(t, 0.1, 0.6);
  return (
    <Stage gap={30}>
      <div style={{...typeStyle(theme, 'hero'), fontFamily: theme.fontQuote, color: theme.accent, fontSize: 200, lineHeight: 0.6, opacity: p}}>”</div>
      <ArabicText text={props.text} style={{...typeStyle(theme, 'quote'), color: theme.text, opacity: p, transform: `translateY(${(1 - p) * 30}px)`}} />
      <div style={{height: 4, width: `${prog(t, 0.6, 0.6) * 30}%`, background: theme.accent, alignSelf: 'flex-start'}} />
      <ArabicText text={[props.speaker, props.role, props.date].filter(Boolean).join(' · ')} style={{...typeStyle(theme, 'label'), color: theme.signal, opacity: prog(t, 0.8, 0.5)}} />
      <SourceTag source={props.source} />
    </Stage>
  );
};

/** document: paper excerpt with marker highlight. props: header, paragraphs[], highlight {text, at}, source */
export const DocumentScene: SceneFC = ({props}) => {
  const t = useT();
  const {theme} = useReel();
  const hl = props.highlight ?? {};
  const hp = prog(t, hl.at ?? 1.2, 0.8);
  const rot = prog(t, 0, 0.7);
  return (
    <Stage gap={30}>
      <div dir="rtl" style={{background: theme.paper, color: theme.textOnPaper, padding: 56, borderRadius: 6, boxShadow: '0 30px 80px rgba(0,0,0,0.45)', transform: `rotate(${-1.5 * rot}deg) translateY(${(1 - rot) * 80}px)`, opacity: rot}}>
        {props.header ? <ArabicText text={props.header} style={{...typeStyle(theme, 'h3'), borderBottom: `3px solid ${theme.textOnPaper}`, paddingBottom: 16, marginBottom: 24}} /> : null}
        {(props.paragraphs ?? []).map((para: string, i: number) => {
          const idx = hl.text ? para.indexOf(hl.text) : -1;
          const base = {...typeStyle(theme, 'body'), fontFamily: theme.fontQuote, fontSize: 42, marginBottom: 18};
          if (idx < 0) return <ArabicText key={i} text={para} style={base} />;
          return (
            <div key={i} dir="rtl" style={base}>
              {para.slice(0, idx)}
              <span style={{backgroundImage: `linear-gradient(${theme.signal}, ${theme.signal})`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right center', backgroundSize: `${hp * 100}% 70%`}}>{hl.text}</span>
              {para.slice(idx + hl.text.length)}
            </div>
          );
        })}
      </div>
      <SourceTag source={props.source} />
    </Stage>
  );
};

/** verdict: fact-check result stamp. props: claim, verdict (true|false|misleading|unproven|context), explanation, source */
export const Verdict: SceneFC = ({props}) => {
  const t = useT();
  const {theme, tone} = useReel();
  const v = (brand.verdicts as Record<string, {ar: string; color: string}>)[props.verdict] ?? brand.verdicts.unproven;
  const sp = prog(t, 0.9, 0.35, tone === 'grave' ? 'editorial' : 'outBack');
  return (
    <Stage gap={40}>
      <ArabicText text="الادعاء" style={{...typeStyle(theme, 'label'), color: theme.muted}} />
      <ArabicText text={`«${props.claim}»`} style={{...typeStyle(theme, 'h3'), color: theme.text, opacity: prog(t, 0.1, 0.5)}} />
      <div dir="rtl" style={{alignSelf: 'flex-start', border: `8px solid ${color(theme, v.color)}`, color: color(theme, v.color), padding: '6px 48px', borderRadius: 12,
        ...typeStyle(theme, 'h1'), fontSize: 120, transform: `rotate(-6deg) scale(${0.6 + 0.4 * sp})`, opacity: sp}}>{v.ar}</div>
      {props.explanation ? <ArabicText text={props.explanation} style={{...typeStyle(theme, 'body'), color: theme.text, opacity: prog(t, 1.4, 0.5)}} /> : null}
      <SourceTag source={props.source} />
    </Stage>
  );
};

/** cta: end card. props: text, sub, handle */
export const Cta: SceneFC = ({props}) => {
  const t = useT();
  const {theme, synthetic} = useReel();
  const handle = synthetic ? brand.synthetic.handle : props.handle ?? brand.account.handle;
  return (
    <Stage gap={44}>
      <div style={{opacity: prog(t, 0, 0.5), transform: `scale(${1.6 + 0.4 * prog(t, 0, 0.6)})`, transformOrigin: 'right center'}}><Logo /></div>
      <KineticArabic text={props.text ?? brand.cta.follow.ar} start={0.4} fontStyle={{...typeStyle(theme, 'h1'), color: theme.text}} />
      <ArabicText text={props.sub ?? brand.cta.sources.ar} style={{...typeStyle(theme, 'body'), color: theme.muted, opacity: prog(t, 1.2, 0.5)}} />
      <ArabicText text={handle} digits={false} style={{...typeStyle(theme, 'h3'), color: theme.signal, opacity: prog(t, 1.5, 0.5)}} />
    </Stage>
  );
};
