import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync, execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

export const STUDIO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const PROJECTS_DIR = () => process.env.IPMS_PROJECTS_DIR || path.join(STUDIO, 'projects');
export const LIBRARY_DIR = () => process.env.IPMS_LIBRARY_DIR || path.join(STUDIO, 'library');

export const exists = (p) => fs.existsSync(p);
export const readJSON = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
export const writeJSON = (p, o) => { fs.mkdirSync(path.dirname(p), {recursive: true}); fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n'); };
export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
export const fileSha = (p) => sha256(fs.readFileSync(p));

export class StudioError extends Error {}
export const fail = (msg) => { throw new StudioError(msg); };
export const log = (...m) => console.error('\x1b[1;35m[ipms]\x1b[0m', ...m);
export const warn = (...m) => console.error('\x1b[1;33m[ipms] warning:\x1b[0m', ...m);

export function gitRoot(cwd = STUDIO) {
  try { return execFileSync('git', ['rev-parse', '--show-toplevel'], {cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}).trim(); } catch { return null; }
}

/** Run a command without a shell. Throws with stderr on failure unless allowFail. */
export function run(cmd, args, {cwd, env, allowFail = false, inherit = false} = {}) {
  const r = spawnSync(cmd, args, {cwd, env: {...process.env, ...(env ?? {})}, encoding: 'utf8', stdio: inherit ? 'inherit' : 'pipe', maxBuffer: 64 * 1024 * 1024});
  if (r.status !== 0 && !allowFail) fail(`${cmd} ${args.slice(0, 6).join(' ')}… failed (${r.status}): ${(r.stderr ?? '').slice(-1500)}`);
  return r;
}

/** Resolve a project by slug (under the projects dir) or by path. */
export function projectDir(ref) {
  if (!ref) fail('missing <project> (slug under projects/ or a path)');
  if (exists(path.join(ref, 'reel.json')) || exists(path.join(ref, 'project.json'))) return path.resolve(ref);
  const d = path.join(PROJECTS_DIR(), ref);
  if (!exists(d)) fail(`project not found: ${ref} (looked in ${PROJECTS_DIR()})`);
  return d;
}

export function projectFiles(dir) {
  return {
    dir,
    project: path.join(dir, 'project.json'),
    reel: path.join(dir, 'reel.json'),
    script: path.join(dir, 'script.md'),
    factcheck: path.join(dir, 'factcheck.json'),
    approvals: path.join(dir, 'approvals.json'),
    voTiming: path.join(dir, 'audio', 'vo', 'timing.json'),
    renders: path.join(dir, 'renders'),
    previews: path.join(dir, 'previews'),
    edl: path.join(dir, 'edit', 'edl.studio.json'),
    final: path.join(dir, 'edit', 'final'),
    exports: path.join(dir, 'exports'),
    collage: path.join(dir, 'collage'),
  };
}

/** Minimal argv parser: positionals + --flag value / --bool. */
export function parseArgs(argv, bools = []) {
  const B = new Set(bools);
  const pos = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      if (B.has(k)) flags[k] = true;
      else { const v = argv[i + 1]; if (v === undefined || v.startsWith('--')) flags[k] = true; else { flags[k] = v; i++; } }
    } else pos.push(a);
  }
  return {pos, flags};
}

export const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
export const today = () => new Date().toISOString().slice(0, 10);
