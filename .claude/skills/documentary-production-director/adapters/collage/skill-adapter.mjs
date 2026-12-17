// Generic bridge to the real collage-broll-explainers skill via USER-SUPPLIED bindings (argv templates).
// This file contains no knowledge of that skill's commands. It refuses to run unless config says it is usable.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const fill = (argv, vars) => argv.map((a) => a.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`)));

export default function create(cfg, ctx) {
  const call = (op, brief, extra = {}) => {
    const b = cfg.bindings[op];
    if (!b) throw new Error(`collage binding "${op}" is not configured`);
    const briefFile = path.join(ctx.projectDir, 'production', 'collage', 'briefs', `${brief.sceneId}.json`);
    const vars = {briefFile, project: ctx.projectDir, sceneId: brief.sceneId, duration: String(brief.duration), format: brief.format, styleFile: ctx.styleFile, ...extra};
    const [cmd, ...args] = fill(b.argv, vars);
    const r = spawnSync(cmd, args, {encoding: 'utf8', cwd: b.cwd ? fill([b.cwd], vars)[0] : ctx.projectDir});
    if (r.status !== 0) throw new Error(`collage ${op} failed (exit ${r.status}): ${(r.stderr || r.stdout || '').slice(-600)}`);
    return r.stdout;
  };
  return {
    id: 'collage-broll-explainers(bindings)',
    meta: {verified: cfg.location?.verified === true, mock: false},
    async probe() { try { call('probe', {sceneId: 'probe', duration: 0, format: ''}); return {available: true}; } catch (e) { return {available: false, reasons: [e.message]}; } },
    async estimateCost(brief) {
      const out = JSON.parse(call('estimateCost', brief));
      return {paid: out.paid ?? 'unknown', estimate: out.estimate ?? null, unit: out.unit ?? 'credits', details: out.details ?? ''};
    },
    async generate(brief) {
      const b = cfg.bindings.generate;
      if (b.paid !== false) { const g = ctx.costGate(`collage-${brief.sceneId}`); if (!g.ok) throw new Error(`blocked by cost gate: ${g.reason}`); }
      const out = path.join(ctx.projectDir, 'broll', `${brief.sceneId}.collage.mp4`);
      fs.mkdirSync(path.dirname(out), {recursive: true});
      call('generate', brief, {out});
      if (!fs.existsSync(out)) throw new Error('generate finished but did not write {out}');
      return {clip: out, duration: brief.duration};
    },
    async collect(brief) { const j = JSON.parse(call('collect', brief)); return {clip: path.resolve(ctx.projectDir, j.clip), duration: j.duration ?? brief.duration}; },
  };
}
