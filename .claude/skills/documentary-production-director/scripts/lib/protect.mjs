// Protection of upstream skills: SHA-256 manifests, Git references, backup detection. READ-ONLY on skills.
import fs from 'node:fs';
import path from 'node:path';
import {git, sha256, sha256File, readJSON, writeJSON, now, die, homedir} from './util.mjs';

const SKIP = new Set(['node_modules', '.cache', 'out', '.DS_Store']);

function walk(dir, base = dir, acc = []) {
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, base, acc);
    else if (e.isFile()) acc.push(path.relative(base, p));
  }
  return acc;
}

/** Files that make up a skill: Git-tracked files when in a repo (working-tree contents), else a filtered walk. */
function skillFiles(dir) {
  const tracked = git(dir, 'ls-files', '-z');
  const inRepo = git(dir, 'rev-parse', '--is-inside-work-tree') === 'true';
  if (inRepo && tracked !== null) {
    const list = tracked.split('\0').filter(Boolean).filter((f) => fs.existsSync(path.join(dir, f)));
    if (list.length) return list.sort();
  }
  return walk(dir).sort();
}

export function gitRef(dir) {
  if (git(dir, 'rev-parse', '--is-inside-work-tree') !== 'true') return null;
  const root = git(dir, 'rev-parse', '--show-toplevel');
  const rel = path.relative(root, dir) || '.';
  return {
    repoRoot: root,
    remote: git(dir, 'remote', 'get-url', 'origin'),
    branch: git(dir, 'rev-parse', '--abbrev-ref', 'HEAD'),
    head: git(dir, 'rev-parse', 'HEAD'),
    lastCommitTouchingSkill: git(dir, 'log', '-1', '--format=%H', '--', '.'),
    lastCommitSubject: git(dir, 'log', '-1', '--format=%s', '--', '.'),
    pathInRepo: rel,
    modifiedFiles: (git(dir, 'status', '--porcelain', '--', '.') ?? '').split('\n').filter(Boolean).filter((l) => !l.includes('node_modules')),
  };
}

/** Backups next to the skill, in common backup folders, and as git tags/branches. Recorded, never touched. */
export function findBackups(dir) {
  const name = path.basename(dir);
  const parent = path.dirname(dir);
  const out = [];
  const consider = (p, kind) => { try { const st = fs.statSync(p); out.push({kind, path: p, bytes: st.isFile() ? st.size : null, sha256: st.isFile() ? sha256File(p) : null}); } catch {} };
  try {
    for (const e of fs.readdirSync(parent)) {
      if (e !== name && e.startsWith(name) && /\.(skill|bak|zip|tar|tgz|tar\.gz)$|backup|\.bak/i.test(e)) consider(path.join(parent, e), 'sibling');
    }
  } catch {}
  for (const d of [path.join(parent, 'backups'), path.join(parent, '.backups'), path.join(homedir, '.claude', 'skill-backups'), path.join(homedir, '.claude', 'backups')]) {
    try { for (const e of fs.readdirSync(d)) if (e.includes(name)) consider(path.join(d, e), 'backup-folder'); } catch {}
  }
  const ref = gitRef(dir);
  if (ref) {
    const refs = (git(dir, 'for-each-ref', '--format=%(refname:short) %(objectname)', 'refs/tags', 'refs/heads', 'refs/remotes') ?? '').split('\n').filter(Boolean);
    for (const l of refs) { const [n, sha] = l.split(' '); if (/backup|bak|archive/i.test(n) || n.includes(name)) out.push({kind: 'git-ref', ref: n, commit: sha}); }
  }
  return out;
}

export function snapshotSkill(name, dir) {
  if (!fs.existsSync(path.join(dir, 'SKILL.md'))) die(`${dir} has no SKILL.md`);
  const files = skillFiles(dir).map((f) => ({path: f, sha256: sha256File(path.join(dir, f)), bytes: fs.statSync(path.join(dir, f)).size}));
  const tree = sha256(files.map((f) => `${f.sha256}  ${f.path}`).join('\n'));
  return {name, path: dir, capturedAt: now(), fileCount: files.length, treeSha256: tree, skillMdSha256: files.find((f) => f.path === 'SKILL.md')?.sha256, git: gitRef(dir), backups: findBackups(dir), files};
}

export function diffSnapshot(old, cur) {
  const o = new Map(old.files.map((f) => [f.path, f.sha256])); const c = new Map(cur.files.map((f) => [f.path, f.sha256]));
  return {
    added: [...c.keys()].filter((k) => !o.has(k)),
    removed: [...o.keys()].filter((k) => !c.has(k)),
    changed: [...c.keys()].filter((k) => o.has(k) && o.get(k) !== c.get(k)),
  };
}

export function backupDrift(old, cur) {
  const bad = [];
  for (const b of old.backups ?? []) {
    if (b.sha256) {
      const p = b.path;
      if (!fs.existsSync(p)) bad.push(`backup missing: ${p}`);
      else if (sha256File(p) !== b.sha256) bad.push(`backup modified: ${p}`);
    }
  }
  return bad;
}

export function writeLock(file, snaps) {
  if (fs.existsSync(file)) { // never discard history
    const hist = path.join(path.dirname(file), 'lock.history.jsonl');
    fs.appendFileSync(hist, JSON.stringify(readJSON(file)) + '\n');
  }
  const lock = {version: 1, createdAt: now(), note: 'SHA-256 + Git references of upstream skills. The director only reads these skills.', skills: Object.fromEntries(snaps.map((s) => [s.name, s]))};
  writeJSON(file, lock);
  return lock;
}

export function verifyLock(lock, locate) {
  const problems = [];
  for (const [name, old] of Object.entries(lock.skills)) {
    const dir = locate(name) ?? old.path;
    if (!fs.existsSync(dir)) { problems.push(`${name}: skill folder missing (${dir})`); continue; }
    const cur = snapshotSkill(name, dir);
    if (cur.treeSha256 !== old.treeSha256) {
      const d = diffSnapshot(old, cur);
      problems.push(`${name}: content changed since lock (+${d.added.length} -${d.removed.length} ~${d.changed.length}) ${[...d.changed, ...d.added, ...d.removed].slice(0, 4).join(', ')}`);
    }
    for (const b of backupDrift(old, cur)) problems.push(`${name}: ${b}`);
  }
  return problems;
}
