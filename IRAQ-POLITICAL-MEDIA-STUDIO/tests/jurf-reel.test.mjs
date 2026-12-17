// Imported custom-composition project projects/xtq-jurf-reel: editable scene file, studio identity, Remotion wiring,
// house style, fact-check log. Static checks only: nothing is rendered.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {build} from 'esbuild';
import {STUDIO, sandbox, cli, haveFfmpeg, fixtureClip} from './helpers.mjs';
import * as FF from '../pipeline/lib/ffmpeg.mjs';
import {validateCustom, virtualReel} from '../pipeline/lib/custom.mjs';
import {approvalStatus} from '../pipeline/lib/approvals.mjs';
import {readJSON} from '../pipeline/lib/util.mjs';
import {loadBrand, loadCategories} from '../pipeline/lib/brand.mjs';
import {styleFindings} from '../pipeline/lib/style.mjs';

const DIR = path.join(STUDIO, 'projects', 'xtq-jurf-reel');
const tokens = readJSON(path.join(STUDIO, 'brand', 'tokens.json'));

/** Load src/scenes.ts as the bundler sees it (JSON imports inlined), without touching the file. */
async function loadScenes() {
  const r = await build({entryPoints: [path.join(DIR, 'src', 'scenes.ts')], bundle: true, format: 'esm', write: false, platform: 'neutral', logLevel: 'silent'});
  return import(`data:text/javascript;base64,${Buffer.from(r.outputFiles[0].text).toString('base64')}`);
}

test('jurf: project layout kept, no second package.json (single Remotion/React install)', () => {
  for (const f of ['src/index.ts', 'src/Root.tsx', 'src/Video.tsx', 'src/scenes.ts', 'SOURCES.md', 'README.md', 'IMPORT.md', 'project.json', 'factcheck.json', 'tsconfig.json']) assert.ok(fs.existsSync(path.join(DIR, f)), f);
  assert.ok(!fs.existsSync(path.join(DIR, 'package.json')), 'nested package.json would install React 18 next to the studio React 19');
  assert.ok(!fs.existsSync(path.join(DIR, 'node_modules')));
  const pj = readJSON(path.join(DIR, 'project.json'));
  assert.equal(pj.composition, 'JurfReel');
  assert.equal(pj.synthetic, false);
});

test('jurf: editable timeline is contiguous and totals exactly 900 frames at 30 fps', async () => {
  const {VIDEO, SCENES} = await loadScenes();
  assert.equal(VIDEO.durationInFrames, 900);
  assert.equal(VIDEO.fps, 30);
  assert.deepEqual([VIDEO.width, VIDEO.height], [1080, 1920]);
  let at = 0;
  for (const s of SCENES) {
    assert.equal(s.from, at, `${s.id} starts at ${s.from}, expected ${at}`);
    assert.ok(s.duration >= 24, `${s.id}: shorter than its 12+12 frame fades`);
    at += s.duration;
  }
  assert.equal(at, VIDEO.durationInFrames);
  assert.equal(new Set(SCENES.map((s) => s.id)).size, SCENES.length, 'unique scene ids');
});

test('jurf: identity comes from the studio brand (XTQ Reports, @xtqreports, tokens, safe area)', async () => {
  const {VIDEO} = await loadScenes();
  const b = loadBrand();
  assert.equal(VIDEO.brand.name, 'XTQ Reports');
  assert.equal(VIDEO.brand.handle, '@xtqreports');
  assert.equal(VIDEO.brand.handle, b.account.handle);
  assert.equal(VIDEO.brand.background, tokens.color.ink);
  assert.equal(VIDEO.brand.red, tokens.color.accent);
  assert.equal(VIDEO.brand.gold, tokens.color.signal);
  assert.deepEqual(VIDEO.safeArea, tokens.canvas.safeArea);
  assert.ok(loadCategories().categories[VIDEO.category], `category ${VIDEO.category}`);
  const video = fs.readFileSync(path.join(DIR, 'src', 'Video.tsx'), 'utf8');
  for (const old of ['#0B0F19', '#EF4444', '#F59E0B', '#9CA3AF', 'Arial', '/899']) assert.ok(!video.includes(old), `Video.tsx still uses ${old}`);
  assert.match(video, /<BrandFrame category=\{VIDEO.category\}/);
  assert.match(video, /ensureFonts\(\)/);
  const root = fs.readFileSync(path.join(STUDIO, 'engine', 'src', 'Root.tsx'), 'utf8');
  assert.match(root, /<JurfReelComposition \/>/, 'registered in the studio Remotion root');
});

