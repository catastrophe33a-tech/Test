// Collage B-roll adapter loading, discovery and verification. The real collage-broll-explainers skill is
// NEVER assumed: it is used only after its location is verified AND the user has supplied command bindings.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {git, gitRoot, readJSON, writeJSON, now, die, homedir, exists} from './util.mjs';
import {snapshotSkill} from './protect.mjs';
import {checkContract, loadUpstreamLock} from './collage-contract.mjs';

export const COLLAGE_NAME = 'collage-broll-explainers';
export const OPS = ['probe', 'estimateCost', 'generate', 'collect'];

export function skillConfigPath(skillDir) { return path.join(skillDir, 'adapters', 'collage', 'adapter.config.json'); }

/** Skill default config overlaid by the project's production/director.config.json → collage. */
export function loadCollageConfig(skillDir, projectConfig = {}) {
  const base = readJSON(skillConfigPath(skillDir));
  const over = projectConfig.collage ?? {};
  return {...base, ...over, location: {...base.location, ...(over.location ?? {})}, bindings: {...base.bindings, ...(over.bindings ?? {})}};
}

export function bindingsComplete(cfg) { return OPS.every((o) => cfg.bindings?.[o] && Array.isArray(cfg.bindings[o].argv) && cfg.bindings[o].argv.length); }

/** State machine the CLI reports: none → mock | disabled → configured → enabled. */
export function adapterState(cfg) {
  if (cfg.adapter === 'mock') return {state: 'mock', usable: true, why: 'MOCK adapter: tests the interface only; produces labelled placeholder clips, not real collage'};
  if (cfg.adapter === 'skill-agent') {
    const why = []; const c = cfg.location?.contract?.status;
    if (!cfg.location?.verified) why.push('skill location not verified (collage verify --path …)');
    else if (c !== 'reviewed') why.push(`upstream contract is "${c ?? 'unchecked'}" (needs a person to re-review SKILL.md and update adapters/collage/upstream.lock.json)`);
    if (!cfg.enabled) why.push('not enabled (collage enable --confirm)');
    return why.length ? {state: 'disabled', usable: false, why: why.join('; ')} : {state: 'enabled', usable: true, why: 'verified location + reviewed upstream contract (agent-mediated via MaxFusion MCP) + enabled'};
  }
  if (cfg.adapter !== 'skill') return {state: 'disabled', usable: false, why: 'no collage adapter configured (default). Collage scenes are reported as pending.'};
  const why = [];
  if (!cfg.location?.verified) why.push('skill location not verified (collage verify --path …)');
  if (!bindingsComplete(cfg)) why.push(`bindings missing for: ${OPS.filter((o) => !cfg.bindings?.[o]).join(', ')}`);
  if (!cfg.enabled) why.push('not enabled (collage enable)');
  return why.length ? {state: 'disabled', usable: false, why: why.join('; ')} : {state: 'enabled', usable: true, why: 'verified location + bindings + enabled'};
}

export async function loadAdapter(skillDir, cfg, ctx) {
  const st = adapterState(cfg);
  if (!st.usable) return {state: st, adapter: null};
  const file = cfg.adapter === 'mock' ? path.join(skillDir, 'adapters/mock/mock-adapter.mjs') : cfg.adapter === 'skill-agent' ? path.join(skillDir, 'adapters/collage/agent-adapter.mjs') : path.join(skillDir, 'adapters/collage/skill-adapter.mjs');
  const mod = await import(pathToFileURL(file).href);
  return {state: st, adapter: mod.default(cfg, ctx)};
}

// ───────────────────────── discovery (read-only)
export function discoverCollage(extra = []) {
  const root = gitRoot();
  const cands = [
    [process.env.COLLAGE_SKILL_DIR, 'env COLLAGE_SKILL_DIR'],
    [path.join(root, '.claude/skills', COLLAGE_NAME), 'repo .claude/skills (working tree)'],
    [path.join(homedir, '.claude/skills', COLLAGE_NAME), 'user ~/.claude/skills'],
    ...extra.map((e) => [path.join(e, '.claude/skills', COLLAGE_NAME), `--repo ${e}`]),
    ...extra.map((e) => [e, `--repo ${e} (as skill dir)`]),
  ];
  try { for (const d of fs.readdirSync(path.join(homedir, '.claude/skills/synced'))) cands.push([path.join(homedir, '.claude/skills/synced', d, COLLAGE_NAME), `synced skills/${d}`]); } catch {}
  for (const wt of (git(root, 'worktree', 'list', '--porcelain') ?? '').split('\n').filter((l) => l.startsWith('worktree ')).map((l) => l.slice(9))) cands.push([path.join(wt, '.claude/skills', COLLAGE_NAME), `git worktree ${wt}`]);
  const found = []; const searched = [];
  for (const [p, via] of cands) { if (!p) continue; searched.push(`${via}: ${p}`); if (exists(path.join(p, 'SKILL.md'))) found.push({path: path.resolve(p), via}); }
  // every branch/tag of THIS repository, without checking anything out
  const refs = []; 
  for (const l of (git(root, 'for-each-ref', '--format=%(refname:short)', 'refs/heads', 'refs/remotes', 'refs/tags') ?? '').split('\n').filter(Boolean)) {
    const hit = (git(root, 'ls-tree', '-r', '--name-only', l) ?? '').split('\n').filter((f) => f.includes(`${COLLAGE_NAME}/SKILL.md`));
    searched.push(`git ref ${l}`); for (const f of hit) refs.push({ref: l, path: f});
  }
  return {found: dedupe(found), gitRefs: refs, searched, remoteRepos: 'Only repositories attached to this session can be searched. Other repositories must be attached (or cloned) and passed with --repo <path>.'};
}
const dedupe = (a) => [...new Map(a.map((x) => [x.path, x])).values()];

export function verifyLocation(dir, skillDir = null) {
  const md = path.join(dir, 'SKILL.md');
  if (!exists(md)) die(`${dir}/SKILL.md not found`);
  const fm = fs.readFileSync(md, 'utf8').match(/^---\n([\s\S]*?)\n---/);
  const name = fm?.[1].match(/^name:\s*(.+)$/m)?.[1].trim();
  if (name !== COLLAGE_NAME) die(`${md} declares name "${name}", expected "${COLLAGE_NAME}"`);
  const snap = snapshotSkill(COLLAGE_NAME, dir);
  const contract = skillDir ? checkContract(dir, loadUpstreamLock(skillDir)) : null;
  return {path: dir, verified: true, contract, verifiedAt: now(), skillMdSha256: snap.skillMdSha256, treeSha256: snap.treeSha256, repo: snap.git?.remote ?? null, branch: snap.git?.branch ?? null, commit: snap.git?.lastCommitTouchingSkill ?? null, dirty: snap.git?.modifiedFiles?.length ? snap.git.modifiedFiles : [], backups: snap.backups};
}
