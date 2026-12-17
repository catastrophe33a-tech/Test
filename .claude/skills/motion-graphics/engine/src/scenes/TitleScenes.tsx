import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Appear, KineticWords, MaskLine, autoCues} from '../components/Text';
import {tween} from '../lib/easing';
import {useLayout, useMG, useT} from '../lib/context';

/** Cinematic title: kicker, masked title lines, subtitle, accent rule, optional letterbox bars. */
export const TitleScene: React.FC<{props: any; duration: number}> = ({props, duration}) => {
  const t = useT();
  const {theme, direction} = useMG();
  const {u, padX, vertical, height} = useLayout();
  const lines: string[] = Array.isArray(props.title) ? props.title : String(props.title ?? '').split('\n');
  const rule = tween(t, 0.2, 0.9, 0, 1, 'inOutExpo');
  const out = tween(t, duration - 0.5, 0.5, 0, 1, 'inOutCubic');
  const bars = props.letterbox ? tween(t, 0, 1, 0, 1, 'outExpo') * (vertical ? 0.06 : 0.11) * height : 0;
  const align = props.align ?? (vertical ? 'center' : 'left');
  return (
    <AbsoluteFill dir={direction} style={{justifyContent: 'center', padding: `0 ${padX}px`, opacity: 1 - out}}>
      <div style={{textAlign: align, maxWidth: props.maxWidth ? props.maxWidth * u : undefined, margin: align === 'center' ? '0 auto' : undefined}}>
        {props.kicker ? (
          <Appear at={0.1} y={10}>
            <div style={{fontFamily: theme.fontMono, fontSize: 28 * u, letterSpacing: '0.3em', color: theme.accent, textTransform: 'uppercase', marginBottom: 28 * u}}>
              {props.kicker}
            </div>
          </Appear>
        ) : null}
        {lines.map((l, i) => (
          <MaskLine key={i} at={0.25 + i * 0.14} dur={0.9}>
            <div style={{fontFamily: props.serif ? theme.fontSerif : theme.fontDisplay, fontWeight: props.serif ? 700 : 900,
              fontSize: (props.size ?? (vertical ? 120 : 150)) * u, lineHeight: 0.98, letterSpacing: '-0.035em', color: theme.ink}}>
              {l}
            </div>
          </MaskLine>
        ))}
        <div style={{height: 8 * u, width: `${rule * (props.ruleWidth ?? 30)}%`, background: theme.accent, margin: `${36 * u}px ${align === 'center' ? 'auto' : 0}`,
          transformOrigin: direction === 'rtl' ? 'right' : 'left'}} />
        {props.subtitle ? (
          <Appear at={0.9} y={16}>
            <div style={{fontFamily: theme.fontBody, fontWeight: 500, fontSize: 40 * u, color: theme.muted, lineHeight: 1.3}}>{props.subtitle}</div>
          </Appear>
        ) : null}
      </div>
      {bars > 0 ? (
        <>
          <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: bars, background: '#000'}} />
          <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: bars, background: '#000'}} />
        </>
      ) : null}
    </AbsoluteFill>
  );
};

