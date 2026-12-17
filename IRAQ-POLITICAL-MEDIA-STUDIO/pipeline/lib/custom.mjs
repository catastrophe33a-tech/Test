// Custom-composition projects (project.json kind "custom-composition"): their own Remotion composition and scene file
// (e.g. projects/xtq-jurf-reel/src/scenes.ts) instead of reel.json. This module reads that scene file, the single
// source of the copy, and exposes it as a *virtual reel* so the studio gates (validate, fact-check, approvals,
// status/list) apply to it unchanged. Nothing here renders.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {buildSync} from 'esbuild';
import {readJSON, exists, STUDIO} from './util.mjs';
import {loadCategories} from './brand.mjs';
import {styleFindings} from './style.mjs';
import {lintArabic} from '../../shared/arabic.mjs';

const hasTodo = (s) => /\bTODO\b|…TODO|\?\?\?/i.test(String(s ?? ''));

export const isCustom = (dir) => exists(path.join(dir, 'project.json')) && readJSON(path.join(dir, 'project.json')).kind === 'custom-composition';

/** Evaluate the project's scene file (TypeScript, JSON imports inlined by esbuild) without writing anything. */
export function loadSceneModule(dir) {
  const pj = readJSON(path.join(dir, 'project.json'));
  const entry = path.join(dir, pj.sceneFile ?? 'src/scenes.ts');
  if (!exists(entry)) throw new Error(`scene file not found: ${path.relative(dir, entry)}`);
  const r = buildSync({entryPoints: [entry], bundle: true, format: 'iife', globalName: '__scenes', write: false, platform: 'neutral', logLevel: 'silent', external: ['remotion', 'react']});
  const ctx = {};
  vm.runInNewContext(`${r.outputFiles[0].text}\nthis.__scenes = __scenes;`, ctx, {filename: entry});
  const m = ctx.__scenes;
  if (!m?.VIDEO || !Array.isArray(m.SCENES)) throw new Error(`${path.relative(dir, entry)} must export VIDEO and SCENES`);
  return {VIDEO: m.VIDEO, SCENES: m.SCENES, project: pj, entry};
}

/** Claims logged per scene (factcheck.json -> claims.<id>.scene). */
function claimsByScene(fc) {
  const map = new Map();
  for (const [id, c] of Object.entries(fc?.claims ?? {})) if (c.scene) map.set(c.scene, [...(map.get(c.scene) ?? []), id]);
  return map;
}

/** Studio-shaped reel built from the scene file, for the shared gates. Times in seconds. */
export function virtualReel(dir) {
  const {VIDEO, SCENES, project} = loadSceneModule(dir);
  const fcFile = path.join(dir, 'factcheck.json');
  const byScene = claimsByScene(exists(fcFile) ? readJSON(fcFile) : null);
  const fps = VIDEO.fps ?? 30;
  return {
    meta: {
      title: project.title, category: VIDEO.category ?? project.category, format: VIDEO.format ?? project.format ?? null, author: VIDEO.author ?? project.author,
      fps, synthetic: !!project.synthetic, custom: true, composition: project.composition, durationInFrames: VIDEO.durationInFrames,
    },
    scenes: SCENES.map((s) => ({
      id: s.id, type: s.id === 'hook' ? 'hook' : 'headline', duration: s.duration / fps, from: s.from, frames: s.duration, visual: s.visual,
      props: {kicker: s.kicker, date: s.date, text: s.title, sub: s.body, interactive: s.visual === 'question'},
      ...(byScene.get(s.id) ? {claim: byScene.get(s.id)} : {}),
    })),
  };
}

/** Timeline in the same shape as shared/timeline.mjs layout() (frames are explicit in custom projects). */
export function customLayout(reel) {
  const fps = reel.meta.fps;
  const scenes = reel.scenes.map((s) => ({id: s.id, type: s.type, from: s.from, frames: s.frames, start: s.from / fps, end: (s.from + s.frames) / fps}));
  const total = reel.meta.durationInFrames;
  return {fps, total, seconds: total / fps, scenes};
}