test('jurf: copy passes the house-style lint (no errors; warnings are editorial to-dos)', async () => {
  const {VIDEO, SCENES} = await loadScenes();
  for (const s of SCENES) {
    const scene = {type: s.id === 'hook' ? 'hook' : 'headline', props: {kicker: s.kicker, date: s.date, text: s.title, sub: s.body, interactive: s.visual === 'question'}};
    const errors = styleFindings(scene, {category: VIDEO.category}).filter((f) => f.level === 'error');
    assert.deepEqual(errors, [], s.id);
  }
});

test('jurf: copy is clean for the house style (only fact-check warnings remain)', () => {
  const v = validateCustom(DIR, {factcheck: readJSON(path.join(DIR, 'factcheck.json'))});
  assert.deepEqual(v.errors, []);
  assert.deepEqual(v.warnings.filter((w) => !/must be verified to appear on screen/.test(w)), []);
});

test('jurf: fact-check log covers every scene with a factual claim and every source is registered', async () => {
  const {SCENES} = await loadScenes();
  const fc = readJSON(path.join(DIR, 'factcheck.json'));
  const covered = new Set(Object.values(fc.claims).map((c) => c.scene));
  for (const s of SCENES) assert.ok(covered.has(s.id), `scene ${s.id} has no claim logged`);
  for (const [id, c] of Object.entries(fc.claims)) {
    for (const src of c.sources) assert.ok(fc.sources[src], `${id}: source ${src} not registered`);
    if (c.status === 'verified') assert.ok(c.checkedBy && c.sources.length, `${id}: verified needs checkedBy and a source`);
  }
});

/** Sandbox with a copy of the Jurf project; brand/ is linked so the scene file's ../../../brand imports resolve. */
function jurfSandbox() {
  const sb = sandbox();
  fs.cpSync(DIR, path.join(sb.projects, 'xtq-jurf-reel'), {recursive: true, filter: (src) => !/[\\/](renders|previews|exports|edit)([\\/]|$)|approvals\.json$/.test(path.relative(DIR, src) ? `/${path.relative(DIR, src)}` : '')});
  fs.symlinkSync(path.join(STUDIO, 'brand'), path.join(sb.root, 'brand'));
  return {...sb, jurf: path.join(sb.projects, 'xtq-jurf-reel')};
}

test('jurf pipeline: listed, status, draft validates, final and fact-check gates block while claims are unverified', () => {
  const sb = jurfSandbox();
  try {
    const list = cli(['list'], sb.env);
    assert.match(list.out, /xtq-jurf-reel\s+30s\s+news\s+custom:JurfReel/);
    assert.match(cli(['status', 'xtq-jurf-reel'], sb.env).out, /900 frames @ 30 fps.*custom composition JurfReel[\s\S]*decision\s+headline \[c4,c5\]/);
    assert.equal(cli(['validate', 'xtq-jurf-reel'], sb.env).code, 0);
    const fin = cli(['validate', 'xtq-jurf-reel', '--final'], sb.env);
    assert.equal(fin.code, 1);
    assert.match(fin.all, /claim c7 is "unverified"/);
    assert.equal(cli(['factcheck', 'xtq-jurf-reel'], sb.env).code, 1);
    assert.match(cli(['approve', 'xtq-jurf-reel', '--stage', 'factcheck', '--by', 'Checker'], sb.env).all, /cannot approve factcheck/);
    const fr = cli(['render', 'xtq-jurf-reel', '--final'], sb.env);
    assert.equal(fr.code, 1);
    assert.match(fr.all, /final render blocked/, 'gated before anything is rendered');
    assert.ok(!fs.existsSync(path.join(sb.jurf, 'renders')), 'nothing rendered');
    const ex = cli(['export', 'xtq-jurf-reel', '--preset', 'all'], sb.env);
    assert.equal(ex.code, 1);
    assert.match(ex.all, /no edit\/final\/master.mp4/);
    assert.match(cli(['assemble', 'xtq-jurf-reel'], sb.env).all, /run `ipms render --final`/);
  } finally { sb.cleanup(); }
});

