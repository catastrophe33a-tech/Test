// Production configuration for XTQ Reports (@xtqreports): brand, categories, legal gate, house style, calendar mix,
// export metadata. No media is rendered here; the one FFmpeg check encodes a 1 s lavfi fixture in a temp dir.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {sandbox, cli, STUDIO, haveFfmpeg, fixtureClip} from './helpers.mjs';
import {readJSON} from '../pipeline/lib/util.mjs';
import {loadBrand, loadCategories, brandIssues, exportMetadata} from '../pipeline/lib/brand.mjs';
import {styleFindings} from '../pipeline/lib/style.mjs';
import {requiredStages, approvalStatus} from '../pipeline/lib/approvals.mjs';
import {factcheckReport} from '../pipeline/lib/factcheck.mjs';
import {validateReel} from '../pipeline/lib/schema.mjs';
import * as FF from '../pipeline/lib/ffmpeg.mjs';

const HANDLE = '@xtqreports';

test('brand: production identity is complete, placeholder-free and uses @xtqreports everywhere', () => {
  const b = loadBrand();
  assert.deepEqual(brandIssues(b), []);
  assert.equal(b.account.displayName, 'XTQ Reports');
  assert.equal(b.account.handle, HANDLE);
  assert.equal(b.handle, HANDLE);
  assert.equal(b.account.arabicName, null);
  for (const p of Object.values(b.account.platforms)) assert.equal(p.handle, HANDLE);
  assert.equal(b.exportMetadata.comment, HANDLE);
  assert.match(b.exportMetadata.copyright, /@xtqreports/);
  assert.equal(b.logo.type, 'programmatic-wordmark');
  assert.equal(b.formats.factcheck.ar, 'تدقيق');
  assert.equal(b.labels.factcheck.ar, 'تدقيق');
  // the check really catches placeholders and mismatches
  const bad = structuredClone(b);
  bad.account.platforms.tiktok.handle = '@your_handle';
  bad.exportMetadata.comment = '@someone_else';
  const issues = brandIssues(bad);
  assert.ok(issues.some((i) => /placeholder/.test(i)));
  assert.ok(issues.some((i) => /exportMetadata.comment/.test(i)));
  // no paid generation, anywhere in the studio config
  assert.equal(readJSON(path.join(STUDIO, 'studio.config.json')).credits.paidGeneration, false);
  // ipms brand reports clean
  const r = cli(['brand']);
  assert.equal(r.code, 0, r.all);
  assert.match(r.all, /@xtqreports/);
});

test('export metadata: real reels carry @xtqreports, synthetic reels never carry the brand', () => {
  const real = exportMetadata({title: 'عنوان'});
  assert.equal(real.comment, HANDLE);
  assert.equal(real.artist, 'XTQ Reports');
  const syn = exportMetadata({synthetic: true, title: 'x'});
  assert.match(syn.title, /^SYNTHETIC TEST/);
  assert.ok(!JSON.stringify(syn).includes('xtq'), 'synthetic metadata must not name the account');
  const args = FF.presetArgs(FF.loadPresets()['instagram-reels'], 'in.mp4', 'out.mp4', {metadata: real});
  assert.ok(args.includes(`comment=${HANDLE}`));
  assert.ok(args.includes('artist=XTQ Reports'));
});

test('export metadata tags are written into the file (1 s lavfi fixture, temp dir)', {skip: !haveFfmpeg() && 'no ffmpeg'}, () => {
  const sb = sandbox();
  try {
    const src = fixtureClip(path.join(sb.root, 'm.mp4'), {d: 1, w: 1080, h: 1920, fps: 30});
    const r = FF.exportPreset(FF.loadPresets()['instagram-reels'], src, path.join(sb.root, 'ig.mp4'), {metadata: exportMetadata({title: 'اختبار'})});
    assert.equal(r.tags.comment, HANDLE);
    assert.equal(r.tags.artist, 'XTQ Reports');
  } finally { sb.cleanup(); }
});

