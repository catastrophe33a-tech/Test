import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {STUDIO, gitRoot, run, exists, sha256, fail, readJSON, writeJSON} from './util.mjs';

/**
 * Read-only access to the existing skills. The studio NEVER edits, moves, checks out or commits to a skill.
 * Resolution order per skill:
 *   1. env var (MG_SKILL_DIR / DIRECTOR_SKILL_DIR / COLLAGE_SKILL_DIR)
 *   2. <repo>/.claude/skills/<name>        (current checkout)
 *   3. ~/.claude/skills/<name>             (user-level install)
 *   4. a git ref in this repository that contains .claude/skills/<name> -> `mount` extracts a READ-ONLY snapshot
 *      with `git archive` into .cache/skills/<name>@<commit>/ (gitignored). No checkout, no branch switch.
 */
export const SKILLS = {
  'motion-graphics': {env: 'MG_SKILL_DIR', cli: 'scripts/mg.mjs', role: 'Renders storyboard.json scenes (Remotion) and assembles EDLs with FFmpeg.'},
  'documentary-production-director': {env: 'DIRECTOR_SKILL_DIR', cli: 'scripts/director.mjs', role: 'Plans/routes scenes, approval gates, cost ledger, collage adapter, final assembly.'},
  'collage-broll-explainers': {env: 'COLLAGE_SKILL_DIR', cli: null, role: 'Agent-run MaxFusion collage B-roll (3 user gates, PAID). No CLI.'},
};
const CACHE = () => process.env.IPMS_SKILLS_CACHE || path.join(STUDIO, '.cache', 'skills');
const skillPath = (name) => `.claude/skills/${name}`;

function skillMdSha(dir) { const p = path.join(dir, 'SKILL.md'); return exists(p) ? sha256(fs.readFileSync(p)) : null; }

function git(root, args, allowFail = true) { const r = run('git', args, {cwd: root, allowFail}); return r.status === 0 ? r.stdout.trim() : null; }

/** All branches (local + remote-tracking) and tags that contain the skill, with the commit and SKILL.md hash. */
export function findInGitRefs(name, root = gitRoot()) {
  if (!root) return [];
  const refs = (git(root, ['for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/remotes', 'refs/tags']) ?? '').split('\n').filter((r) => r && !r.endsWith('/HEAD'));
  const seen = new Map();
  for (const ref of refs) {
    if (!git(root, ['rev-parse', '--verify', '--quiet', `${ref}:${skillPath(name)}/SKILL.md`])) continue;
    const commit = git(root, ['rev-parse', `${ref}^{commit}`]);
    if (!seen.has(commit)) {
      const raw = run('git', ['show', `${commit}:${skillPath(name)}/SKILL.md`], {cwd: root, allowFail: true}); // untrimmed bytes
      seen.set(commit, {kind: 'git-ref', refs: [], commit, skillMdSha256: raw.status === 0 ? sha256(Buffer.from(raw.stdout)) : null});
    }
    seen.get(commit).refs.push(ref.replace(/^refs\/(heads|remotes|tags)\//, ''));
  }
  return [...seen.values()];
}

export function locate(name) {
  const spec = SKILLS[name] ?? fail(`unknown skill ${name} (${Object.keys(SKILLS).join(', ')})`);
  const root = gitRoot();
  const found = [];
  const cand = [[process.env[spec.env], `env ${spec.env}`], [root && path.join(root, skillPath(name)), 'repo checkout'], [path.join(os.homedir(), skillPath(name)), 'user ~/.claude/skills']];
  for (const [p, how] of cand) if (p && exists(path.join(p, 'SKILL.md'))) found.push({kind: 'path', how, path: path.resolve(p), skillMdSha256: skillMdSha(p)});
  for (const m of listMounts(name)) found.push({kind: 'mounted', how: `snapshot of ${m.commit.slice(0, 7)}`, path: m.path, commit: m.commit, skillMdSha256: skillMdSha(m.path)});
  found.push(...findInGitRefs(name, root));
  return {name, role: spec.role, env: spec.env, found};
}

export function listMounts(name) {
  const dir = CACHE();
  if (!exists(dir)) return [];
  return fs.readdirSync(dir).filter((d) => d.startsWith(`${name}@`)).map((d) => {
    const meta = path.join(dir, d, '.ipms-mount.json');
    return {path: path.join(dir, d, skillPath(name)), commit: exists(meta) ? readJSON(meta).commit : d.split('@')[1]};
  }).filter((m) => exists(path.join(m.path, 'SKILL.md')));
}

function chmodReadOnly(p) {
  const st = fs.statSync(p);
  if (st.isDirectory()) { for (const f of fs.readdirSync(p)) chmodReadOnly(path.join(p, f)); fs.chmodSync(p, 0o555); }
  else fs.chmodSync(p, st.mode & 0o555);
}

/**
 * Extract a read-only snapshot of a skill from a git ref (branch, tag or commit) into the studio cache.
 * Uses `git archive`, so the working tree, index, HEAD and all refs are untouched.
 */
export function mount(name, ref) {
  const root = gitRoot() ?? fail('not inside a git repository');
  let commit;
  if (ref) commit = git(root, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]) ?? fail(`unknown git ref ${ref}`);
  else {
    const hits = findInGitRefs(name, root);
    if (!hits.length) fail(`${name} is not in any branch or tag of this repository; attach the repository that has it, or set ${SKILLS[name].env}`);
    if (hits.length > 1) fail(`${name} exists in several commits (${hits.map((h) => `${h.refs.join(',')}@${h.commit.slice(0, 7)}`).join('; ')}): pass --ref`);
    commit = hits[0].commit;
  }
  if (!git(root, ['rev-parse', '--verify', '--quiet', `${commit}:${skillPath(name)}/SKILL.md`])) fail(`${ref ?? commit} does not contain ${skillPath(name)}`);
  const dest = path.join(CACHE(), `${name}@${commit.slice(0, 12)}`);
  const skillDir = path.join(dest, skillPath(name));
  if (exists(path.join(skillDir, 'SKILL.md'))) return {path: skillDir, commit, cached: true};
  fs.mkdirSync(dest, {recursive: true});
  const tar = path.join(dest, '.archive.tar');
  run('git', ['archive', '--format=tar', '-o', tar, commit, skillPath(name)], {cwd: root});
  run('tar', ['-xf', tar, '-C', dest]);
  fs.rmSync(tar);
  writeJSON(path.join(dest, '.ipms-mount.json'), {skill: name, commit, ref: ref ?? null, mountedAt: new Date().toISOString(), skillMdSha256: skillMdSha(skillDir), readOnly: true});
  chmodReadOnly(skillDir);
  return {path: skillDir, commit, cached: false};
}

/** Best usable directory for a skill: live path first, then an existing snapshot. */
export function resolveSkill(name) {
  const r = locate(name);
  const hit = r.found.find((f) => f.kind === 'path') ?? r.found.find((f) => f.kind === 'mounted');
  return hit?.path ?? null;
}

/** Env vars that point the skills' own CLIs at the studio's projects and at each other. */
export function skillEnv(projectsDir) {
  const env = {MG_PROJECTS_DIR: projectsDir};
  for (const [name, spec] of Object.entries(SKILLS)) { const p = resolveSkill(name); if (p) env[spec.env] = p; }
  return env;
}
