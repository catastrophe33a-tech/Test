import fs from 'node:fs';
import path from 'node:path';
import {lintArabic, hasArabic} from '../../shared/arabic.mjs';
import {layout, speakSeconds, transitionFrames, toFrames} from '../../shared/timeline.mjs';
import {readJSON, exists} from './util.mjs';
import {categoryOf, loadCategories} from './brand.mjs';
import {styleFindings} from './style.mjs';

/**
 * Scene types and their contract. `needsClaim`: scene shows a checkable fact -> must reference a verified claim.
 * `needsSource`: an on-screen source line is required. Keep in sync with engine/src/scenes/registry.tsx.
 */
export const SCENE_TYPES = {
  hook: {required: ['text'], text: ['kicker', 'text', 'sub']},
  headline: {required: [], anyOf: [['text', 'words']], text: ['text']},
  stat: {required: ['value', 'label'], needsClaim: true, needsSource: true, text: ['label', 'caption']},
  bars: {required: ['data'], needsClaim: true, needsSource: true, text: ['title']},
  timeline: {required: ['events'], needsClaim: true, needsSource: true, text: ['title']},
  quote: {required: ['text', 'speaker'], needsClaim: true, needsSource: true, text: ['text']},
  document: {required: ['paragraphs'], needsClaim: true, needsSource: true, text: ['header']},
  map: {required: [], text: ['title']},
  verdict: {required: ['claim', 'verdict'], needsClaim: true, needsSource: true, text: ['claim', 'explanation']},
  broll: {required: [], text: []},
  cta: {required: [], text: ['text', 'sub']},
};
export const VERDICTS = ['true', 'false', 'misleading', 'unproven', 'context'];
export const LABELS = ['news', 'analysis', 'opinion', 'investigation', 'breaking', 'factcheck', 'explainer']; // legacy meta.label values
export const TRANSITIONS = ['fade', 'slide', 'wipe', 'push', 'none', 'cut'];

/** "data/x.json#a.b" -> value. Throws on missing file/key. */
export function readDataRef(dir, ref) {
  const [file, key] = ref.split('#');
  const p = path.join(dir, file);
  if (!exists(p)) throw new Error(`dataRef file not found: ${file}`);
  let v = readJSON(p);
  for (const k of (key ?? '').split('.').filter(Boolean)) {
    if (v == null || !(k in v)) throw new Error(`dataRef key not found: ${ref}`);
    v = v[k];
  }
  return v;
}

/** Resolve `props.dataRef` so every figure is pulled from data/*.json (never typed twice). */
export function resolveReel(reel, dir) {
  const out = structuredClone(reel);
  for (const s of out.scenes) {
    const ref = s.props?.dataRef;
    if (!ref) continue;
    const v = readDataRef(dir, ref);
    if (s.type === 'stat') s.props.value = v;
    else if (s.type === 'bars') s.props.data = v;
    else if (s.type === 'timeline') s.props.events = v;
    else s.props.data = v;
  }
  return out;
}

const hasTodo = (o) => /\bTODO\b/.test(JSON.stringify(o ?? {}));
const claimsOf = (s) => (s.claim ? (Array.isArray(s.claim) ? s.claim : [s.claim]) : []);

/**
 * Validate a reel. mode: 'draft' (preview allowed) | 'final' (render/export).
 * Returns {errors[], warnings[], timeline}.
 */