test('categories: four categories, target mix 40/30/15/15, rotation and shipped calendar hit it', () => {
  const C = loadCategories();
  assert.deepEqual(Object.keys(C.categories), ['news', 'analysis', 'opinion', 'investigation']);
  assert.deepEqual(Object.values(C.categories).map((c) => c.share), [0.4, 0.3, 0.15, 0.15]);
  assert.deepEqual(Object.values(C.categories).map((c) => c.ar), ['خبر', 'تحليل', 'رأي', 'تحقيق']);
  assert.equal(C.formats.factcheck.ar, 'تدقيق');
  const rot = cli(['calendar', 'balance', '--rotation']).out;
  for (const [c, pct] of [['news', 40], ['analysis', 30], ['opinion', 15], ['investigation', 15]]) assert.match(rot, new RegExp(`${c}\\s.*\\s${pct}%`));
  const cal = readJSON(path.join(STUDIO, 'editorial', 'calendar.json')).entries;
  const n = (c) => cal.filter((e) => e.category === c).length;
  assert.deepEqual([n('news'), n('analysis'), n('opinion'), n('investigation')].map((x) => x / cal.length), [0.4, 0.3, 0.15, 0.15]);
});

test('legal gate: required for investigations only; refused while the fact-check gate fails', () => {
  assert.deepEqual(requiredStages({meta: {category: 'news'}}), ['script', 'factcheck', 'storyboard']);
  assert.ok(requiredStages({meta: {category: 'investigation'}}).includes('legal'));
  const sb = sandbox();
  try {
    assert.equal(cli(['new', 'inv-test', '--category', 'investigation', '--title', 'تحقيق تجريبي'], sb.env).code, 0);
    const dir = path.join(sb.projects, 'inv-test');
    assert.equal(readJSON(path.join(dir, 'reel.json')).meta.category, 'investigation');
    const legal = cli(['approve', 'inv-test', '--stage', 'legal', '--by', 'Lawyer'], sb.env);
    assert.equal(legal.code, 1);
    assert.match(legal.all, /legal sign-off/);
    assert.equal(approvalStatus(dir).legal, 'missing');
    assert.match(cli(['status', 'inv-test'], sb.env).out, /legal=missing/);
    assert.doesNotMatch(cli(['status', 'example-budget-explainer'], sb.env).out, /legal=/, 'non-investigations do not list legal');
  } finally { sb.cleanup(); }
});

test('investigation fact-check: two sources from different publishers and a logged right of reply', () => {
  const reel = {meta: {category: 'investigation'}, scenes: [{id: 'a', type: 'stat', claim: 'c1'}]};
  const base = {claims: {c1: {status: 'verified', sources: ['s1'], checkedBy: 'X'}}, sources: {s1: {publisher: 'A', title: 't'}, s2: {publisher: 'A', title: 't2'}, s3: {publisher: 'B', title: 't3'}}, replies: []};
  let r = factcheckReport({script: '[[c1]]', reel, log: base});
  assert.ok(r.errors.some((e) => /right of reply/.test(e)));
  assert.ok(r.errors.some((e) => /two independent sources/.test(e)));
  r = factcheckReport({script: '[[c1]]', reel, log: {...base, claims: {c1: {...base.claims.c1, sources: ['s1', 's2']}}}});
  assert.ok(r.errors.some((e) => /different publishers/.test(e)));
  r = factcheckReport({script: '[[c1]]', reel, log: {...base, claims: {c1: {...base.claims.c1, sources: ['s1', 's3']}}, replies: [{party: 'Ministry', requestedAt: '2027-01-01', channel: 'email', response: null}]}});
  assert.deepEqual(r.errors, []);
  // the same single-source claim is fine in a news reel
  assert.ok(factcheckReport({script: '[[c1]]', reel: {...reel, meta: {category: 'news'}}, log: base}).ok);
});

