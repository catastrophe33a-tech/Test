// Contract + media helpers for the REAL collage-broll-explainers skill (agent-mediated; see adapters/collage/upstream.lock.json).
// Everything here is derived from that skill's SKILL.md as reviewed at a recorded commit. Read-only on the skill.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {readJSON, sha256File, run, die} from './util.mjs';

export const lockFile = (skillDir) => path.join(skillDir, 'adapters', 'collage', 'upstream.lock.json');
export const loadUpstreamLock = (skillDir) => readJSON(lockFile(skillDir));

/** Compare a skill dir's SKILL.md with the reviewed contract. status: reviewed | drift | incompatible */
export function checkContract(collageDir, lock) {
  const md = fs.readFileSync(path.join(collageDir, 'SKILL.md'), 'utf8');
  const missing = lock.requiredMarkers.filter((m) => !md.includes(m));
  const sha = sha256File(path.join(collageDir, 'SKILL.md'));
  const status = missing.length ? 'incompatible' : sha === lock.reviewed.skillMdSha256 ? 'reviewed' : 'drift';
  return {status, missing, skillMdSha256: sha, reviewedSha256: lock.reviewed.skillMdSha256, reviewedCommit: lock.reviewed.commit,
    hasScripts: fs.existsSync(path.join(collageDir, 'scripts')), checkedMarkers: lock.requiredMarkers.length};
}

// ───────────────────────── clip inspection
export function probeClip(file) {
  const r = run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,pix_fmt:format=duration', '-of', 'json', file]);
  const j = JSON.parse(r.stdout); const v = j.streams.find((s) => s.codec_type === 'video'); const a = j.streams.filter((s) => s.codec_type === 'audio');
  if (!v) die(`${file}: no video stream`);
  const [n, d] = v.r_frame_rate.split('/').map(Number);
  return {codec: v.codec_name, width: v.width, height: v.height, fps: d ? n / d : n, seconds: parseFloat(j.format.duration), audioStreams: a.length, audio: a.map((s) => `${s.codec_name}@${s.sample_rate}`), pixFmt: v.pix_fmt};
}
/** errors = clip is not what the skill promises; warnings = usable but worth reporting */
export function checkDelivery(info, spec) {
  const errors = []; const warnings = [];
  if (info.codec !== spec.videoCodec) errors.push(`video codec ${info.codec}, expected ${spec.videoCodec}`);
  if (info.width !== spec.width || info.height !== spec.height) errors.push(`size ${info.width}x${info.height}, expected ${spec.width}x${spec.height} (9:16 720p)`);
  if (Math.abs(info.seconds - spec.seconds) > 0.25) errors.push(`duration ${info.seconds.toFixed(2)}s, expected ~${spec.seconds}s`);
  if (info.audioStreams) warnings.push(`has ${info.audioStreams} audio stream(s) (${info.audio.join(', ')}); the skill's default delivery is silent, so the audio is stripped with its own step`);
  return {errors, warnings};
}

// ───────────────────────── the skill's own local ffmpeg steps (copied from its SKILL.md)
export function stripAudio(src, out) { run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-map', '0:v:0', '-c:v', 'copy', '-an', out]); }
export function contactSheet(clip, out) { run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', clip, '-vf', 'fps=1,scale=270:480,tile=5x1', '-frames:v', '1', out]); }
/** SKILL.md "Prepare first and last frames" */
export function prepareFrames(stillPng, hex, outDir) {
  fs.mkdirSync(outDir, {recursive: true});
  const last = path.join(outDir, 'last-frame.png'); const first = path.join(outDir, 'first-frame.png');
  run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', stillPng, '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920', last]);
  run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `color=c=0x${hex.replace('#', '')}:s=1080x1920`, '-frames:v', '1', first]);
  return {first, last};
}

