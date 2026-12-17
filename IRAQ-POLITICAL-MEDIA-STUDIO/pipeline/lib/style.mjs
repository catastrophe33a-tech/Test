import path from 'node:path';
import {STUDIO, readJSON} from './util.mjs';

let LEX;
export const lexicon = () => (LEX ??= readJSON(path.join(STUDIO, 'editorial', 'style-lexicon.json')));

const DIACRITICS = /[\u064B-\u065F\u0670\u0640]/g;
const PREFIXES = ['وال', 'بال', 'فال', 'كال', 'لل', 'ال', 'و', 'ف', 'ب', 'ل', 'ك'];
const norm = (s) => String(s ?? '').replace(DIACRITICS, '').replace(/[أإآ]/g, 'ا');
const words = (s) => norm(s).split(/[^\u0600-\u06FF]+/).filter(Boolean);

/** A word matches a term exactly or after stripping common proclitics (و، ب، ال…). */
function hasTerm(text, terms) {
  const ws = words(text);
  const nt = terms.map(norm);
  const hits = new Set();
  for (const w of ws) {
    const forms = [w, ...PREFIXES.filter((p) => w.startsWith(p) && w.length - p.length >= 2).map((p) => w.slice(p.length))];
    for (const t of nt) if (t.includes(' ') ? false : forms.includes(t)) hits.add(t);
  }
  const flat = ` ${ws.join(' ')} `;
  for (const t of nt) if (t.includes(' ') && flat.includes(` ${t} `)) hits.add(t);
  return [...hits];
}

/** Collect every on-screen string of a scene (props walk, minus file paths/ids). */
export function sceneStrings(scene) {
  const out = [];
  const walk = (v, k) => {
    if (typeof v === 'string') { if (!['src', 'dataRef', 'id', 'color', 'fit', 'style', 'verdict', 'labelSide', 'align'].includes(k)) out.push(v); }
    else if (Array.isArray(v)) v.forEach((x) => walk(x, k));
    else if (v && typeof v === 'object') for (const [kk, vv] of Object.entries(v)) walk(vv, kk);
  };
  walk(scene.props ?? {}, '');
  return out;
}

/**
 * Style findings for one scene: [{level: 'error'|'warn', msg}].
 * mode final turns dialect-outside-allowed-scenes into errors; claims always error on dialect.
 */
export function styleFindings(scene, {category, mode = 'draft'} = {}) {
  const L = lexicon();
  const f = [];
  const text = [...sceneStrings(scene), scene.vo ?? ''].join('\n');
  const onScreen = sceneStrings(scene).join('\n');
  const banned = hasTerm(text, L.bannedTerms.terms);
  if (banned.length) f.push({level: scene.type === 'quote' ? 'warn' : 'error', msg: `banned term(s) ${banned.join('، ')} (style guide §4)${scene.type === 'quote' ? ': allowed only verbatim and attributed; editor must confirm' : ''}`});
  const dialectAllowed = scene.type === 'hook' || (scene.type === 'headline' && scene.props?.interactive === true);
  const dialect = [...hasTerm(onScreen, L.dialectMarkers.words), ...L.dialectMarkers.letters.filter((c) => onScreen.includes(c))];
  if (dialect.length && !dialectAllowed && scene.type !== 'quote') {
    const level = scene.claim || mode === 'final' ? 'error' : 'warn';
    f.push({level, msg: `Iraqi dialect (${dialect.join('، ')}) outside an interactive headline/question${scene.claim ? ' inside a claim' : ''}: use simplified MSA (style guide §1)`});
  }
  const months = hasTerm(text, L.months.flag);
  if (months.length) f.push({level: 'warn', msg: `month name(s) ${months.join('، ')}: use Iraqi month names (${L.months.iraqi.slice(0, 3).join('، ')}…)`});
  if (category === 'investigation' && scene.claim && !['broll', 'cta', 'hook', 'map'].includes(scene.type)) {
    const attributed = hasTerm(onScreen, L.attribution.phrases).length > 0 || ['quote', 'document'].includes(scene.type) || scene.props?.source;
    if (!attributed) f.push({level: mode === 'final' ? 'error' : 'warn', msg: 'investigation claim without attribution or on-screen source («بحسب…»، «يُتّهم…»)'});
  }
  return f;
}
