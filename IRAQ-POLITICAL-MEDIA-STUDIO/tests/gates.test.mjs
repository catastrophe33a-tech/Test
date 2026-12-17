import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {sandbox} from './helpers.mjs';
import {validateReel, resolveReel, SCENE_TYPES} from '../pipeline/lib/schema.mjs';
import {factcheckReport, claimsInScript, setClaim} from '../pipeline/lib/factcheck.mjs';
import {approve, approvalStatus} from '../pipeline/lib/approvals.mjs';
import {buildCaptions, toSrt} from '../pipeline/lib/captions.mjs';
import {readJSON, writeJSON, STUDIO} from '../pipeline/lib/util.mjs';

test('engine registry and pipeline schema list the same scene types', () => {
  const src = fs.readFileSync(path.join(STUDIO, 'engine/src/scenes/registry.tsx'), 'utf8');
  const engine = [...src.slice(src.indexOf('SCENES')).matchAll(/^\s*'?([a-z-]+)'?:\s*[A-Z]\w*,/gm)].map((m) => m[1]).sort();
  assert.deepEqual(engine, Object.keys(SCENE_TYPES).sort());
});

test('example project validates (draft) and resolves dataRefs from data/', () => {
  const sb = sandbox();
  try {
    const reel = readJSON(path.join(sb.example, 'reel.json'));
    const v = validateReel(reel, sb.example, {factcheck: readJSON(path.join(sb.example, 'factcheck.json'))});
    assert.deepEqual(v.errors, []);
    const r = resolveReel(reel, sb.example);
    assert.equal(r.scenes.find((s) => s.type === 'stat').props.value, 90);
    assert.equal(r.scenes.find((s) => s.type === 'bars').props.data.length, 2);
  } finally { sb.cleanup(); }
});

test('final mode: pending B-roll, TODOs, missing claim and unverified claim are errors', () => {
  const sb = sandbox();
  try {
    const reel = readJSON(path.join(sb.example, 'reel.json'));
    const fc = readJSON(path.join(sb.example, 'factcheck.json'));
    let v = validateReel(reel, sb.example, {mode: 'final', factcheck: fc});
    assert.ok(v.errors.some((e) => e.includes('PENDING')));
    reel.scenes[1].claim = undefined;
    reel.scenes[2].props.title = 'TODO';
    fc.claims.c3.status = 'unverified';
    v = validateReel(reel, sb.example, {mode: 'final', factcheck: fc});
    assert.ok(v.errors.some((e) => e.includes('reference a claim')));
    assert.ok(v.errors.some((e) => e.includes('TODO')));
    assert.ok(v.errors.some((e) => e.includes('claim c3 is "unverified"')));
  } finally { sb.cleanup(); }
});

test('schema rejects unknown types, bad ids, bad verdicts, long transitions', () => {
  const reel = {meta: {title: 'x', label: 'news'}, scenes: [
    {id: 'A b', type: 'hook', duration: 2, props: {text: 'س'}},
    {id: 'v', type: 'verdict', duration: 2, props: {claim: 'س', verdict: 'maybe', source: 'س'}, claim: 'c1', transition: {type: 'fade', duration: 3}},
    {id: 'z', type: 'nope', duration: 1, props: {}}]};
  const v = validateReel(reel, '/nonexistent');
  assert.ok(v.errors.some((e) => e.includes('lowercase')));
  assert.ok(v.errors.some((e) => e.includes('verdict must be')));
  assert.ok(v.errors.some((e) => e.includes('transition longer')));
  assert.ok(v.errors.some((e) => e.includes('unknown type')));
});

test('fact-check gate: claims in script must be logged, sourced and verified', () => {
  const script = 'نص [[c1]] ثم [[c2]]';
  assert.deepEqual(claimsInScript(script), ['c1', 'c2']);
  const reel = {meta: {label: 'explainer'}, scenes: [{id: 's', type: 'stat', claim: 'c1'}]};
  let r = factcheckReport({script, reel, log: {claims: {c1: {status: 'verified', sources: ['s1'], checkedBy: 'A'}}, sources: {s1: {publisher: 'P', title: 'T'}}}});
  assert.ok(!r.ok);
  assert.ok(r.errors.some((e) => e.startsWith('c2')));
  r = factcheckReport({script, reel, log: {claims: {c1: {status: 'verified', sources: ['s1'], checkedBy: 'A'}, c2: {status: 'disputed', sources: ['s1']}}, sources: {s1: {publisher: 'P', title: 'T'}}}});
  assert.ok(r.errors.some((e) => e.includes('c2: status "disputed"')));
  r = factcheckReport({script, reel: {...reel, meta: {label: 'factcheck'}}, log: {claims: {c1: {status: 'verified', sources: ['s1'], checkedBy: 'A'}, c2: {status: 'disputed', sources: ['s1']}}, sources: {s1: {publisher: 'P', title: 'T'}}}});
  assert.ok(r.ok, r.errors.join('\n'));
});

test('approvals are hash-locked and go stale on edit', () => {
  const sb = sandbox();
  try {
    assert.throws(() => approve(sb.example, 'script', {}), /--by/);
    approve(sb.example, 'script', {by: 'Editor'});
    approve(sb.example, 'factcheck', {by: 'Checker'});
    assert.deepEqual(approvalStatus(sb.example), {script: 'current', factcheck: 'current', storyboard: 'missing', legal: 'missing'});
    fs.appendFileSync(path.join(sb.example, 'script.md'), '\nتعديل');
    assert.deepEqual(approvalStatus(sb.example), {script: 'stale', factcheck: 'stale', storyboard: 'missing', legal: 'missing'});
    setClaim(path.join(sb.example, 'factcheck.json'), 'c9', {status: 'verified', by: 'X', text: 'y'});
    assert.equal(readJSON(path.join(sb.example, 'factcheck.json')).claims.c9.checkedBy, 'X');
  } finally { sb.cleanup(); }
});

test('captions: estimated per scene, or from a VO timing file; SRT is RTL-embedded', () => {
  const sb = sandbox();
  try {
    const reel = resolveReel(readJSON(path.join(sb.example, 'reel.json')), sb.example);
    const caps = buildCaptions(reel);
    assert.ok(caps.length >= reel.scenes.length);
    assert.ok(caps.every((c) => c.end > c.start));
    const timed = buildCaptions(reel, {timing: {words: [{word: 'عام', start: 0.5, end: 0.8}, {word: '2025', start: 0.8, end: 1.2}]}});
    assert.deepEqual(timed, [{text: 'عام ٢٠٢٥', start: 0.5, end: 1.2}]);
    assert.match(toSrt(timed), /00:00:00,500 --> 00:00:01,200\n\u202Bعام ٢٠٢٥\u202C/);
  } finally { sb.cleanup(); }
});
