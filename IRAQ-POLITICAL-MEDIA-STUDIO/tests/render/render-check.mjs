#!/usr/bin/env node
/**
 * Visual render check (local, no network, no paid APIs): renders the Arabic typography specimen and one preview
 * still per scene of the (synthetic) example, plus a 2-second video segment, into a TEMP folder, then checks
 * dimensions and frame counts. These are test frames, not production media: deleted afterwards unless --keep.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {renderStills, renderVideo} from '../../pipeline/lib/render.mjs';
import {resolveReel} from '../../pipeline/lib/schema.mjs';
import {buildCaptions} from '../../pipeline/lib/captions.mjs';
import {probe} from '../../pipeline/lib/ffmpeg.mjs';
import {layout} from '../../shared/timeline.mjs';

const STUDIO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const keep = process.argv.includes('--keep');
const out = fs.mkdtempSync(path.join(process.env.IPMS_RENDER_CHECK_DIR ?? os.tmpdir(), 'ipms-render-check-'));
const project = fs.mkdtempSync(path.join(os.tmpdir(), 'ipms-render-proj-'));
fs.cpSync(path.join(STUDIO, 'projects', 'example-budget-explainer'), project, {recursive: true});

const reel = resolveReel(JSON.parse(fs.readFileSync(path.join(project, 'reel.json'), 'utf8')), project);
const captions = buildCaptions(reel);
const tl = layout(reel.scenes, 30);

await renderStills(project, {}, [{frame: 0, out: path.join(out, 'type-specimen.png')}], {id: 'TypeSpecimen', imageFormat: 'png'});
const frames = tl.scenes.map((s, i) => ({frame: s.from + Math.round(s.frames * 0.7), out: path.join(out, `scene-${String(i + 1).padStart(2, '0')}.jpg`)}));
const comp = await renderStills(project, {reel, captions, guides: true}, frames, {scale: 0.5});
assert.equal(comp.width, 1080); assert.equal(comp.height, 1920); assert.equal(comp.fps, 30);
assert.equal(comp.durationInFrames, tl.total, 'Remotion duration equals pipeline timeline');

const short = {...reel, scenes: reel.scenes.slice(0, 1).map((s) => ({...s, duration: 2}))};
const v = await renderVideo(project, {reel: short, captions: buildCaptions(short)}, path.join(out, 'segment.mp4'), {scale: 0.5});
const p = probe(v.out);
assert.equal(v.frames, 60); assert.equal(p.width, 540); assert.equal(p.height, 960); assert.equal(Math.round(p.fps), 30);

console.log(`render check OK: specimen + ${frames.length} scene stills + 2 s segment (${v.frames} frames) in ${out}`);
fs.rmSync(project, {recursive: true, force: true});
if (!keep) fs.rmSync(out, {recursive: true, force: true});
