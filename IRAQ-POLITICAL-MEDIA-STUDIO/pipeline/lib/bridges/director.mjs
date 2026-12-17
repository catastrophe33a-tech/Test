import path from 'node:path';
import fs from 'node:fs';
import {readJSON, writeJSON, exists, STUDIO} from '../util.mjs';
import {resolveReel} from '../schema.mjs';
import {toMgScene, mgTheme} from './motion-graphics.mjs';

/**
 * Bridge: studio project -> documentary-production-director inputs.
 *   production/style.json            director identity (palette, fonts, texture, pacing) from brand tokens, RTL
 *   production/director.config.json  9:16, 30 fps, collage adapter NONE + fallback BLOCK (no paid generation)
 *   script.director.md               the script with claim markers removed and one `<!-- scene: {...} -->` directive per
 *                                    paragraph, taken from reel.json (so the director routes exactly as the studio planned)
 *   project.json -> "script": "script.director.md"   (the studio itself keeps using script.md)
 * Never touches the director skill. Existing director.config.json collage settings are preserved.
 */
export function directorStyle({synthetic = false} = {}) {
  const t = readJSON(path.join(STUDIO, 'brand', 'tokens.json'));
  const b = readJSON(path.join(STUDIO, 'brand', 'brand.json'));
  const th = mgTheme();
  return {
    name: synthetic ? 'Synthetic demo identity' : `${b.account.displayName} identity`, base: 'editorial-dark', direction: 'rtl', kicker: synthetic ? `${b.synthetic.wordmark.primary} ${b.synthetic.wordmark.secondary}` : b.account.displayName,
    colors: {bg: th.bg, ink: th.ink, muted: th.muted, accent: th.accent, accent2: th.accent2, paper: th.paper, grid: th.grid, positive: th.positive, negative: th.negative},
    allowedColors: [...new Set(Object.values(t.color).filter((v) => v.startsWith('#')))],
    fonts: {display: t.font.display, body: t.font.body, serif: t.font.quote, mono: t.font.mono},
    texture: t.texture,
    pacing: {wpm: Math.round(t.motion.wordsPerSecond * 60), leadIn: 0.2, tail: 0.5, minScene: 2.0, maxScene: 8, bothMinWords: 28},
    collage: {paper: t.color.paper, tornEdges: true, mood: 'editorial halftone paper collage, calm and serious, non-partisan; no real people, no flags, no party symbols'},
  };
}

/** One paragraph per scene, with the scene's route/type/props as a director directive. */
export function directorScript(reel) {
  // No `# title` either: the studio's own hook scene is the opener (the director would add a second title card).
  const lines = [];
  // No `##` headings: the director turns those into chapter cards. One directive + paragraph per studio scene.
  reel.scenes.forEach((s) => {
    const mg = toMgScene(s, reel.meta);
    const d = s.type === 'broll'
      ? {route: 'collage', collage: {intent: s.collage?.intent ?? s.props?.brief ?? ''}}
      : {route: 'motion', type: mg.type, props: mg.props};
    lines.push(`<!-- scene: ${JSON.stringify(d)} -->`);
    lines.push((s.vo ?? '').replace(/\[\[[^\]]+\]\]/g, '').trim() || '…', '');
  });
  return lines.join('\n');
}

export function bridgeDirector(dir) {
  const reel = resolveReel(readJSON(path.join(dir, 'reel.json')), dir);
  const prod = path.join(dir, 'production');
  const out = {style: path.join(prod, 'style.json'), config: path.join(prod, 'director.config.json'), script: path.join(dir, 'script.director.md')};
  writeJSON(out.style, directorStyle({synthetic: !!reel.meta.synthetic}));
  const cfg = exists(out.config) ? readJSON(out.config) : {};
  writeJSON(out.config, {format: '9:16', fps: reel.meta.fps ?? 30, voiceover: reel.meta.voiceover ?? 'audio/vo/voiceover.wav', timingFile: 'audio/vo/timing.json', music: null, brollGain: 0,
    ...cfg, collage: {adapter: 'none', fallback: 'block', ...(cfg.collage ?? {})}});
  fs.writeFileSync(out.script, directorScript(reel));
  const pjPath = path.join(dir, 'project.json');
  const pj = exists(pjPath) ? readJSON(pjPath) : {name: path.basename(dir)};
  pj.script = 'script.director.md';
  pj.paths = {...(pj.paths ?? {}), production: 'production'};
  writeJSON(pjPath, pj);
  return out;
}
