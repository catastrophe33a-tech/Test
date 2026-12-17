// Shared helpers for the documentary-production-director CLI. No network access anywhere in this skill.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {execFileSync, spawnSync} from 'node:child_process';

export const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
export const sha256File = (p) => sha256(fs.readFileSync(p));
export const readJSON = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
export const writeJSON = (p, o) => { fs.mkdirSync(path.dirname(p), {recursive: true}); fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n'); };
export const exists = (p) => fs.existsSync(p);
export const log = (...m) => console.error('\x1b[1;35m[director]\x1b[0m', ...m);
export class DirectorError extends Error {}
export const die = (m) => { throw new DirectorError(m); };
export const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

export function git(cwd, ...args) {
  try { return execFileSync('git', ['-C', cwd, ...args], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}).trim(); } catch { return null; }
}
export const gitRoot = (cwd = process.cwd()) => git(cwd, 'rev-parse', '--show-toplevel') ?? cwd;
export const PROJECTS_DIR = () => process.env.MG_PROJECTS_DIR || path.join(gitRoot(), 'video-projects');

export function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, {encoding: 'utf8', stdio: opts.inherit ? 'inherit' : 'pipe', env: {...process.env, ...(opts.env ?? {})}, cwd: opts.cwd});
  if (r.status !== 0 && !opts.allowFail) die(`${cmd} ${args.slice(0, 3).join(' ')} failed (exit ${r.status})\n${(r.stderr ?? '').slice(-1500)}`);
  return r;
}

/** Stable JSON: sorted keys, so hashes do not depend on key order. */
export function canonical(o) {
  if (Array.isArray(o)) return `[${o.map(canonical).join(',')}]`;
  if (o && typeof o === 'object') return `{${Object.keys(o).sort().map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`).join(',')}}`;
  return JSON.stringify(o);
}
export const hashObj = (o) => sha256(canonical(o)).slice(0, 16);
export const hashFile = (p) => (fs.existsSync(p) ? sha256File(p).slice(0, 16) : null);
export const now = () => new Date().toISOString();
export const homedir = os.homedir();
