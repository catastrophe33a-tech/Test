import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {sandbox, cli, STUDIO} from './helpers.mjs';
import {readJSON} from '../pipeline/lib/util.mjs';

const templates = fs.readdirSync(path.join(STUDIO, 'templates', 'reels')).map((f) => f.replace('.json', ''));

test('every reel template creates a project that validates as a draft and is blocked as final', () => {
  const sb = sandbox();
  try {
    for (const t of templates) {
      const slug = `t-${t}`;
      const r = cli(['new', slug, '--template', t, '--title', 'عنوان تجريبي'], sb.env);
      assert.equal(r.code, 0, r.all);
      for (const f of ['reel.json', 'script.md', 'factcheck.json', 'project.json', 'broll/.gitkeep']) assert.ok(fs.existsSync(path.join(sb.projects, slug, f)), `${t}: ${f}`);
      assert.equal(cli(['validate', slug], sb.env).code, 0, `${t} draft`);
      const fin = cli(['validate', slug, '--final'], sb.env);
      assert.equal(fin.code, 1, `${t} must fail final while TODO`);
      assert.match(fin.all, /TODO/);
    }
    assert.equal(cli(['new', 'Bad Slug', '--template', 'breaking-20s'], sb.env).code, 1);
  } finally { sb.cleanup(); }
});

test('calendar: plan, assign, add, balance and new-project link the entry', () => {
  const sb = sandbox();
  try {
    const add = cli(['calendar', 'add', '--date', '2027-02-01', '--category', 'news', '--desk', 'elections', '--title', 'مثال'], sb.env);
    assert.equal(add.code, 0, add.all);
    assert.equal(JSON.parse(add.out).template, 'data-story-40s');
    assert.equal(JSON.parse(add.out).desk, 'elections');
    assert.equal(cli(['calendar', 'add', '--date', '2027-02-02', '--category', 'nope', '--title', 'x'], sb.env).code, 1);
    assert.equal(cli(['calendar', 'add', '--date', '2027-02-02', '--category', 'opinion', '--format', 'breaking', '--title', 'x'], sb.env).code, 1, 'breaking is news-only');
    const inv = JSON.parse(cli(['calendar', 'add', '--date', '2027-02-03', '--category', 'investigation', '--title', 'تحقيق'], sb.env).out);
    assert.equal(inv.template, 'investigation-90s');
    const plan = cli(['calendar', 'plan', '--from', '2027-03-01', '--weeks', '4'], sb.env);
    assert.equal(plan.code, 0, plan.all);
    assert.match(plan.all, /20 open slot/);
    const mar = readJSON(sb.calendar).entries.filter((e) => e.date >= '2027-03-01');
    const count = (c) => mar.filter((e) => e.category === c).length;
    assert.deepEqual([count('news'), count('analysis'), count('opinion'), count('investigation')], [8, 6, 3, 3]);
    assert.ok(mar.every((e) => new Date(`${e.date}T12:00:00Z`).getUTCDay() !== 5), 'no Friday slots');
    assert.match(cli(['calendar', 'plan', '--from', '2027-03-01', '--weeks', '4'], sb.env).all, /\b0 open slot/, 'plan is idempotent');
    const slot = mar[0].id;
    assert.equal(cli(['calendar', 'new-project', slot], sb.env).code, 1, 'open slot without a title');
    assert.equal(cli(['calendar', 'assign', slot, '--title', 'ماذا يعني النصاب؟', '--desk', 'parliament'], sb.env).code, 0);
    const np = cli(['calendar', 'new-project', slot], sb.env);
    assert.equal(np.code, 0, np.all);
    const e = readJSON(sb.calendar).entries.find((x) => x.id === slot);
    assert.equal(e.project, slot);
    assert.equal(e.status, 'research');
    assert.equal(readJSON(path.join(sb.projects, slot, 'reel.json')).meta.category, e.category);
    assert.match(cli(['calendar', 'balance', '--rotation'], sb.env).out, /investigation.*15%/);
  } finally { sb.cleanup(); }
});

test('library: licence rules, dedupe by sha256, use records credits', () => {
  const sb = sandbox();
  try {
    const f = path.join(sb.root, 'photo.svg');
    fs.writeFileSync(f, '<svg xmlns="http://www.w3.org/2000/svg"/>');
    assert.equal(cli(['library', 'add', f, '--kind', 'photos', '--licence', 'unknown'], sb.env).code, 1);
    assert.match(cli(['library', 'add', f, '--kind', 'photos', '--licence', 'licensed'], sb.env).all, /requires --credit/);
    assert.equal(cli(['library', 'add', f, '--kind', 'photos', '--licence', 'licensed', '--credit', 'Agency', '--tags', 'baghdad'], sb.env).code, 0);
    assert.match(cli(['library', 'add', f, '--kind', 'photos', '--licence', 'own'], sb.env).all, /already catalogued/);
    const id = readJSON(path.join(sb.library, 'catalog.json')).assets[0].id;
    assert.match(cli(['library', 'search', 'baghdad'], sb.env).out, new RegExp(id));
    assert.equal(cli(['library', 'use', id, 'example-budget-explainer'], sb.env).code, 0);
    const credits = readJSON(path.join(sb.example, 'credits.json'));
    assert.equal(credits.assets[0].credit, 'Agency');
    assert.deepEqual(readJSON(path.join(sb.library, 'catalog.json')).assets[0].usedIn, ['example-budget-explainer']);
  } finally { sb.cleanup(); }
});

test('gates: approve refuses while gates fail; final render refuses without approvals', () => {
  const sb = sandbox();
  try {
    assert.match(cli(['approve', 'example-budget-explainer', '--stage', 'storyboard', '--by', 'Ed'], sb.env).all, /final validation fails/);
    assert.equal(cli(['approve', 'example-budget-explainer', '--stage', 'factcheck', '--by', 'Checker'], sb.env).code, 0);
    const fc = readJSON(path.join(sb.example, 'factcheck.json'));
    fc.claims.c2.status = 'unverified';
    fs.writeFileSync(path.join(sb.example, 'factcheck.json'), JSON.stringify(fc));
    assert.match(cli(['approve', 'example-budget-explainer', '--stage', 'factcheck', '--by', 'Checker'], sb.env).all, /cannot approve factcheck/);
    assert.match(cli(['status', 'example-budget-explainer'], sb.env).out, /factcheck=stale/);
    const r = cli(['render', 'example-budget-explainer', '--final'], sb.env);
    assert.equal(r.code, 1);
    assert.match(r.all, /validation error|blocked/);
  } finally { sb.cleanup(); }
});

test('export refuses synthetic projects and missing masters', () => {
  const sb = sandbox();
  try {
    assert.match(cli(['export', 'example-budget-explainer', '--preset', 'all'], sb.env).all, /SYNTHETIC project: export refused/);
    assert.match(cli(['export', 'example-budget-explainer', '--preset', 'all', '--allow-synthetic'], sb.env).all, /no edit\/final\/master.mp4/);
  } finally { sb.cleanup(); }
});

test('list / status / templates / help run', () => {
  const sb = sandbox();
  try {
    assert.match(cli(['list'], sb.env).out, /example-budget-explainer .*SYNTHETIC/);
    assert.match(cli(['status', 'example-budget-explainer'], sb.env).out, /s04-broll +broll ← PENDING/);
    assert.match(cli(['templates'], sb.env).out, /fact-check-45s/);
    assert.match(cli(['help'], sb.env).out, /ipms: Iraq Political Media Studio/);
    assert.equal(cli(['frobnicate'], sb.env).code, 1);
  } finally { sb.cleanup(); }
});
