import fs from 'node:fs';
import path from 'node:path';
import {readJSON, writeJSON, exists, fileSha, fail, today, run, STUDIO} from '../util.mjs';
import {probe, conformClip, FFMPEG} from '../ffmpeg.mjs';

/**
 * Bridge: studio B-roll slots <-> collage-broll-explainers.
 *
 * That skill is an AGENT workflow on the PAID MaxFusion MCP with three user gates (metaphor -> still -> video).
 * The studio therefore never generates anything. It:
 *   1. `brief`  : writes collage/briefs.json + collage/gate1-packet.md, the inputs for the skill's Gate 1
 *                 (VO line, intent, brand palette, delivery spec). It does NOT invent the metaphor; Gate 1 is
 *                 proposed by the agent and approved by the user inside the skill's own flow.
 *   2. `ingest` : takes a finished clip (from the skill, own footage or licensed footage), records provenance
 *                 + sha256 in collage/ledger.json, conforms it to 1080x1920@30 (contain + paper-colour pad,
 *                 never crops the 720x1280 collage) and wires it into reel.json.
 * Policy (studio.config.json -> credits.paidGeneration = false): the studio refuses to mark any slot as
 * "generate" and documents that paid steps go through documentary-production-director's ledger + preflight.
 */

export const COLLAGE_SPEC = {aspect: '9:16', durationS: 5, resolution: '720x1280', silent: true, upstreamModel: 'gemini-omni-1.2-flash'};

function policy() {
  const cfg = readJSON(path.join(STUDIO, 'studio.config.json'));
  return cfg.credits ?? {paidGeneration: false};
}

export function collageBriefs(dir) {
  const reel = readJSON(path.join(dir, 'reel.json'));
  const t = readJSON(path.join(STUDIO, 'brand', 'tokens.json'));
  const slots = reel.scenes.filter((s) => s.type === 'broll');
  const briefs = slots.map((s, i) => ({
    n: i + 1, scene: s.id, voLine: (s.vo ?? '').replace(/\[\[[^\]]+\]\]/g, '').trim(), intent: s.collage?.intent ?? s.props?.brief ?? '',
    duration: s.duration, status: s.props?.src ? 'filled' : (s.collage?.status ?? 'pending-gate1'),
    palette: {background: [t.color.paper, t.color.tigris, t.color.ink], accents: [t.color.accent, t.color.signal]},
    constraints: ['no real people or likenesses', 'no flags, party symbols or religious symbols', 'no text, logos or UI', 'one metaphor, 3-6 objects', 'serious, non-partisan tone'],
    deliver: {...COLLAGE_SPEC, conformTo: '1080x1920@30 (contain, padded with the clip paper colour)', target: `broll/${s.id}.mp4`},
    paid: 'BLOCKED: requires the user\'s explicit per-step approval of the quoted MaxFusion cost (see README > Collage B-roll)',
  }));
  const out = {generatedAt: new Date().toISOString(), skill: 'collage-broll-explainers', paidGeneration: policy().paidGeneration === true ? 'allowed-by-config' : 'disabled', briefs};
  writeJSON(path.join(dir, 'collage', 'briefs.json'), out);
  const md = [`# Gate 1 packet: ${reel.meta.title}`, '',
    '> Inputs for the collage-broll-explainers Gate 1 (metaphor proposal). The agent proposes metaphors from these lines; the user approves.',
    '> **Nothing here has been generated and no credits are spent by the studio.**', '',
    ...briefs.flatMap((b) => [`## ${b.n}. ${b.scene} (${b.status})`, '', `- VO line: ${b.voLine || '(none)'}`, `- Editorial intent: ${b.intent || '(write one)'}`,
      `- Duration in reel: ${b.duration}s (clip is ${COLLAGE_SPEC.durationS}s; longer scenes hold the last frame)`, `- Palette: ${b.palette.background.join(', ')} + accents ${b.palette.accents.join(', ')}`,
      `- Constraints: ${b.constraints.join('; ')}`, '']),
  ].join('\n');
  fs.writeFileSync(path.join(dir, 'collage', 'gate1-packet.md'), md);
  return out;
}

export const PROVENANCE = ['collage-broll-explainers', 'own-footage', 'licensed', 'library'];

/** Ingest a finished clip into a B-roll slot. */
export function ingestClip(dir, {scene, clip, provenance, note, credit = '', fit = 'contain', pad}) {
  if (!PROVENANCE.includes(provenance)) fail(`--provenance must be one of ${PROVENANCE.join(', ')}`);
  if (!note) fail('--note is required: record where the clip came from (job ids, licence, the user approval quote)');
  if (!exists(clip)) fail(`clip not found: ${clip}`);
  const reelPath = path.join(dir, 'reel.json');
  const reel = readJSON(reelPath);
  const s = reel.scenes.find((x) => x.id === scene) ?? fail(`no scene ${scene}`);
  if (s.type !== 'broll') fail(`scene ${scene} is ${s.type}, not broll`);
  const info = probe(clip);
  const rel = path.join('broll', `${scene}.mp4`);
  const dest = path.join(dir, rel);
  // Collage clips are 5 s: hold the last frame (tpad) when the scene is longer, so the edit never runs short.
  const hold = Math.max(0, s.duration - info.duration);
  let src = clip;
  if (hold > 0.05) {
    const tmp = path.join(dir, 'edit', 'work', `${scene}-hold.mp4`);
    fs.mkdirSync(path.dirname(tmp), {recursive: true});
    src = holdLastFrame(clip, tmp, hold);
  }
  conformClip(src, dest, {fit, pad: pad ?? '0xF3EDE2', duration: s.duration, mute: true});
  s.props = {...(s.props ?? {}), src: rel, fit: 'cover', ...(credit ? {credit} : {}), illustrative: provenance === 'collage-broll-explainers' ? true : s.props?.illustrative};
  s.collage = {...(s.collage ?? {}), status: 'filled'};
  writeJSON(reelPath, reel);
  const ledgerPath = path.join(dir, 'collage', 'ledger.json');
  const ledger = exists(ledgerPath) ? readJSON(ledgerPath) : {entries: []};
  ledger.entries.push({scene, provenance, note, credit, source: path.basename(clip), sourceSha256: fileSha(clip), sourceSpec: {w: info.width, h: info.height, fps: +info.fps.toFixed(3), duration: +info.duration.toFixed(3)},
    conformed: rel, conformedSha256: fileSha(dest), heldLastFrameS: +hold.toFixed(2), at: today()});
  writeJSON(ledgerPath, ledger);
  return {scene, file: rel, held: hold};
}

function holdLastFrame(src, out, seconds) {
  run(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-i', src, '-vf', `tpad=stop_mode=clone:stop_duration=${seconds.toFixed(3)}`, '-an', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', out]);
  return out;
}
