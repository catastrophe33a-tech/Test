// Script analysis, VO timing/alignment, scene allocation, visual identity.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {readJSON, round, die} from './util.mjs';

// ───────────────────────── script parsing
export const norm = (w) => w.toLowerCase().replace(/[^\p{L}\p{N}%]/gu, '');
export const spokenWords = (text) => text.replace(/\*/g, '').replace(/<!--[\s\S]*?-->/g, '').split(/\s+/).filter((w) => norm(w));

/** Units in script order: title (# H1), section (## H2), para. A `<!-- scene: {...} -->` block applies to the next unit. */
export function parseScript(text) {
  const units = [];
  let directive = null; let chapter = 0; let section = null;
  for (let raw of text.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean)) {
    // leading HTML comments (a directive may sit directly above its paragraph, no blank line needed)
    while (raw.startsWith('<!--')) {
      const end = raw.indexOf('-->'); if (end < 0) break;
      const body = raw.slice(4, end).trim(); raw = raw.slice(end + 3).trim();
      const m = body.match(/^scene:\s*(\{[\s\S]*\})$/);
      if (m) { try { directive = JSON.parse(m[1]); } catch (e) { die(`bad scene directive JSON: ${e.message}\n${m[1].slice(0, 120)}`); } }
    }
    if (!raw) continue;
    const lines = raw.split('\n');
    const h = lines[0].match(/^(#{1,2})\s+(.+)$/);
    const take = () => { const d = directive; directive = null; return d; };
    if (h) {
      const kind = h[1].length === 1 ? 'title' : 'section';
      if (kind === 'section') { chapter++; section = h[2].trim(); }
      units.push({kind, text: h[2].trim(), words: [], directive: take(), chapter, section});
      const rest = lines.slice(1).join(' ').trim();
      if (rest) units.push({kind: 'para', text: rest, words: spokenWords(rest), directive: null, chapter, section});
    } else {
      units.push({kind: 'para', text: raw.replace(/\s+/g, ' '), words: spokenWords(raw), directive: take(), chapter, section});
    }
  }
  let off = 0;
  units.forEach((u, i) => { u.index = i; u.wordOffset = off; off += u.words.length; });
  return units;
}

// ───────────────────────── VO timing
/** Accepts {words:[{word|w|text,start,end}]} (Whisper-like) or {segments:[{text,start,end}]}. */
export function loadTimingFile(file) {
  const j = readJSON(file);
  if (Array.isArray(j.words)) return {source: 'file', words: j.words.map((w) => ({w: w.word ?? w.w ?? w.text, start: +w.start, end: +w.end})), file};
  if (Array.isArray(j.segments)) {
    const words = [];
    for (const s of j.segments) {
      const toks = spokenWords(s.text); const d = (s.end - s.start) / Math.max(1, toks.length);
      toks.forEach((t, i) => words.push({w: t, start: s.start + i * d, end: s.start + (i + 1) * d}));
    }
    return {source: 'file(segments, interpolated)', words, file};
  }
  die(`${file}: expected {"words":[…]} or {"segments":[…]}`);
}

/** LCS alignment of script words to timing words (tolerates ASR differences). Returns per-script-word {start,end}. */
export function alignWords(script, timing) {
  const a = script.map(norm); const b = timing.map((t) => norm(t.w));
  if (a.length === b.length && a.every((x, i) => x === b[i])) return {times: timing.map((t) => ({start: t.start, end: t.end})), matched: a.length, ratio: 1};
  const n = a.length, m = b.length;
  const dp = Array.from({length: n + 1}, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const map = new Array(n).fill(-1);
  let i = 0, j = 0;
  while (i < n && j < m) { if (a[i] === b[j]) { map[i++] = j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++; }
  const times = new Array(n);
  const known = map.map((v, k) => (v >= 0 ? k : -1)).filter((k) => k >= 0);
  if (!known.length) die('VO timing does not match the script at all');
  for (let k = 0; k < n; k++) {
    if (map[k] >= 0) { times[k] = {start: timing[map[k]].start, end: timing[map[k]].end}; continue; }
    const p = [...known].reverse().find((x) => x < k); const q = known.find((x) => x > k);
    const tp = p !== undefined ? timing[map[p]].end : timing[0].start; const tq = q !== undefined ? timing[map[q]].start : timing.at(-1).end;
    const pi = p ?? -1; const qi = q ?? n; const frac = (k - pi) / (qi - pi);
    const s = tp + (tq - tp) * (frac - 1 / (qi - pi)); const e = tp + (tq - tp) * frac;
    times[k] = {start: Math.max(tp, s), end: Math.max(tp, e)};
  }
  return {times, matched: known.length, ratio: known.length / n};
}

/** Estimated timing when no VO exists yet: wpm pacing, sentence/paragraph pauses, fixed time for cards. */
export function estimateTiming(units, pacing) {
  const wpw = 60 / (pacing.wpm ?? 150); let t = 0; const words = [];
  for (const u of units) {
    if (u.kind !== 'para') { t += u.kind === 'title' ? 3.4 : 3.0; continue; }
    for (const w of u.text.replace(/\*/g, '').split(/\s+/).filter((x) => norm(x))) {
      words.push({w, start: t, end: t + wpw * 0.85}); t += wpw; if (/[.!?]["”]?$/.test(w)) t += 0.3;
    }
    t += 0.5;
  }
  return {source: 'estimate', words};
}

// ───────────────────────── allocation
const NUM = /([$€£]?\s?\d[\d,.]*\s?(%|percent|million|billion|trillion|k|bn|m)?)/gi;
const YEAR = /\b(1[89]\d{2}|20\d{2})\b/g;
const isYear = (s) => /^(1[89]\d{2}|20\d{2})$/.test(s);
const EXTRA_PLACES = ['Gulf', 'Middle East', 'Europe', 'Africa', 'Asia', 'Strait of Hormuz', 'Red Sea', 'Suez'];

export function countryList(mgDir) {
  try {
    const req = createRequire(path.join(mgDir, 'engine', 'package.json'));
    return req('world-atlas/countries-110m.json').objects.countries.geometries.map((g) => g.properties.name).filter((n) => n && n.length > 3);
  } catch { return []; }
}

export function classify(u, ctx) {
  const t = u.text;
  const quote = t.match(/["“]([^"”]{12,220})["”]/);
  const years = [...new Set(t.match(YEAR) ?? [])];
  const nums = (t.match(NUM) ?? []).map((n) => n.trim().replace(/[,.;:]+$/, '')).filter((n) => /\d/.test(n) && !isYear(n));
  const places = [...new Set(t.match(ctx.placeRe) ?? [])];
  const wc = u.words.length;
  if (quote) return {type: 'quote', reason: 'direct quotation', props: {text: quote[1], attribution: 'TODO', highlight: []}};
  if (years.length >= 3) return {type: 'timeline', reason: `${years.length} dates`, props: {title: 'TODO', events: years.sort().map((y) => ({date: y, label: 'TODO'}))}};
  if (years.length >= 2 && nums.length >= 2) return {type: 'line-chart', reason: 'values over time', props: {title: 'TODO', series: [{name: 'TODO', points: years.sort().map((y, i) => [+y, parseFloat((nums[i] ?? nums[0]).replace(/[^\d.]/g, '')) || 0])}], source: 'TODO'}};
  if (nums.length >= 3) return {type: 'bar-chart', reason: `${nums.length} figures → comparison`, props: {title: 'TODO', data: nums.slice(0, 6).map((n) => ({label: 'TODO', value: parseFloat(n.replace(/[^\d.]/g, '')) || 0})), source: 'TODO'}};
  if (places.length) return {type: 'map', reason: `places: ${places.join(', ')}`, props: {title: 'TODO', from: {center: [15, 25], zoom: 1}, to: {focus: places.slice(0, 4)}, highlight: places.slice(0, 4).map((c) => ({country: c})), dimOthers: true}};
  if (nums.length) return {type: 'stat', reason: `key figure ${nums[0]}`, props: {label: 'TODO', value: parseFloat(nums[0].replace(/[^\d.]/g, '')) || 0, suffix: /%|percent/i.test(nums[0]) ? '%' : '', source: 'TODO'}};
  if (/\b(because|leads? to|result(s|ed)? in|therefore|which means|causes?)\b/i.test(t)) return {type: 'diagram', reason: 'causal language', props: {title: 'TODO', nodes: [{id: 'a', label: 'Cause', x: 0.3, y: 0.55}, {id: 'b', label: 'Effect', x: 0.7, y: 0.55}], edges: [{from: 'a', to: 'b'}]}};
  if (wc <= 14) return {type: 'kinetic', reason: 'short punchy line', props: {style: 'rise'}};
  return null; // narrative → collage
}

/** Resolve {"dataRef": "data/x.json"} into chart props so numbers always trace to a source file. */
export function applyDataRef(projectDir, type, props) {
  if (!props.dataRef) return props;
  const f = path.join(projectDir, props.dataRef);
  if (!fs.existsSync(f)) die(`dataRef not found: ${props.dataRef}`);
  const d = readJSON(f); const out = {...props}; delete out.dataRef;
  if (type === 'bar-chart' && d.rows) out.data = d.rows;
  if (type === 'line-chart' && d.series) out.series = d.series;
  if (d.unit && !out.unit && type === 'bar-chart') out.unit = d.unit === '%' ? '%' : '';
  if (!out.source || out.source === 'TODO') out.source = `${d.synthetic ? 'SYNTHETIC ' : ''}${props.dataRef}`;
  return out;
}

/** Translucent scrim in the style's background colour so overlays stay legible on any B-roll. */
function scrim(hex = '#0f1115') {
  const h = hex.replace('#', ''); const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(f.slice(0, 6), 16); return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, 0.55)`;
}
const DATA_TYPES = new Set(['stat', 'bar-chart', 'line-chart', 'map', 'timeline', 'diagram']);

export function allocate(units, ctx) {
  const scenes = []; let n = 0; let chapterNo = 0;
  for (const u of units) {
    const d = u.directive ?? {};
    const id = d.id ?? `s${String(++n).padStart(2, '0')}`;
    const base = {id, order: n, unit: u.index, text: u.text, kind: u.kind, chapter: u.chapter, section: u.section, wordRange: u.words.length ? [u.wordOffset, u.wordOffset + u.words.length - 1] : null, directive: u.directive ?? undefined};
    let route, type, props = {}, reason;
    if (u.kind === 'title') { route = 'motion'; type = 'title'; reason = 'script title'; props = {kicker: ctx.style.kicker ?? '', title: u.text, subtitle: '', letterbox: true}; }
    else if (u.kind === 'section') { chapterNo++; route = 'motion'; type = 'section'; reason = 'chapter heading'; props = {number: String(chapterNo).padStart(2, '0'), label: 'Chapter', title: u.text}; }
    else {
      const c = classify(u, ctx);
      if (!c) { route = 'collage'; reason = 'narrative / scene-setting → B-roll'; }
      else { type = c.type; props = c.props; reason = c.reason; route = DATA_TYPES.has(type) && u.words.length >= (ctx.style.pacing?.bothMinWords ?? 28) ? 'both' : 'motion'; if (route === 'both') reason += ' over long narration → B-roll with data overlay'; }
    }
    if (d.route) { route = d.route; reason = `directive: route=${d.route}${d.reason ? ` (${d.reason})` : ''}`; }
    if (d.type) { if (d.type !== type) props = {}; type = d.type; reason = `directive: type=${d.type}`; }
    if (route !== 'collage' && !type) die(`scene ${id}: route ${route} needs a motion "type"`);
    props = applyDataRef(ctx.projectDir, type, {...props, ...(d.props ?? {})});
    scenes.push({...base, route, reason,
      motion: route === 'collage' ? null : {type, props, sfx: d.sfx ?? defaultSfx(type), camera: d.camera, background: d.background ?? (route === 'both' ? scrim(ctx.style.colors?.bg) : undefined), overrides: d.overrides},
      collage: route === 'motion' ? null : {brief: d.collage?.brief ?? briefFrom(u), assets: d.collage?.assets ?? [], layers: d.collage?.layers},
    });
  }
  return scenes;
}
const defaultSfx = (type) => ({title: [{at: 0.25, src: 'impact', gain: 0.5}], section: [{at: 0, src: 'whoosh', gain: 0.5}], stat: [{at: 0.3, src: 'riser', gain: 0.2}], quote: [], kinetic: []}[type] ?? []);
const STOP = new Set('the a an and or of to in on for with is are was were it its this that these those from by as at be been has have had will would which who whom into over under between more most than then there their they them our we you your not but if so such'.split(' '));
function briefFrom(u) {
  const kw = [...new Set(u.text.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w)))].slice(0, 8);
  return {narration: u.text, keywords: kw, mood: 'documentary, editorial', note: 'neutral brief; the adapter decides how to realise it'};
}

// ───────────────────────── timeline from VO
const MIN_CARD = 1.2; const LEAD = 0.25; const TAIL = 0.6; const CARD_TAIL = 2.5;

export function timeline(scenes, wordTimes, fps, pacing = {}) {
  const lead = pacing.leadIn ?? LEAD; const tail = pacing.tail ?? TAIL;
  const q = (t) => Math.round(t * fps) / fps;
  const spoken = scenes.filter((s) => s.wordRange);
  if (!spoken.length) die('script has no spoken paragraphs');
  const first = (s) => wordTimes[s.wordRange[0]].start; const last = (s) => wordTimes[s.wordRange[1]].end;
  const issues = [];
  // spoken scene start/end
  spoken.forEach((s, k) => {
    const prev = spoken[k - 1]; const gapBefore = prev ? first(s) - last(prev) : first(s);
    s.start = first(s) - Math.min(lead, Math.max(0, gapBefore / 2));
  });
  spoken.forEach((s, k) => {
    const next = spoken[k + 1]; const cardsAfter = next ? scenes.slice(s.order, next.order - 1).length : scenes.slice(s.order).length;
    s.end = next ? (cardsAfter ? last(s) + 0.3 : next.start) : last(s) + tail;
  });
  // cards share the pause around them
  let i = 0;
  while (i < scenes.length) {
    if (scenes[i].wordRange) { i++; continue; }
    let j = i; while (j < scenes.length && !scenes[j].wordRange) j++;
    const run = scenes.slice(i, j); const before = scenes[i - 1]; const after = scenes[j];
    const from = before ? before.end : 0;
    if (after) {
      const region = after.start - from; const each = region / run.length;
      if (each < MIN_CARD) issues.push({level: 'error', scene: run[0].id, msg: `VO pause before "${after.text.slice(0, 40)}…" is ${round(region)}s; ${run.length} card(s) need ≥ ${round(MIN_CARD * run.length)}s. Leave a longer pause in the voiceover (or drop the card).`});
      run.forEach((s, k) => { s.start = from + each * k; s.end = from + each * (k + 1); });
    } else run.forEach((s, k) => { s.start = from + CARD_TAIL * k; s.end = from + CARD_TAIL * (k + 1); });
    i = j;
  }
  // frame-quantise boundaries so durations add up exactly
  scenes.forEach((s, k) => { s.start = k === 0 ? 0 : scenes[k - 1].end; });
  scenes.forEach((s) => { s.start = round(q(s.start), 4); s.end = round(q(s.end), 4); });
  scenes.forEach((s, k) => { if (k) s.start = scenes[k - 1].end; s.duration = round(s.end - s.start, 4); });
  for (const s of scenes) if (s.duration < 1) issues.push({level: 'error', scene: s.id, msg: `scene is only ${s.duration}s long`});
  return {total: scenes.at(-1).end, issues};
}

// ───────────────────────── visual identity
export function themeFromStyle(style) {
  const c = style.colors ?? {}; const f = style.fonts ?? {}; const tx = style.texture ?? {};
  const o = {};
  for (const k of ['bg', 'ink', 'muted', 'accent', 'accent2', 'paper', 'grid', 'positive', 'negative']) if (c[k]) o[k] = c[k];
  if (f.display) o.fontDisplay = f.display; if (f.body) o.fontBody = f.body; if (f.serif) o.fontSerif = f.serif; if (f.mono) o.fontMono = f.mono;
  if (tx.grain !== undefined) o.grain = tx.grain; if (tx.vignette !== undefined) o.vignette = tx.vignette;
  return o;
}
export const styleExport = (style) => ({name: style.name, palette: style.colors, fonts: style.fonts, texture: style.texture, pacing: style.pacing, collage: style.collage ?? {}, note: 'Neutral export for any B-roll adapter; values come from style.json'});

const ALWAYS_OK = new Set(['#fff', '#ffffff', '#000', '#000000']);
export function styleCheck(style, scenes) {
  const pal = new Set(Object.values(style.colors ?? {}).filter((v) => /^#/.test(v)).map((v) => v.toLowerCase()));
  (style.allowedColors ?? []).forEach((c) => pal.add(c.toLowerCase()));
  const issues = [];
  const scan = (o, where) => {
    if (typeof o === 'string') { if (/^#[0-9a-f]{3,8}$/i.test(o) && !pal.has(o.toLowerCase()) && !ALWAYS_OK.has(o.toLowerCase())) issues.push({level: 'warn', scene: where, msg: `off-palette colour ${o}`}); }
    else if (Array.isArray(o)) o.forEach((x) => scan(x, where));
    else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === 'font' && typeof v === 'string' && !['display', 'body', 'serif', 'mono'].includes(v)) issues.push({level: 'warn', scene: where, msg: `font "${v}" is not one of the style fonts`}); scan(v, where); }
  };
  for (const s of scenes) { if (s.motion) scan(s.motion.props, s.id); if (s.collage?.layers) scan(s.collage.layers, s.id); }
  return issues;
}

export function timingStats(scenes, pacing = {}) {
  const spoken = scenes.filter((s) => s.wordRange); const d = scenes.map((s) => s.duration);
  const issues = [];
  for (const s of scenes) {
    if (pacing.maxScene && s.duration > pacing.maxScene) issues.push({level: 'warn', scene: s.id, msg: `${round(s.duration)}s exceeds style maxScene ${pacing.maxScene}s — consider splitting`});
    if (pacing.minScene && s.wordRange && s.duration < pacing.minScene) issues.push({level: 'warn', scene: s.id, msg: `${round(s.duration)}s is under style minScene ${pacing.minScene}s`});
  }
  return {scenes: scenes.length, spoken: spoken.length, avgSeconds: round(d.reduce((a, b) => a + b, 0) / d.length), shortest: round(Math.min(...d)), longest: round(Math.max(...d)), issues};
}