export function validateReel(reel, dir, {mode = 'draft', factcheck = null} = {}) {
  const errors = [];
  const warnings = [];
  const E = (m) => errors.push(m);
  const W = (m) => warnings.push(m);
  if (!reel?.meta) E('missing meta');
  if (!Array.isArray(reel?.scenes) || !reel.scenes.length) { E('no scenes'); return {errors, warnings}; }
  const m = reel.meta;
  const fps = m.fps ?? 30;
  if (![24, 25, 30, 60].includes(fps)) E(`meta.fps ${fps} not supported`);
  if (!m.title || hasTodo(m.title)) (mode === 'final' ? E : W)('meta.title missing or TODO');
  const CAT = loadCategories();
  const {category, format, legacy} = categoryOf(m);
  if (m.category && !CAT.categories[m.category]) E(`meta.category must be one of ${Object.keys(CAT.categories).join(', ')}`);
  if (m.format && !CAT.formats[m.format]) E(`meta.format must be one of ${Object.keys(CAT.formats).join(', ')}`);
  if (m.format && category && CAT.formats[m.format] && !CAT.formats[m.format].allowedIn.includes(category)) E(`format ${m.format} is not allowed in category ${category} (allowed: ${CAT.formats[m.format].allowedIn.join(', ')})`);
  if (m.label && !LABELS.includes(m.label)) E(`meta.label must be one of ${LABELS.join(', ')}`);
  if (legacy) W(`legacy meta.label "${m.label}": set meta.category (${Object.keys(CAT.categories).join('/')}) and optional meta.format`);
  if (!category) (mode === 'final' ? E : W)(`meta.category not set: every reel shows one of ${Object.keys(CAT.categories).map((k) => CAT.categories[k].ar).join(' / ')}`);
  if (category === 'opinion' && !m.author) (mode === 'final' ? E : W)('opinion reels must name the author on screen (meta.author)');
  if (m.digits && !['arab', 'latn'].includes(m.digits)) E('meta.digits must be arab or latn');
  if (m.voiceover && !exists(path.join(dir, m.voiceover))) (mode === 'final' ? E : W)(`voiceover not found: ${m.voiceover}`);

  const ids = new Set();
  reel.scenes.forEach((s, i) => {
    const w = `scene ${i + 1} (${s.id ?? '?'})`;
    if (!s.id) E(`${w}: missing id`);
    else if (!/^[a-z0-9][a-z0-9-]*$/.test(s.id)) E(`${w}: id must be lowercase a-z0-9-`);
    if (ids.has(s.id)) E(`${w}: duplicate id`);
    ids.add(s.id);
    const spec = SCENE_TYPES[s.type];
    if (!spec) { E(`${w}: unknown type "${s.type}" (known: ${Object.keys(SCENE_TYPES).join(', ')})`); return; }
    if (!(s.duration > 0)) E(`${w}: duration must be > 0`);
    const p = s.props ?? {};
    for (const k of spec.required) if (p[k] === undefined && !(p.dataRef && ['value', 'data', 'events'].includes(k))) E(`${w}: props.${k} is required for ${s.type}`);
    for (const group of spec.anyOf ?? []) if (!group.some((k) => p[k] !== undefined)) E(`${w}: one of props.${group.join('/')} is required`);
    if (s.transition && !TRANSITIONS.includes(s.transition.type)) E(`${w}: transition.type must be one of ${TRANSITIONS.join(', ')}`);
    if (i > 0) {
      const tf = transitionFrames(reel.scenes, i, fps);
      if (tf >= Math.min(toFrames(s.duration, fps), toFrames(reel.scenes[i - 1].duration, fps))) E(`${w}: transition longer than a neighbouring scene`);
    }
    if (s.type === 'verdict' && p.verdict && !VERDICTS.includes(p.verdict)) E(`${w}: verdict must be one of ${VERDICTS.join(', ')}`);
    if (hasTodo(s)) (mode === 'final' ? E : W)(`${w}: contains TODO placeholders`);
    if (spec.needsSource && !p.source) (mode === 'final' ? E : W)(`${w}: ${s.type} needs an on-screen props.source`);
    if (spec.needsClaim && !claimsOf(s).length) (mode === 'final' ? E : W)(`${w}: ${s.type} shows a fact: reference a claim id ("claim": "c1")`);
    if (p.dataRef) { try { readDataRef(dir, p.dataRef); } catch (e) { E(`${w}: ${e.message}`); } }
    if (s.vo) {
      const need = speakSeconds(s.vo, 2.6);
      if (need > s.duration + 0.3) W(`${w}: VO needs ~${need.toFixed(1)}s at 2.6 words/s, scene is ${s.duration}s`);
    }
    for (const k of spec.text) {
      const v = p[k];
      if (typeof v !== 'string' || hasTodo(v)) continue;
      if (!hasArabic(v) && v.length > 3 && !['source'].includes(k)) W(`${w}: props.${k} has no Arabic text`);
      for (const issue of lintArabic(v, {maxWords: k === 'text' && s.type === 'quote' ? 30 : k === 'explanation' ? 22 : 12})) W(`${w}: props.${k}: ${issue}`);
    }
    for (const f of styleFindings(s, {category, mode})) (f.level === 'error' ? E : W)(`${w}: ${f.msg}`);
    if (s.type === 'broll') {
      if (p.src) { if (!exists(path.join(dir, p.src))) (mode === 'final' ? E : W)(`${w}: broll src not found: ${p.src}`); }
      else (mode === 'final' ? E : W)(`${w}: broll slot is PENDING (no src): fill it with \`ipms collage ingest\` or \`ipms library use\``);
    }
    for (const sfx of s.sfx ?? []) if (!exists(path.join(dir, sfx.src))) W(`${w}: sfx not found: ${sfx.src}`);
    if (factcheck) {
      for (const c of claimsOf(s)) {
        const cl = factcheck.claims?.[c];
        if (!cl) E(`${w}: claim ${c} is not in factcheck.json`);
        else if (cl.status !== 'verified' && !(cl.status === 'disputed' && format === 'factcheck') && !(s.type === 'verdict')) (mode === 'final' ? E : W)(`${w}: claim ${c} is "${cl.status}", must be verified to appear on screen`);
      }
    }
  });
  if (m.synthetic) W('project is SYNTHETIC (demo data): rendered with a watermark; export refuses without --allow-synthetic');
  const tl = layout(reel.scenes, fps);
  if (tl.seconds > 180) W(`reel is ${tl.seconds.toFixed(1)}s: Instagram Reels / Shorts cap at 180 s`);
  return {errors, warnings, timeline: tl};
}

export const loadReel = (dir) => readJSON(path.join(dir, 'reel.json'));
export const loadFactcheck = (dir) => (exists(path.join(dir, 'factcheck.json')) ? readJSON(path.join(dir, 'factcheck.json')) : null);
export const readText = (p) => (exists(p) ? fs.readFileSync(p, 'utf8') : '');
