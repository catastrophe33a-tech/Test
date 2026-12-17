import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {STUDIO, exists, log} from './util.mjs';

const ENTRY = path.join(STUDIO, 'engine', 'src', 'index.ts');

export function browserExecutable() {
  for (const c of [process.env.IPMS_BROWSER, '/opt/pw-browsers/chromium_headless_shell']) if (c && exists(c)) return c;
  return null; // Remotion downloads its own headless shell when allowed
}

const bundles = new Map();
/** Bundle the engine with the project folder as Remotion's public dir (staticFile() = project-relative paths). */
export async function bundleFor(projectDir) {
  if (bundles.has(projectDir)) return bundles.get(projectDir);
  const {bundle} = await import('@remotion/bundler');
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ipms-bundle-'));
  log('bundling engine…');
  const url = await bundle({entryPoint: ENTRY, publicDir: projectDir, outDir, onProgress: () => {}});
  bundles.set(projectDir, url);
  return url;
}

async function composition(serveUrl, id, inputProps) {
  const R = await import('@remotion/renderer');
  const comp = await R.selectComposition({serveUrl, id, inputProps, browserExecutable: browserExecutable() ?? undefined, chromiumOptions: {gl: 'swangle'}});
  return {R, comp};
}

/** Render still frames (PNG/JPEG) of a composition. frames: [{frame, out}] */
export async function renderStills(projectDir, inputProps, frames, {id = 'Reel', scale = 1, imageFormat = 'jpeg'} = {}) {
  const serveUrl = await bundleFor(projectDir);
  const {R, comp} = await composition(serveUrl, id, inputProps);
  for (const f of frames) {
    fs.mkdirSync(path.dirname(f.out), {recursive: true});
    await R.renderStill({serveUrl, composition: comp, inputProps, frame: Math.min(f.frame, comp.durationInFrames - 1), output: f.out, scale, imageFormat,
      browserExecutable: browserExecutable() ?? undefined, chromiumOptions: {gl: 'swangle'}});
  }
  return comp;
}

/** Render the composition to H.264 MP4 (1080x1920, 30 fps, yuv420p, AAC 48 kHz). */
export async function renderVideo(projectDir, inputProps, out, {id = 'Reel', scale = 1, concurrency, crf = 18, onProgress} = {}) {
  const serveUrl = await bundleFor(projectDir);
  const {R, comp} = await composition(serveUrl, id, inputProps);
  fs.mkdirSync(path.dirname(out), {recursive: true});
  let last = -1;
  await R.renderMedia({serveUrl, composition: comp, inputProps, codec: 'h264', crf, pixelFormat: 'yuv420p', audioCodec: 'aac', audioBitrate: '192k',
    outputLocation: out, scale, concurrency: concurrency ?? Math.max(1, Math.min(os.cpus().length, 8)),
    browserExecutable: browserExecutable() ?? undefined, chromiumOptions: {gl: 'swangle'},
    onProgress: ({progress}) => { const p = Math.floor(progress * 10); if (p !== last) { last = p; (onProgress ?? ((x) => log(`render ${x * 10}%`)))(p); } }});
  return {out, frames: comp.durationInFrames, fps: comp.fps};
}