// ───────────────────────── conforming a 9:16 collage clip into the documentary timeline
/** Paper field colour: mean of the left and right edge strips of the first frame (the skill opens on an empty colour field). */
export function fieldColor(clip) {
  const info = probeClip(clip);
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', clip, '-frames:v', '1', '-vf', `crop=6:${info.height}:0:0,scale=1:1:flags=area,format=rgb24`, '-f', 'rawvideo', '-'], {});
  const r2 = spawnSync('ffmpeg', ['-v', 'error', '-i', clip, '-frames:v', '1', '-vf', `crop=6:${info.height}:${info.width - 6}:0,scale=1:1:flags=area,format=rgb24`, '-f', 'rawvideo', '-'], {});
  if (r.status !== 0 || r.stdout.length < 3 || r2.stdout.length < 3) return '0xffffff';
  return `0x${[0, 1, 2].map((k) => Math.round((r.stdout[k] + r2.stdout[k]) / 2).toString(16).padStart(2, '0')).join('')}`;
}
/**
 * mg assemble scales B-roll with "increase + crop", which would slice a 9:16 clip into a thin 16:9 band and destroy
 * the composition. So the director contains the clip (scale to fit, never crop), fills the rest with the clip's own flat
 * paper colour with feathered inner edges (no visible seam), matches fps, adds a silent track, and holds the final
 * (completed) frame if the scene is longer than the clip. align: center | right | left (use right for "both" scenes so the
 * motion overlay's text sits in the free field).
 */
export function conform({clip, out, W, H, fps, dur, align = 'center', feather = 28}) {
  const info = probeClip(clip); const have = info.seconds; const hold = Math.max(0, dur - have);
  const col = fieldColor(clip); const k = Math.min(W / info.width, H / info.height);
  const sw = Math.min(W, 2 * Math.round((info.width * k) / 2)); const sh = Math.min(H, 2 * Math.round((info.height * k) / 2));
  const x = align === 'right' ? W - sw : align === 'left' ? 0 : Math.round((W - sw) / 2 / 2) * 2; const y = Math.round((H - sh) / 2 / 2) * 2;
  const tp = hold > 0.02 ? `,tpad=stop_mode=clone:stop_duration=${(hold + 0.2).toFixed(3)}` : '';
  const lt = x > 0; const rt = x + sw < W;
  fs.mkdirSync(path.dirname(out), {recursive: true});
  const enc = ['-t', dur.toFixed(4), '-c:v', 'libx264', '-preset', 'fast', '-crf', '16', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ar', '48000', '-shortest', out];
  const sil = ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo'];
  if (sw === W && sh === H) {
    run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', clip, ...sil, '-map', '0:v:0', '-map', '1:a:0', '-vf', `scale=${W}:${H}:flags=lanczos,fps=${fps},setsar=1,format=yuv420p${tp}`, ...enc]);
  } else {
    const ramp = `255*min(1,min(${lt ? `X/${feather}` : '1'},${rt ? `(W-1-X)/${feather}` : '1'}))`;
    const fc = `[0:v]scale=${sw}:${sh}:flags=lanczos,fps=${fps},setsar=1,format=yuva420p${tp}[c];[2:v]format=gray[m];[c][m]alphamerge[ca];[3:v][ca]overlay=x=${x}:y=${y}:shortest=1:format=auto,setsar=1,format=yuv420p[v]`;
    run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', clip, ...sil, '-f', 'lavfi', '-i', `nullsrc=s=${sw}x${sh}:r=${fps},geq=lum='${ramp}'`, '-f', 'lavfi', '-i', `color=c=${col}:s=${W}x${H}:r=${fps}`, '-filter_complex', fc, '-map', '[v]', '-map', '1:a:0', ...enc]);
  }
  return {out, fieldColor: col, align: sw === W ? 'full' : align, placedAt: [x, y, sw, sh], clipSeconds: have, heldSeconds: Math.round(hold * 1000) / 1000, truncatedSeconds: Math.max(0, Math.round((have - dur) * 1000) / 1000)};
}