test('jurf pipeline: approvals are hash-locked to the scene file; verified claims open the fact-check gate', () => {
  const sb = jurfSandbox();
  try {
    assert.equal(cli(['approve', 'xtq-jurf-reel', '--stage', 'script', '--by', 'Editor'], sb.env).code, 0);
    assert.equal(approvalStatus(sb.jurf).script, 'current');
    const f = path.join(sb.jurf, 'src', 'scenes.ts');
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('شنو قصة جرف الصخر؟', 'ما قصة جرف الصخر؟'));
    assert.equal(approvalStatus(sb.jurf).script, 'stale', 'editing copy in scenes.ts invalidates the approval');
    // simulate a completed fact-check in the sandbox only
    const fcFile = path.join(sb.jurf, 'factcheck.json');
    const fc = readJSON(fcFile);
    for (const c of Object.values(fc.claims)) Object.assign(c, {status: 'verified', checkedBy: 'Test', sources: c.sources.length ? c.sources : ['s1']});
    fs.writeFileSync(fcFile, JSON.stringify(fc));
    assert.equal(cli(['factcheck', 'xtq-jurf-reel'], sb.env).code, 0);
    assert.equal(cli(['approve', 'xtq-jurf-reel', '--stage', 'factcheck', '--by', 'Checker'], sb.env).code, 0);
    assert.equal(cli(['validate', 'xtq-jurf-reel', '--final'], sb.env).code, 0);
    assert.match(cli(['approve', 'xtq-jurf-reel', '--stage', 'storyboard', '--by', 'Editor'], sb.env).all, /ipms preview/, 'storyboard still needs a reviewed preview');
  } finally { sb.cleanup(); }
});

test('jurf pipeline: validateCustom catches timeline gaps, bad category and dialect inside a claim', () => {
  const sb = jurfSandbox();
  try {
    const f = path.join(sb.jurf, 'src', 'scenes.ts');
    const orig = fs.readFileSync(f, 'utf8');
    fs.writeFileSync(f, orig.replace("id: '2014', from: 120", "id: '2014', from: 125").replace("category: 'news' as", "category: 'gossip' as").replace('قرار بدخول القوات المسلحة', 'هسه قرار بدخول القوات المسلحة'));
    const v = validateCustom(sb.jurf, {factcheck: readJSON(path.join(sb.jurf, 'factcheck.json'))});
    assert.ok(v.errors.some((e) => /2014: starts at frame 125, expected 120/.test(e)), v.errors.join('\n'));
    assert.ok(v.errors.some((e) => /category must be one of/.test(e)));
    assert.ok(v.errors.some((e) => /scene 2026: Iraqi dialect .* inside a claim/.test(e)));
    assert.equal(virtualReel(sb.jurf).meta.category, 'gossip');
  } finally { sb.cleanup(); }
});

test('jurf export: draft masters are never exported; --review makes watermarked platform files (lavfi fixture)', {skip: !haveFfmpeg() && 'no ffmpeg'}, () => {
  const sb = jurfSandbox();
  try {
    fs.mkdirSync(path.join(sb.jurf, 'renders'), {recursive: true});
    fixtureClip(path.join(sb.jurf, 'renders', 'reel.draft.mp4'), {d: 4, w: 1080, h: 1920, fps: 30, audio: false});
    assert.match(cli(['export', 'xtq-jurf-reel', '--preset', 'all'], sb.env).all, /no edit\/final\/master.mp4/);
    const asm = cli(['assemble', 'xtq-jurf-reel', '--draft'], sb.env);
    assert.equal(asm.code, 0, asm.all);
    assert.equal(readJSON(path.join(sb.jurf, 'edit', 'final', 'master.json')).fromDraft, true);
    const ex = cli(['export', 'xtq-jurf-reel', '--preset', 'instagram-reels'], sb.env);
    assert.equal(ex.code, 1);
    assert.match(ex.all, /assembled from a DRAFT render/);
    assert.ok(!fs.existsSync(path.join(sb.jurf, 'exports', 'manifest.json')), 'no real export written');
    const rv = cli(['export', 'xtq-jurf-reel', '--review', '--preset', 'instagram-reels'], sb.env);
    assert.equal(rv.code, 0, rv.all);
    const out = path.join(sb.jurf, 'exports', 'review', 'xtq-jurf-reel_instagram-reels_REVIEW.mp4');
    const info = FF.probe(out);
    assert.deepEqual([info.width, info.height, info.vcodec, info.acodec], [1080, 1920, 'h264', 'aac']);
    assert.match(info.tags.title, /^DRAFT - NOT FOR PUBLICATION/);
    assert.equal(info.tags.comment, '@xtqreports');
    assert.equal(readJSON(path.join(sb.jurf, 'exports', 'review', 'manifest.json')).history[0].review, true);
  } finally { sb.cleanup(); }
});
