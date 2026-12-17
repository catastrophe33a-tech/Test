// Imported custom-composition project projects/xtq-jurf-reel: editable scene file, studio identity, Remotion wiring,
// house style, fact-check log. Static checks only: nothing is rendered.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {build} from 'esbuild';
import {STUDIO} from './helpers.mjs';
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
