import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {sandbox, STUDIO} from './helpers.mjs';
import {readJSON} from '../pipeline/lib/util.mjs';
import {toStoryboard, toMgEdl, mgTheme, bridgeMotionGraphics} from '../pipeline/lib/bridges/motion-graphics.mjs';
import {bridgeDirector, directorStyle, directorScript} from '../pipeline/lib/bridges/director.mjs';
import {resolveReel} from '../pipeline/lib/schema.mjs';
import * as SK from '../pipeline/lib/skills.mjs';

test('motion-graphics mapping: RTL 9:16 storyboard, brand theme, B-roll becomes EDL slot', () => {
  const sb = sandbox();
  try {
    const reel = resolveReel(readJSON(path.join(sb.example, 'reel.json')), sb.example);
    const sb2 = toStoryboard(reel);
    assert.equal(sb2.meta.direction, 'rtl');
    assert.equal(sb2.meta.format, '9:16');
    assert.equal(sb2.theme.bg, readJSON(path.join(STUDIO, 'brand/tokens.json')).color.ink);
    assert.deepEqual(sb2.scenes.map((s) => s.type), ['title', 'stat', 'bar-chart', 'map', 'timeline', 'title']);
    assert.equal(sb2.scenes[1].props.locale, 'ar-EG');
    assert.equal(sb2.scenes[1].props.value, 90);
    const edl = toMgEdl(reel);
    assert.deepEqual(edl.clips[3], {type: 'broll', src: 'broll/TODO-s04-broll.mp4', duration: 4, fadeIn: 0.2, fadeOut: 0.2});
    assert.equal(mgTheme().fontDisplay.includes('Cairo'), true);
  } finally { sb.cleanup(); }
});

test('director mapping: RTL style, collage adapter NONE/BLOCK, one directive per scene, no extra cards', () => {
  const sb = sandbox();
  try {
    const st = directorStyle();
    assert.equal(st.direction, 'rtl');
    assert.ok(st.allowedColors.includes('#C8102E'));
    const reel = resolveReel(readJSON(path.join(sb.example, 'reel.json')), sb.example);
    const md = directorScript(reel);
    assert.equal((md.match(/<!-- scene:/g) ?? []).length, reel.scenes.length);
    assert.doesNotMatch(md, /^#/m);
    assert.doesNotMatch(md, /\[\[c\d\]\]/);
    const out = bridgeDirector(sb.example);
    assert.deepEqual(readJSON(out.config).collage, {adapter: 'none', fallback: 'block'});
    assert.equal(readJSON(path.join(sb.example, 'project.json')).script, 'script.director.md');
  } finally { sb.cleanup(); }
});

// Live integration with the real skills, read from git without touching any branch or working tree.
const root = spawnSync('git', ['rev-parse', '--show-toplevel'], {cwd: STUDIO, encoding: 'utf8'}).stdout.trim();
const skillsAvailable = root && SK.findInGitRefs('motion-graphics', root).length && SK.findInGitRefs('documentary-production-director', root).length;

test('skills: located in git refs and mounted read-only without changing the repository', {skip: !skillsAvailable && 'skill branches not fetched'}, () => {
  const sb = sandbox();
  process.env.IPMS_SKILLS_CACHE = path.join(sb.root, 'skills-cache');
  const before = spawnSync('git', ['status', '--porcelain'], {cwd: root, encoding: 'utf8'}).stdout;
  const head = spawnSync('git', ['rev-parse', 'HEAD', '--abbrev-ref', 'HEAD'], {cwd: root, encoding: 'utf8'}).stdout;
  try {
    for (const name of Object.keys(SK.SKILLS)) {
      const hits = SK.findInGitRefs(name, root);
      if (!hits.length) continue;
      const m = SK.mount(name, hits[0].commit);
      assert.ok(fs.existsSync(path.join(m.path, 'SKILL.md')));
      const mdSha = SK.locate(name).found.find((f) => f.kind === 'mounted').skillMdSha256;
      assert.equal(mdSha, hits[0].skillMdSha256, `${name}: snapshot SKILL.md matches git`);
      assert.equal(fs.statSync(path.join(m.path, 'SKILL.md')).mode & 0o222, 0, 'snapshot is read-only');
      assert.equal(SK.mount(name, hits[0].commit).cached, true);
    }
    assert.equal(spawnSync('git', ['status', '--porcelain'], {cwd: root, encoding: 'utf8'}).stdout, before, 'working tree unchanged');
    assert.equal(spawnSync('git', ['rev-parse', 'HEAD', '--abbrev-ref', 'HEAD'], {cwd: root, encoding: 'utf8'}).stdout, head, 'HEAD/branch unchanged');
  } finally { sb.cleanup(); delete process.env.IPMS_SKILLS_CACHE; }
});

test('skills: bridged project passes motion-graphics validate and director analyze/validate', {skip: !skillsAvailable && 'skill branches not fetched'}, () => {
  const sb = sandbox();
  process.env.IPMS_SKILLS_CACHE = path.join(sb.root, 'skills-cache');
  try {
    const mg = SK.mount('motion-graphics', SK.findInGitRefs('motion-graphics', root)[0].commit).path;
    const dir = SK.mount('documentary-production-director', SK.findInGitRefs('documentary-production-director', root)[0].commit).path;
    bridgeMotionGraphics(sb.example);
    bridgeDirector(sb.example);
    const env = {...process.env, MG_PROJECTS_DIR: sb.projects, MG_SKILL_DIR: mg, DIRECTOR_SKILL_DIR: dir};
    const run = (cli, args) => spawnSync(process.execPath, [cli, ...args], {encoding: 'utf8', env, cwd: sb.root});
    let r = run(path.join(mg, 'scripts/mg.mjs'), ['validate', 'example-budget-explainer']);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /storyboard OK: 6 scenes/);
    r = run(path.join(dir, 'scripts/director.mjs'), ['analyze', 'example-budget-explainer', '--force']);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /plan: 7 scenes — motion 6, collage 1/);
    r = run(path.join(dir, 'scripts/director.mjs'), ['validate', 'example-budget-explainer']);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr + r.stdout, /adapter disabled/);
  } finally { sb.cleanup(); delete process.env.IPMS_SKILLS_CACHE; }
});
