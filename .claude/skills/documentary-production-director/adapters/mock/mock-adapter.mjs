// MOCK collage adapter — exercises the adapter interface with locally synthesised, clearly watermarked
// placeholder clips. It is NOT the collage-broll-explainers skill, claims nothing about it, and is free.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

export default function create(cfg, ctx) {
  const clipPath = (brief) => path.join(ctx.projectDir, 'broll', `${brief.sceneId}.mock.mp4`);
  return {
    id: 'mock',
    meta: {verified: false, mock: true},
    async probe() { return {available: spawnSync('ffmpeg', ['-version']).status === 0, reasons: ['mock adapter: interface test only']}; },
    async estimateCost() { return {paid: false, estimate: 0, unit: 'credits', details: 'local synthetic placeholder'}; },
    async generate(brief) {
      const out = clipPath(brief); fs.mkdirSync(path.dirname(out), {recursive: true});
      const [w, h] = brief.size ?? [1920, 1080];
      const pal = ctx.style?.palette ?? {};
      const col = (pal.paper ?? '#e8e0cf').replace('#', '0x');
      const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `color=c=${col}:s=${w}x${h}:r=${brief.fps ?? 30}:d=${brief.duration}`,
        '-f', 'lavfi', '-i', `anullsrc=r=48000:cl=stereo`, '-t', String(brief.duration), '-shortest',
        '-vf', `drawtext=text='MOCK COLLAGE - INTERFACE TEST ONLY':x=(w-text_w)/2:y=h*0.42:fontsize=h/14:fontcolor=black,drawtext=text='scene ${brief.sceneId}':x=(w-text_w)/2:y=h*0.55:fontsize=h/20:fontcolor=black,drawbox=x=0:y=0:w=iw:h=ih:color=red@0.9:t=h/60`,
        '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', out], {encoding: 'utf8'});
      if (r.status !== 0) throw new Error(`mock clip failed: ${r.stderr.slice(-400)}`);
      return {clip: out, duration: brief.duration, mock: true};
    },
    async collect(brief) { const p = clipPath(brief); return fs.existsSync(p) ? {clip: p, duration: brief.duration, mock: true} : null; },
  };
}