test('categories in validation: opinion needs an author in final, formats only in allowed categories', () => {
  const dir = fs.mkdtempSync(path.join(STUDIO, '.cache-test-'));
  try {
    const scene = {id: 'h', type: 'headline', duration: 3, props: {text: 'عنوان'}};
    const v = (meta, mode) => validateReel({meta: {title: 'عنوان', ...meta}, scenes: [scene]}, dir, {mode});
    assert.ok(v({category: 'opinion'}, 'final').errors.some((e) => /author/.test(e)));
    assert.ok(v({category: 'opinion'}, 'draft').warnings.some((e) => /author/.test(e)));
    assert.ok(!v({category: 'opinion', author: 'كاتب'}, 'final').errors.some((e) => /author/.test(e)));
    assert.ok(v({category: 'opinion', format: 'breaking'}, 'draft').errors.some((e) => /not allowed/.test(e)));
    assert.ok(v({category: 'gossip'}, 'draft').errors.some((e) => /meta.category/.test(e)));
    assert.ok(v({}, 'final').errors.some((e) => /meta.category not set/.test(e)));
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});

test('house style: banned terms, dialect only in interactive lines, Iraqi month names, attribution', () => {
  const lv = (scene, opts) => styleFindings(scene, opts).map((f) => f.level);
  assert.deepEqual(lv({type: 'headline', props: {text: 'خطاب الروافض'}}), ['error']);
  assert.deepEqual(lv({type: 'quote', props: {text: 'وصفهم بالروافض'}}), ['warn'], 'verbatim quote: editor confirms');
  assert.deepEqual(lv({type: 'hook', props: {text: 'شنو صار بالموازنة؟'}}), []);
  assert.deepEqual(lv({type: 'headline', props: {text: 'شلون تشوفها؟', interactive: true}}), []);
  assert.deepEqual(lv({type: 'headline', props: {text: 'شلون تشوفها؟'}}), ['warn']);
  assert.deepEqual(lv({type: 'headline', props: {text: 'شلون تشوفها؟'}}, {mode: 'final'}), ['error']);
  assert.deepEqual(lv({type: 'stat', claim: 'c1', props: {caption: 'هسه الرقم'}}), ['error'], 'dialect inside a claim');
  assert.deepEqual(lv({type: 'timeline', props: {title: 'في يناير'}}), ['warn']);
  assert.deepEqual(lv({type: 'timeline', props: {title: 'في كانون الثاني'}}), []);
  assert.deepEqual(lv({type: 'headline', claim: 'c1', props: {text: 'صفقة مشبوهة'}}, {category: 'investigation', mode: 'final'}), ['error']);
  assert.deepEqual(lv({type: 'headline', claim: 'c1', props: {text: 'صفقة مشبوهة بحسب وثائق'}}, {category: 'investigation', mode: 'final'}), []);
});

test('new reels default to the category template and carry category/format', () => {
  const sb = sandbox();
  try {
    for (const [cat, fmt, tpl] of [['news', null, 'data-story-40s'], ['analysis', null, 'explainer-60s'], ['opinion', null, 'opinion-45s'], ['investigation', null, 'investigation-90s'], ['news', 'factcheck', 'fact-check-45s'], ['news', 'breaking', 'breaking-20s']]) {
      const slug = `n-${cat}-${fmt ?? 'x'}`;
      const r = cli(['new', slug, '--category', cat, ...(fmt ? ['--format', fmt] : []), '--title', 'عنوان'], sb.env);
      assert.equal(r.code, 0, r.all);
      const pj = readJSON(path.join(sb.projects, slug, 'project.json'));
      const m = readJSON(path.join(sb.projects, slug, 'reel.json')).meta;
      assert.equal(m.category, cat);
      assert.equal(m.format ?? null, fmt);
      assert.equal(pj.template, tpl);
    }
    assert.equal(cli(['new', 'bad-fmt', '--category', 'opinion', '--format', 'breaking'], sb.env).code, 1);
  } finally { sb.cleanup(); }
});

test('synthetic example is unchanged, still synthetic and keeps the demo identity', () => {
  const git = spawnSync('git', ['status', '--porcelain', '--', 'projects/example-budget-explainer'], {cwd: STUDIO, encoding: 'utf8'});
  assert.equal(git.status, 0);
  assert.equal(git.stdout.trim(), '', 'example project has uncommitted changes');
  const reel = readJSON(path.join(STUDIO, 'projects', 'example-budget-explainer', 'reel.json'));
  assert.equal(reel.meta.synthetic, true);
  const b = loadBrand();
  assert.notEqual(b.synthetic.handle, HANDLE);
  assert.ok(!JSON.stringify(b.synthetic).includes('xtq'));
});
