// Adapter for the REAL collage-broll-explainers skill. That skill has no CLI: its operations are MaxFusion MCP tool
// calls made by the agent behind three user-approval gates. Node cannot call MCP tools, so this adapter never
// "generates" anything itself. It (a) reports what is needed, (b) hands back clips the agent produced and the director
// ingested after gate + ledger checks (`director.mjs collage ingest`), and (c) says exactly what action is required.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

export default function create(cfg, ctx) {
  const results = () => { const f = path.join(ctx.projectDir, 'production', 'collage', 'results.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}; };
  const quote = (id) => { const f = path.join(ctx.projectDir, 'production', 'collage', 'quotes', `${id}.json`); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };
  return {
    id: 'collage-broll-explainers(agent+MaxFusion)',
    meta: {verified: cfg.location?.verified === true, mock: false, agentMediated: true},
    async probe() {
      const ok = ['ffmpeg', 'ffprobe'].every((c) => spawnSync(c, ['-version']).status === 0);
      return {available: ok, reasons: ['agent-mediated: MaxFusion MCP connectivity is checked by the agent (maxfusion_get_me), not by node']};
    },
    async estimateCost(brief) {
      const q = quote(brief.sceneId);
      return q ? {paid: true, estimate: q.total, unit: 'credits', details: `agent-reported maxfusion_quote_operations: ${JSON.stringify(q.rows)}`}
        : {paid: true, estimate: null, unit: 'credits', details: 'no quote recorded: run maxfusion_quote_operations, then `collage quote`'};
    },
    async generate(brief) {
      const r = results()[brief.sceneId];
      if (r) return {clip: path.resolve(ctx.projectDir, r.clip), duration: r.duration, mock: false, fixture: !!r.fixture};
      throw new Error(`AGENT ACTION REQUIRED for ${brief.sceneId}: run the collage-broll-explainers gates with the MaxFusion MCP tools (Gate 1 metaphor → Gate 2 still → Gate 3 video), each paid call after \`director.mjs collage preflight\`, then \`collage ingest\`. Node cannot call MCP tools.`);
    },
    async collect(brief) { const r = results()[brief.sceneId]; return r ? {clip: path.resolve(ctx.projectDir, r.clip), duration: r.duration, mock: false, fixture: !!r.fixture} : null; },
  };
}
