import path from 'node:path';
import {readJSON, writeJSON, exists, STUDIO} from '../util.mjs';
import {resolveReel} from '../schema.mjs';

/**
 * Bridge: studio reel.json  ->  motion-graphics storyboard.json (+ EDL), in the motion-graphics schema
 * (reference/storyboard-schema.md of that skill). Lets the team render any reel with the motion-graphics engine
 * as an alternative to the studio engine, and is the format the documentary-production-director consumes.
 * Writes only inside the project folder: motion/storyboard.json, edit/edl.mg.json, project.json (merged key).
 */

const tokens = () => readJSON(path.join(STUDIO, 'brand', 'tokens.json'));
const brand = () => readJSON(path.join(STUDIO, 'brand', 'brand.json'));

/** Studio tokens -> motion-graphics Theme overrides (bg, ink, accent… + fonts). */
export function mgTheme() {
  const t = tokens();
  const c = t.color;
  return {bg: c.ink, ink: c.text, muted: c.muted, accent: c.accent, accent2: c.signal, paper: c.paper, grid: c.grid, positive: c.positive, negative: c.negative,
    // fontMono: the engine sets kickers, labels and dates in its mono slot with wide tracking; a monospace font has no
    // usable Arabic, so the slot gets the Arabic body face (studio storyboards are always RTL Arabic).
    fontDisplay: t.font.display, fontBody: t.font.body, fontSerif: t.font.quote, fontMono: t.font.body, grain: t.texture.grain, vignette: t.texture.vignette};
}

const COUNTRY_NAMES = {iraq: 'Iraq', iran: 'Iran', syria: 'Syria', turkey: 'Turkey', jordan: 'Jordan', kuwait: 'Kuwait', 'saudi-arabia': 'Saudi Arabia'};

/** One studio scene -> one motion-graphics scene, or null for B-roll (which becomes an EDL broll clip). */
export function toMgScene(s, meta) {
  const p = s.props ?? {};
  const locale = (meta.digits ?? 'arab') === 'arab' ? 'ar-EG' : 'en-US';
  const base = {id: s.id, duration: s.duration, vo: s.vo, notes: [s.notes, s.claim ? `claim: ${[].concat(s.claim).join(',')}` : null].filter(Boolean).join(' · ') || undefined,
    transition: s.transition && !['cut'].includes(s.transition.type) ? {type: s.transition.type === 'none' ? 'none' : s.transition.type, duration: s.transition.duration ?? 0.35} : undefined,
    sfx: s.sfx, background: s.background};
  switch (s.type) {
    case 'hook': return {...base, type: 'title', props: {kicker: p.kicker, title: String(p.text ?? '').replace(/\*/g, ''), subtitle: p.sub, align: 'center'}};
    case 'headline': return {...base, type: 'kinetic', props: {text: p.text ?? (p.words ?? []).map((w) => (w.emphasis ? `*${w.text}*` : w.text)).join(' '), style: p.style ?? 'rise'}};
    case 'stat': return {...base, type: 'stat', props: {value: p.value, from: p.from, decimals: p.decimals, prefix: p.prefix, suffix: p.suffix, label: p.label, caption: p.caption, delta: p.delta, deltaLabel: p.deltaLabel, locale, source: p.source}};
    case 'bars': return {...base, type: 'bar-chart', props: {title: p.title, subtitle: p.unit, data: p.data, decimals: p.decimals, sort: p.sort === false ? 'none' : 'desc', source: p.source}};
    case 'timeline': return {...base, type: 'timeline', props: {title: p.title, events: p.events, start: p.start, per: p.per}};
    case 'quote': return {...base, type: 'quote', props: {text: p.text, attribution: [p.speaker, p.role, p.date].filter(Boolean).join('، '), highlight: p.highlight}};
    case 'document': return {...base, type: 'document', props: {header: p.header, paragraphs: p.paragraphs, highlights: p.highlight?.text ? [{text: p.highlight.text, at: p.highlight.at ?? 1.2}] : []}};
    case 'map': return {...base, type: 'map', props: {title: p.title, to: {focus: ['Iraq']}, from: {focus: ['Iraq'], zoom: 0.7},
      highlight: [{country: 'Iraq', label: ''}, ...(p.highlight ?? []).map((k) => ({country: COUNTRY_NAMES[k] ?? k, label: ''}))],
      pins: (p.pins ?? []).map((x) => ({lon: x.lon, lat: x.lat, label: x.label, at: x.at})), subtitle: p.note ?? 'الحدود تقريبية لأغراض التوضيح'}};
    case 'verdict': {
      const v = brand().verdicts[p.verdict]?.ar ?? p.verdict;
      return {...base, type: 'kinetic', props: {text: `الحكم: *${v}*`, style: 'stomp'}, notes: `verdict on: ${p.claim}`};
    }
    case 'cta': return {...base, type: 'title', props: {kicker: meta.synthetic ? brand().synthetic.handle : brand().account.handle, title: p.text ?? brand().cta.follow.ar, subtitle: p.sub ?? brand().cta.sources.ar, align: 'center'}};
    case 'broll': return null;
    default: return {...base, type: 'kinetic', props: {text: s.type}};
  }
}

export function toStoryboard(reel) {
  const m = reel.meta;
  return {
    meta: {title: m.title, fps: m.fps ?? 30, format: '9:16', theme: 'editorial-dark', direction: 'rtl', voiceover: m.voiceover, generatedBy: 'IRAQ-POLITICAL-MEDIA-STUDIO bridge (do not hand-edit; edit reel.json and re-run `ipms bridge mg`)'},
    theme: mgTheme(),
    scenes: reel.scenes.map((s) => toMgScene(s, m)).filter(Boolean),
  };
}

/** motion-graphics EDL: motion scenes and broll clips interleaved in reel order. */
export function toMgEdl(reel) {
  return {
    format: '9:16', fps: reel.meta.fps ?? 30,
    clips: reel.scenes.map((s) => (s.type === 'broll'
      ? {type: 'broll', src: s.props?.src ?? `broll/TODO-${s.id}.mp4`, duration: s.duration, fadeIn: 0.2, fadeOut: 0.2}
      : {type: 'motion', scene: s.id})),
  };
}

/** Write the bridge outputs into the project folder. Returns the written paths. */
export function bridgeMotionGraphics(dir) {
  const reel = resolveReel(readJSON(path.join(dir, 'reel.json')), dir);
  const sb = toStoryboard(reel);
  const sbPath = path.join(dir, 'motion', 'storyboard.json');
  const edlPath = path.join(dir, 'edit', 'edl.json');
  writeJSON(sbPath, sb);
  writeJSON(edlPath, toMgEdl(reel));
  const pjPath = path.join(dir, 'project.json');
  const pj = exists(pjPath) ? readJSON(pjPath) : {name: path.basename(dir)};
  pj.formats = pj.formats ?? ['9:16'];
  pj.fps = pj.fps ?? 30;
  pj.skills = {...(pj.skills ?? {}), 'motion-graphics': {storyboard: 'motion/storyboard.json', renders: 'motion/renders', edl: 'edit/edl.json', source: 'reel.json via ipms bridge mg'}};
  writeJSON(pjPath, pj);
  return {storyboard: sbPath, edl: edlPath, scenes: sb.scenes.length, brollSlots: reel.scenes.filter((s) => s.type === 'broll').length};
}