/** Section/chapter card: big number, label, title; a bar wipes across. */
export const SectionScene: React.FC<{props: any; duration: number}> = ({props, duration}) => {
  const t = useT();
  const {theme, direction} = useMG();
  const {u, padX, width, height} = useLayout();
  const vertical = width < height * 1.3; // stack number over title unless clearly landscape
  const wipe = tween(t, 0, 0.6, 0, 1, 'inOutExpo');
  const wipeOut = tween(t, duration - 0.55, 0.55, 0, 1, 'inOutExpo');
  const rtl = direction === 'rtl';
  return (
    <AbsoluteFill dir={direction} style={{justifyContent: 'center', padding: `0 ${padX}px`}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: '50%', height: 6 * u, background: theme.accent,
        transform: `scaleX(${wipe - wipeOut})`, transformOrigin: rtl ? 'right' : 'left', marginTop: (vertical ? 170 : 150) * u}} />
      <div style={{display: 'flex', flexDirection: vertical ? 'column' : 'row', alignItems: vertical ? 'flex-start' : 'flex-end', gap: 40 * u,
        opacity: 1 - wipeOut}}>
        <MaskLine at={0.15}>
          <div style={{fontFamily: theme.fontDisplay, fontWeight: 900, fontSize: 260 * u, lineHeight: 0.8, color: 'transparent',
            WebkitTextStroke: `${3 * u}px ${theme.accent}`}}>{props.number ?? '01'}</div>
        </MaskLine>
        <div>
          <Appear at={0.35} y={10}>
            <div style={{fontFamily: theme.fontMono, fontSize: 28 * u, letterSpacing: '0.25em', color: theme.muted, textTransform: 'uppercase'}}>
              {props.label ?? 'Chapter'}
            </div>
          </Appear>
          <MaskLine at={0.45}>
            <div style={{fontFamily: theme.fontDisplay, fontWeight: 800, fontSize: (vertical ? 96 : 110) * u, letterSpacing: '-0.03em', color: theme.ink, lineHeight: 1}}>
              {props.title}
            </div>
          </MaskLine>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Kinetic typography block. Words come from `words` (timed) or `text` (auto-timed, *word* = emphasis). */
export const KineticScene: React.FC<{props: any; duration: number}> = ({props, duration}) => {
  const {padX, padTop, padBottom, vertical} = useLayout();
  const words = props.words ?? autoCues(props.text ?? '', props.start ?? 0.2, props.wps ?? 2.6);
  return (
    <AbsoluteFill style={{justifyContent: props.valign ?? 'center', padding: `${padTop}px ${padX}px ${padBottom}px`}}>
      <KineticWords
        words={words}
        style={props.style}
        size={props.size ?? (vertical ? 104 : 120)}
        weight={props.weight}
        font={props.font}
        align={props.align}
        uppercase={props.uppercase}
        exitAt={props.exit === false ? undefined : duration - 0.4}
        wordDur={props.wordDur}
      />
    </AbsoluteFill>
  );
};

/** Pull quote with marker highlight on chosen words. */
export const QuoteScene: React.FC<{props: any; duration: number}> = ({props, duration}) => {
  const t = useT();
  const {theme, direction} = useMG();
  const {u, padX, vertical} = useLayout();
  const hl: string[] = (props.highlight ?? []).map((s: string) => s.toLowerCase());
  const words: string[] = String(props.text ?? '').split(/\s+/);
  const out = tween(t, duration - 0.4, 0.4, 0, 1);
  return (
    <AbsoluteFill dir={direction} style={{justifyContent: 'center', padding: `0 ${padX * 1.3}px`, opacity: 1 - out}}>
      <Appear at={0} y={0}>
        <div style={{fontFamily: theme.fontSerif, fontSize: 260 * u, lineHeight: 0.6, color: theme.accent, height: 120 * u}}>“</div>
      </Appear>
      <div style={{fontFamily: theme.fontSerif, fontSize: (vertical ? 70 : 76) * u, lineHeight: 1.25, color: theme.ink, fontWeight: 400}}>
        {words.map((w, i) => {
          const clean = w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
          const at = 0.2 + i * 0.06;
          const p = tween(t, at, 0.4);
          const isHl = hl.some((h) => h.split(/\s+/).map((x) => x.replace(/[^\p{L}\p{N}]/gu, '')).includes(clean));
          const hlP = tween(t, (props.highlightAt ?? 1.4) + i * 0.02, 0.45, 0, 1, 'outCubic');
          return (
            <span key={i} style={{opacity: p, position: 'relative', display: 'inline-block', marginInlineEnd: '0.25em'}}>
              {isHl ? <span style={{position: 'absolute', left: '-0.08em', right: '-0.08em', top: '0.15em', bottom: '0.05em',
                background: theme.accent2, opacity: 0.75, transform: `scaleX(${hlP})`, transformOrigin: direction === 'rtl' ? 'right' : 'left', zIndex: 0}} /> : null}
              <span style={{position: 'relative', color: isHl ? (theme.bg === '#efe9dc' ? theme.ink : '#111') : undefined}}>{w}</span>
            </span>
          );
        })}
      </div>
      {props.attribution ? (
        <Appear at={1.0}>
          <div style={{marginTop: 40 * u, fontFamily: theme.fontMono, fontSize: 28 * u, color: theme.muted, letterSpacing: '0.1em'}}>— {props.attribution}</div>
        </Appear>
      ) : null}
    </AbsoluteFill>
  );
};

/** Lower third, usually rendered with --alpha to overlay on B-roll. */
export const LowerThirdScene: React.FC<{props: any; duration: number}> = ({props, duration}) => {
  const t = useT();
  const {theme, direction} = useMG();
  const {u, padX, padBottom} = useLayout();
  const p = tween(t, 0.1, 0.6, 0, 1, 'outExpo');
  const out = tween(t, duration - 0.5, 0.5, 0, 1, 'inOutCubic');
  return (
    <AbsoluteFill dir={direction} style={{justifyContent: 'flex-end', padding: `0 ${padX}px ${padBottom}px`}}>
      <div style={{display: 'inline-flex', flexDirection: 'column', alignSelf: 'flex-start', opacity: 1 - out}}>
        <div style={{background: theme.accent, color: '#fff', fontFamily: theme.fontDisplay, fontWeight: 800, fontSize: 52 * u,
          padding: `${10 * u}px ${24 * u}px`, clipPath: `inset(0 ${(1 - p) * 100}% 0 0)`}}>{props.name}</div>
        <div style={{background: theme.ink, color: theme.bg, fontFamily: theme.fontBody, fontWeight: 600, fontSize: 32 * u,
          padding: `${8 * u}px ${24 * u}px`, alignSelf: 'flex-start', clipPath: `inset(0 ${(1 - tween(t, 0.3, 0.6, 0, 1, 'outExpo')) * 100}% 0 0)`}}>{props.role}</div>
      </div>
    </AbsoluteFill>
  );
};

/** Document excerpt with progressive highlight + optional circle callout. */
export const DocumentScene: React.FC<{props: any; duration: number}> = ({props}) => {
  const t = useT();
  const {theme, direction} = useMG();
  const {u, width, height, vertical} = useLayout();
  const paras: string[] = props.paragraphs ?? [];
  const hls: {text: string; at: number}[] = props.highlights ?? [];
  const docW = vertical ? width * 0.84 : width < height * 1.3 ? width * 0.78 : width * 0.52;
  const enter = tween(t, 0, 0.8, 0, 1, 'outExpo');
  const maxZoom = (width * 0.95) / docW;
  const zoom = props.zoom ? tween(t, props.zoom.at ?? 1.5, props.zoom.dur ?? 2, 1, Math.min(maxZoom, props.zoom.scale ?? 1.35), 'inOutCubic') : 1;
  const renderPara = (txt: string) => {
    let nodes: React.ReactNode[] = [txt];
    hls.forEach((h, k) => {
      nodes = nodes.flatMap((n) => {
        if (typeof n !== 'string') return [n];
        const idx = n.indexOf(h.text);
        if (idx < 0) return [n];
        const p = tween(t, h.at, 0.6, 0, 1, 'outCubic');
        return [n.slice(0, idx), (
          <span key={`h${k}`} style={{backgroundImage: `linear-gradient(${theme.accent2}cc, ${theme.accent2}cc)`, backgroundRepeat: 'no-repeat',
            backgroundSize: `${p * 100}% 80%`, backgroundPosition: direction === 'rtl' ? 'right 70%' : 'left 70%'}}>{h.text}</span>
        ), n.slice(idx + h.text.length)];
      });
    });
    return nodes;
  };
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
      <div dir={direction} style={{width: docW, background: '#fbf8f1', color: '#1b1a17', padding: `${56 * u}px ${60 * u}px`, boxShadow: `0 ${30 * u}px ${80 * u}px rgba(0,0,0,0.35)`,
        transform: `translateY(${(1 - enter) * 120 * u}px) rotate(${(1 - enter) * -3 - 0.6}deg) scale(${zoom})`, opacity: enter, fontFamily: theme.fontSerif,
        fontSize: 34 * u, lineHeight: 1.5}}>
        {props.header ? <div style={{fontFamily: theme.fontMono, fontSize: 22 * u, letterSpacing: '0.2em', color: '#8a8270', marginBottom: 24 * u, textTransform: 'uppercase',
          borderBottom: `${2 * u}px solid #ddd5c4`, paddingBottom: 16 * u}}>{props.header}</div> : null}
        {paras.map((p, i) => <p key={i} style={{margin: `0 0 ${20 * u}px`}}>{renderPara(p)}</p>)}
      </div>
    </AbsoluteFill>
  );
};
