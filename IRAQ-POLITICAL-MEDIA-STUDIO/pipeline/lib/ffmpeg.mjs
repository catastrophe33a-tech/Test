import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {run, fail, exists, readJSON, STUDIO, fileSha} from './util.mjs';

export const FFMPEG = process.env.IPMS_FFMPEG || 'ffmpeg';
export const FFPROBE = process.env.IPMS_FFPROBE || 'ffprobe';

export function haveFfmpeg() {
  try { return run(FFMPEG, ['-hide_banner', '-version'], {allowFail: true}).status === 0; } catch { return false; }
}

export function probe(file) {
  const r = run(FFPROBE, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]);
  const j = JSON.parse(r.stdout);
  const v = j.streams.find((s) => s.codec_type === 'video');
  const a = j.streams.find((s) => s.codec_type === 'audio');
  const [n, d] = (v?.r_frame_rate ?? '0/1').split('/').map(Number);
  return {
    duration: Number(j.format.duration), width: v?.width, height: v?.height, fps: d ? n / d : 0,
    vcodec: v?.codec_name, pixFmt: v?.pix_fmt, acodec: a?.codec_name, sampleRate: a ? Number(a.sample_rate) : null, tags: j.format.tags ?? {},
    channels: a?.channels ?? 0, hasAudio: !!a, bitRate: Number(j.format.bit_rate),
  };
}

export const loadPresets = () => readJSON(path.join(STUDIO, 'export-presets', 'presets.json')).presets;

/** Picture filter that fits any input into WxH. contain = letter/pillar-box with `pad` colour (never crops). */
export function fitFilter({width, height, fps, fit = 'cover', pad = '0x0E1A24'}) {
  const base = fit === 'contain'
    ? `scale=${width}:${height}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=${pad}`
    : `scale=${width}:${height}:force_original_aspect_ratio=increase:flags=lanczos,crop=${width}:${height}`;
  return `${base},setsar=1,fps=${fps},format=yuv420p`;
}

/**
 * Conform one clip to the studio master spec (1080x1920, 30 fps, yuv420p, AAC 48 kHz stereo).
 * Adds a silent track when the source has none; trims with in/out; optional fades.
 */
