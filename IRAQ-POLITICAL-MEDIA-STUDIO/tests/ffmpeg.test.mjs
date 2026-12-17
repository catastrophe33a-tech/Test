import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {sandbox, haveFfmpeg, fixtureClip, cli} from './helpers.mjs';
import * as FF from '../pipeline/lib/ffmpeg.mjs';
import {ingestClip, collageBriefs} from '../pipeline/lib/bridges/collage.mjs';
import {readJSON} from '../pipeline/lib/util.mjs';
import {spawnSync} from 'node:child_process';

const skip = !haveFfmpeg() && 'ffmpeg not installed';

test('conform: any clip -> 1080x1920 @30, yuv420p, AAC 48k stereo, silent track added', {skip}, () => {
  const sb = sandbox();
  try {
    const src = fixtureClip(path.join(sb.root, 'land.mp4'), {w: 1280, h: 720, d: 1.5, fps: 25, audio: false});
    const out = FF.conformClip(src, path.join(sb.root, 'c.mp4'), {fit: 'contain'});
    const p = FF.probe(out);
    assert.equal(p.width, 1080); assert.equal(p.height, 1920); assert.equal(Math.round(p.fps), 30);
    assert.equal(p.pixFmt, 'yuv420p'); assert.equal(p.sampleRate, 48000); assert.equal(p.channels, 2);
    assert.ok(Math.abs(p.duration - 1.5) < 0.1);
  } finally { sb.cleanup(); }
});

test('assemble EDL: concat with trims + music ducked under VO + loudness normalised', {skip}, () => {
  const sb = sandbox();
  try {
    const a = fixtureClip(path.join(sb.root, 'a.mp4'), {d: 2});
    const b = fixtureClip(path.join(sb.root, 'b.mp4'), {d: 3, w: 1080, h: 1920, fps: 30});
    const vo = path.join(sb.root, 'vo.wav');
    const music = path.join(sb.root, 'music.wav');
    for (const [f, freq] of [[vo, 220], [music, 660]]) {
      require_ffmpeg(['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `sine=f=${freq}:d=4`, f]);
    }
    const edl = {width: 1080, height: 1920, fps: 30, clips: [{src: 'a.mp4', fadeIn: 0.2}, {src: 'b.mp4', in: 0.5, out: 2.5, fit: 'contain'}],
      audio: {voiceover: 'vo.wav', music: 'music.wav', musicGain: 0.3, duck: true}, loudness: {I: -14, TP: -1.5, LRA: 11}};
    const res = FF.assembleEdl(edl, sb.root, path.join(sb.root, 'master.mp4'));
    assert.ok(Math.abs(res.duration - 4) < 0.15, `duration ${res.duration}`);
    const lufs = FF.measureLoudness(res.out);
    assert.ok(lufs > -17 && lufs < -11, `LUFS ${lufs}`);
    assert.throws(() => FF.assembleEdl({clips: [{src: 'missing.mp4'}]}, sb.root, path.join(sb.root, 'x.mp4')), /not found/);
  } finally { sb.cleanup(); }
});

function require_ffmpeg(args) { const r = spawnSync('ffmpeg', args, {encoding: 'utf8'}); if (r.status) throw new Error(r.stderr); }

test('platform presets: argv, duration limit, H.264 High + AAC 48k, faststart', {skip}, () => {
  const sb = sandbox();
  try {
    const presets = FF.loadPresets();
    for (const id of ['instagram-reels', 'tiktok', 'youtube-shorts']) {
      const p = presets[id];
      assert.equal(p.width, 1080); assert.equal(p.height, 1920); assert.equal(p.fps, 30);
      const args = FF.presetArgs(p, 'in.mp4', 'out.mp4');
      assert.ok(args.includes('+faststart') && args.includes('libx264') && args.includes('yuv420p'));
    }
    const src = fixtureClip(path.join(sb.root, 'm.mp4'), {d: 1.2, w: 1080, h: 1920, fps: 30});
    const r = FF.exportPreset(presets['youtube-shorts'], src, path.join(sb.root, 'yt.mp4'));
    assert.equal(r.width, 1080); assert.equal(r.vcodec, 'h264'); assert.equal(r.acodec, 'aac'); assert.equal(r.sampleRate, 48000);
    assert.throws(() => FF.exportPreset({...presets.tiktok, maxDuration: 1}, src, path.join(sb.root, 't.mp4')), /exceeds/);
    const cover = FF.coverFrame(r.output, 0.5, path.join(sb.root, 'cover.jpg'));
    assert.ok(fs.statSync(cover).size > 1000);
  } finally { sb.cleanup(); }
});

test('collage bridge: Gate-1 packet without generation; ingest conforms, holds last frame, records provenance', {skip}, () => {
  const sb = sandbox();
  try {
    const b = collageBriefs(sb.example);
    assert.equal(b.paidGeneration, 'disabled');
    assert.equal(b.briefs.length, 1);
    assert.equal(b.briefs[0].scene, 's04-broll');
    assert.match(b.briefs[0].paid, /BLOCKED/);
    assert.ok(fs.readFileSync(path.join(sb.example, 'collage', 'gate1-packet.md'), 'utf8').includes('no credits are spent'));
    const clip = fixtureClip(path.join(sb.root, 'collage.mp4'), {w: 720, h: 1280, d: 2.5, fps: 24, color: '0xF3EDE2'});
    assert.throws(() => ingestClip(sb.example, {scene: 's04-broll', clip, provenance: 'collage-broll-explainers'}), /--note/);
    assert.throws(() => ingestClip(sb.example, {scene: 's02-stat', clip, provenance: 'own-footage', note: 'x'}), /not broll/);
    const r = ingestClip(sb.example, {scene: 's04-broll', clip, provenance: 'own-footage', note: 'test fixture'});
    assert.ok(r.held > 1.4);
    const p = FF.probe(path.join(sb.example, r.file));
    assert.equal(p.width, 1080); assert.equal(p.height, 1920);
    assert.ok(Math.abs(p.duration - 4) < 0.1, `duration ${p.duration}`);
    const reel = readJSON(path.join(sb.example, 'reel.json'));
    assert.equal(reel.scenes.find((s) => s.id === 's04-broll').props.src, 'broll/s04-broll.mp4');
    assert.equal(readJSON(path.join(sb.example, 'collage', 'ledger.json')).entries[0].provenance, 'own-footage');
    assert.doesNotMatch(cli(['status', 'example-budget-explainer'], sb.env).out, /PENDING/);
  } finally { sb.cleanup(); }
});
