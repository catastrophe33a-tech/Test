import path from 'node:path';
import fs from 'node:fs';
import {readJSON, writeJSON, exists, sha256, fail} from './util.mjs';

/**
 * Human approval gates, hash-locked to the files they approve. Any later edit makes the approval STALE.
 *   script     -> script.md
 *   factcheck  -> script.md + factcheck.json + data/*
 *   storyboard -> reel.json + factcheck.json + data/* (after preview)
 */
export const STAGES = {
  script: ['script.md'],
  factcheck: ['script.md', 'factcheck.json', 'data/'],
  storyboard: ['reel.json', 'factcheck.json', 'data/'],
};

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
  const files = filesFor(dir, STAGES[stage] ?? fail(`unknown stage ${stage} (${Object.keys(STAGES).join(', ')})`));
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
