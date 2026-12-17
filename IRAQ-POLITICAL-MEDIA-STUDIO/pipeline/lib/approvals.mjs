import path from 'node:path';
import fs from 'node:fs';
import {readJSON, writeJSON, exists, sha256, fail, STUDIO} from './util.mjs';

/**
 * Human approval gates, hash-locked to the files they approve. Any later edit makes the approval STALE.
 *   script     -> script.md
 *   factcheck  -> script.md + factcheck.json + data/*
 *   storyboard -> reel.json + factcheck.json + data/* (after preview)
 *   legal      -> script.md + reel.json + factcheck.json + data/* + sources/*   (mandatory for investigations)
 */
export const STAGES = {
  script: ['script.md'],
  factcheck: ['script.md', 'factcheck.json', 'data/'],
  storyboard: ['reel.json', 'factcheck.json', 'data/'],
  legal: ['script.md', 'reel.json', 'factcheck.json', 'data/', 'sources/'],
};

/**
 * Custom-composition projects keep their copy in the scene file, so the same stages lock these files instead.
 */
export const CUSTOM_STAGES = {
  script: ['src/scenes.ts'],
  factcheck: ['src/scenes.ts', 'factcheck.json', 'SOURCES.md'],
  storyboard: ['src/scenes.ts', 'src/Video.tsx', 'src/Root.tsx', 'factcheck.json'],
  legal: ['src/scenes.ts', 'src/Video.tsx', 'factcheck.json', 'SOURCES.md', 'sources/'],
};

function stagesFor(dir) {
  const pj = path.join(dir, 'project.json');
  return exists(pj) && readJSON(pj).kind === 'custom-composition' ? CUSTOM_STAGES : STAGES;
}

/** Approvals a reel needs before its final render: the category's gates (investigation adds `legal`). */
export function requiredStages(reel) {
  const C = readJSON(path.join(STUDIO, 'editorial', 'categories.json'));
  const cat = reel?.meta?.category;
  return C.categories[cat]?.gates ?? ['script', 'factcheck', 'storyboard'];
}

function filesFor(dir, entries) {
  const out = [];
  for (const e of entries) {
    const p = path.join(dir, e);
    if (e.endsWith('/')) { if (exists(p)) for (const f of fs.readdirSync(p).sort()) if (fs.statSync(path.join(p, f)).isFile()) out.push(path.join(e, f)); }
    else if (exists(p)) out.push(e);
  }
  return out;
}

export function stageHash(dir, stage) {
  const files = filesFor(dir, stagesFor(dir)[stage] ?? fail(`unknown stage ${stage} (${Object.keys(STAGES).join(', ')})`));
  return sha256(files.map((f) => `${f}\0${sha256(fs.readFileSync(path.join(dir, f)))}`).join('\n'));
}

export function approve(dir, stage, {by, note}) {
  if (!by) fail('approval needs --by "<name of the person approving>"');
  const file = path.join(dir, 'approvals.json');
  const a = exists(file) ? readJSON(file) : {};
  a[stage] = {by, note: note ?? '', at: new Date().toISOString(), hash: stageHash(dir, stage)};
  writeJSON(file, a);
  return a[stage];
}

/** {stage: 'missing'|'current'|'stale'} */
export function approvalStatus(dir) {
  const file = path.join(dir, 'approvals.json');
  const a = exists(file) ? readJSON(file) : {};
  return Object.fromEntries(Object.keys(STAGES).map((s) => [s, !a[s] ? 'missing' : a[s].hash === stageHash(dir, s) ? 'current' : 'stale']));
}