/** Validation for custom projects: timeline, canvas, category rules, house style, copy length, claims, brand chrome. */
export function validateCustom(dir, {mode = 'draft', factcheck = null} = {}) {
  const errors = [];
  const warnings = [];
  const E = (m) => errors.push(m);
  const W = (m) => warnings.push(m);
  let reel;
  try { reel = virtualReel(dir); } catch (e) { E(`scene file: ${e.message}`); return {errors, warnings}; }
  const {meta, scenes} = reel;
  const tokens = readJSON(path.join(STUDIO, 'brand', 'tokens.json'));
  const {VIDEO} = loadSceneModule(dir);
  if (VIDEO.width !== tokens.canvas.width || VIDEO.height !== tokens.canvas.height || VIDEO.fps !== tokens.canvas.fps) E(`canvas ${VIDEO.width}x${VIDEO.height}@${VIDEO.fps} must be ${tokens.canvas.width}x${tokens.canvas.height}@${tokens.canvas.fps}`);
  // timeline: contiguous, integer frames, no gaps or overlaps, exact total
  let at = 0;
  const ids = new Set();
  for (const s of scenes) {
    const w = `scene ${s.id}`;
    if (ids.has(s.id)) E(`${w}: duplicate id`);
    ids.add(s.id);
    if (!Number.isInteger(s.from) || !Number.isInteger(s.frames)) E(`${w}: from/duration must be whole frames`);
    if (s.from !== at) E(`${w}: starts at frame ${s.from}, expected ${at} (gap or overlap)`);
    if (s.frames < 24) E(`${w}: ${s.frames} frames is shorter than its 12+12 frame fades`);
    at = s.from + s.frames;
  }
  if (at !== meta.durationInFrames) E(`scenes end at frame ${at} but durationInFrames is ${meta.durationInFrames}`);
  if (meta.durationInFrames / meta.fps > 180) W('longer than 180 s: Reels/Shorts cap');
  // category rules (same as reel.json projects)
  const CAT = loadCategories();
  if (!meta.category) (mode === 'final' ? E : W)('category not set (VIDEO.category)');
  else if (!CAT.categories[meta.category]) E(`category must be one of ${Object.keys(CAT.categories).join(', ')}`);
  if (meta.format && !CAT.formats[meta.format]) E(`format must be one of ${Object.keys(CAT.formats).join(', ')}`);
  else if (meta.format && meta.category && !CAT.formats[meta.format].allowedIn.includes(meta.category)) E(`format ${meta.format} is not allowed in category ${meta.category}`);
  if (meta.category === 'opinion' && !meta.author) (mode === 'final' ? E : W)('opinion needs an author (VIDEO.author)');
  // copy: TODOs, house style, length per screen
  for (const s of scenes) {
    const w = `scene ${s.id}`;
    for (const v of Object.values(s.props)) if (typeof v === 'string' && hasTodo(v)) (mode === 'final' ? E : W)(`${w}: TODO in copy`);
    for (const f of styleFindings(s, {category: meta.category, mode})) (f.level === 'error' ? E : W)(`${w}: ${f.msg}`);
    for (const t of [s.props.text, s.props.sub].filter(Boolean)) for (const l of lintArabic(t)) W(`${w}: ${l}`);
    for (const c of s.claim ?? []) {
      const cl = factcheck?.claims?.[c];
      if (!cl) E(`${w}: claim ${c} is not in factcheck.json`);
      else if (cl.status !== 'verified' && !(cl.status === 'disputed' && meta.format === 'factcheck')) (mode === 'final' ? E : W)(`${w}: claim ${c} is "${cl.status}", must be verified to appear on screen`);
    }
  }
  for (const [id, c] of Object.entries(factcheck?.claims ?? {})) if (c.scene && !ids.has(c.scene)) E(`factcheck ${id}: scene "${c.scene}" does not exist`);
  // studio identity and registration
  const src = path.join(dir, 'src');
  const code = exists(src) ? fs.readdirSync(src).filter((f) => /\.tsx?$/.test(f)).map((f) => fs.readFileSync(path.join(src, f), 'utf8')).join('\n') : '';
  if (!/<BrandFrame\b/.test(code)) (mode === 'final' ? E : W)('composition does not use the studio BrandFrame (wordmark, category chip, progress)');
  const root = fs.readFileSync(path.join(STUDIO, 'engine', 'src', 'Root.tsx'), 'utf8');
  if (meta.composition && !root.includes(path.basename(dir))) (mode === 'final' ? E : W)(`composition ${meta.composition} is not registered in engine/src/Root.tsx`);
  if (meta.synthetic) W('project is SYNTHETIC');
  return {errors, warnings, timeline: customLayout(reel)};
}