export function conformClip(src, out, {width = 1080, height = 1920, fps = 30, fit = 'cover', pad, inPoint = 0, duration, fadeIn = 0, fadeOut = 0, gain = 1, mute = false} = {}) {
  const info = probe(src);
  const dur = duration ?? Math.max(0.04, info.duration - inPoint);
  let vf = fitFilter({width, height, fps, fit, pad});
  if (fadeIn) vf += `,fade=t=in:st=0:d=${fadeIn}`;
  if (fadeOut) vf += `,fade=t=out:st=${Math.max(0, dur - fadeOut)}:d=${fadeOut}`;
  const args = ['-y', '-hide_banner', '-loglevel', 'error', '-ss', String(inPoint), '-t', String(dur), '-i', src];
  const useAudio = info.hasAudio && !mute;
  if (!useAudio) args.push('-f', 'lavfi', '-t', String(dur), '-i', 'anullsrc=r=48000:cl=stereo');
  let af = `aresample=48000,aformat=channel_layouts=stereo,volume=${gain}`;
  if (fadeIn) af += `,afade=t=in:st=0:d=${fadeIn}`;
  if (fadeOut) af += `,afade=t=out:st=${Math.max(0, dur - fadeOut)}:d=${fadeOut}`;
  args.push('-filter_complex', `[0:v]${vf}[v];[${useAudio ? '0:a' : '1:a'}]${af},apad[a]`, '-map', '[v]', '-map', '[a]', '-t', String(dur),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(fps),
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-movflags', '+faststart', out);
  fs.mkdirSync(path.dirname(out), {recursive: true});
  run(FFMPEG, args);
  return out;
}

/**
 * Assemble an EDL into one master.
 * EDL: {width, height, fps, clips:[{src, in?, out?|duration?, fit?, fadeIn?, fadeOut?, gain?, mute?}],
 *       audio?: {voiceover?, voGain?, music?, musicGain?, duck?: true, sfx?: [{src, at, gain}]}, loudness?: {I, TP, LRA}}
 * Paths are relative to `baseDir`.
 */
export function assembleEdl(edl, baseDir, out, {workDir} = {}) {
  const W = edl.width ?? 1080, H = edl.height ?? 1920, fps = edl.fps ?? 30;
  if (!edl.clips?.length) fail('EDL has no clips');
  const work = workDir ?? fs.mkdtempSync(path.join(os.tmpdir(), 'ipms-edl-'));
  fs.mkdirSync(work, {recursive: true});
  const parts = edl.clips.map((c, i) => {
    const src = path.resolve(baseDir, c.src);
    if (!exists(src)) fail(`EDL clip ${i + 1}: not found: ${c.src}`);
    const dur = c.duration ?? (c.out !== undefined ? c.out - (c.in ?? 0) : undefined);
    return conformClip(src, path.join(work, `part-${String(i).padStart(3, '0')}.mp4`),
      {width: W, height: H, fps, fit: c.fit, pad: c.pad, inPoint: c.in ?? 0, duration: dur, fadeIn: c.fadeIn, fadeOut: c.fadeOut, gain: c.gain ?? 1, mute: c.mute});
  });
  const list = path.join(work, 'concat.txt');
  fs.writeFileSync(list, parts.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n') + '\n');
  const picture = path.join(work, 'picture.mp4');
  run(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', picture]);
  mixAudio(picture, out, edl.audio ?? {}, baseDir, edl.loudness ?? {I: -14, TP: -1.5, LRA: 11});
  return {out, parts, duration: probe(out).duration};
}

/**
 * Final audio mix over a picture: picture audio (SFX/clip sound) + optional VO + optional music ducked under VO
 * (sidechain compression) + optional SFX hits, then EBU R128 loudness normalisation.
 */
export function mixAudio(picture, out, audio, baseDir, loud = {I: -14, TP: -1.5, LRA: 11}) {
  const dur = probe(picture).duration;
  const inputs = ['-i', picture];
  const chains = [];
  const mixIn = ['[pic]'];
  let idx = 1;
  let voLabel = null;
  // duck: true -> music ducks under the separate VO input; 'picture' -> under the picture's own audio (VO rendered in).
  if (audio.music && audio.duck === 'picture') { chains.push('[0:a]asplit=2[pic][pickey]'); voLabel = '[pickey]'; }
  else chains.push('[0:a]anull[pic]');
  if (audio.voiceover) {
    inputs.push('-i', path.resolve(baseDir, audio.voiceover));
    if (voLabel) { chains.push(`${voLabel}anullsink`); voLabel = null; }
    chains.push(`[${idx}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${audio.voGain ?? 1},asplit=2[vo][vokey]`);
    voLabel = '[vokey]'; mixIn.push('[vo]'); idx++;
  }
  if (audio.music) {
    inputs.push('-stream_loop', '-1', '-i', path.resolve(baseDir, audio.music));
    chains.push(`[${idx}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${audio.musicGain ?? 0.25},atrim=0:${dur}[mus0]`);
    if (voLabel && audio.duck !== false) { chains.push(`[mus0]${voLabel}sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400[mus]`); voLabel = null; }
    else chains.push('[mus0]anull[mus]');
    mixIn.push('[mus]'); idx++;
  }
  if (voLabel) chains.push(`${voLabel}anullsink`);
  for (const s of audio.sfx ?? []) {
    inputs.push('-i', path.resolve(baseDir, s.src));
    const ms = Math.round((s.at ?? 0) * 1000);
    chains.push(`[${idx}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${s.gain ?? 0.8},adelay=${ms}|${ms}[sfx${idx}]`);
    mixIn.push(`[sfx${idx}]`); idx++;
  }
  const mix = mixIn.length > 1 ? `${mixIn.join('')}amix=inputs=${mixIn.length}:duration=first:normalize=0[mix]` : '[pic]anull[mix]';
  const fc = [...chains, mix, `[mix]loudnorm=I=${loud.I}:TP=${loud.TP}:LRA=${loud.LRA},aresample=48000[aout]`].join(';');
  fs.mkdirSync(path.dirname(out), {recursive: true});
  run(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', ...inputs, '-filter_complex', fc, '-map', '0:v', '-map', '[aout]', '-t', String(dur),
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-movflags', '+faststart', out]);
  return out;
}

/** FFmpeg argv for a platform preset (exported for tests / dry runs). */
export function presetArgs(preset, input, output, {burnText, metadata} = {}) {
  const v = preset.video, a = preset.audio, L = preset.loudness;
  let vf = fitFilter({width: preset.width, height: preset.height, fps: preset.fps, fit: 'contain'});
  if (burnText) vf += `,drawtext=text='${burnText.replace(/[':\\]/g, '')}':fontcolor=white@0.6:fontsize=${Math.round(preset.height / 30)}:x=(w-tw)/2:y=h*0.06:font='DejaVu Sans'`;
  const args = ['-y', '-hide_banner', '-loglevel', 'error', '-i', input, '-vf', vf,
    '-c:v', v.codec, '-profile:v', v.profile, '-level:v', v.level, '-crf', String(v.crf), '-maxrate', v.maxrate, '-bufsize', v.bufsize,
    '-pix_fmt', v.pixFmt, '-g', String(v.gop), '-r', String(preset.fps),
    '-af', `loudnorm=I=${L.I}:TP=${L.TP}:LRA=${L.LRA},aresample=${a.sampleRate}`,
    '-c:a', a.codec, '-b:a', a.bitrate, '-ar', String(a.sampleRate), '-ac', String(a.channels)];
  for (const [k, v] of Object.entries(metadata ?? {})) if (v) args.push('-metadata', `${k}=${v}`);
  if (preset.faststart) args.push('-movflags', '+faststart');
  args.push(output);
  return args;
}

export function exportPreset(preset, input, output, opts = {}) {
  const info = probe(input);
  if (preset.maxDuration && info.duration > preset.maxDuration + 0.05) fail(`${preset.label}: ${info.duration.toFixed(1)}s exceeds the ${preset.maxDuration}s limit`);
  fs.mkdirSync(path.dirname(output), {recursive: true});
  run(FFMPEG, presetArgs(preset, input, output, {burnText: preset.watermark ? 'DRAFT' : opts.burnText, metadata: opts.metadata}));
  return {output, sha256: fileSha(output), ...probe(output)};
}

/** Cover/thumbnail JPEG at `at` seconds. */
export function coverFrame(input, at, output) {
  fs.mkdirSync(path.dirname(output), {recursive: true});
  run(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-ss', String(at), '-i', input, '-frames:v', '1', '-q:v', '2', output]);
  return output;
}

/** Measure integrated loudness (LUFS) for QA. */
export function measureLoudness(file) {
  const r = run(FFMPEG, ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], {allowFail: true});
  const m = /I:\s+(-?[\d.]+) LUFS/.exec(r.stderr.split('Summary:').pop() ?? '');
  return m ? Number(m[1]) : null;
}
