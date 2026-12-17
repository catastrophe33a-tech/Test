import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

export const STUDIO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CLI = path.join(STUDIO, 'pipeline', 'cli.mjs');
export const EXAMPLE = path.join(STUDIO, 'projects', 'example-budget-explainer');

/** Fresh sandbox: projects dir (with a copy of the example), library dir and calendar copy. Never touches the real ones. */
export function sandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ipms-test-'));
  const projects = path.join(root, 'projects');
  fs.mkdirSync(projects);
  fs.cpSync(EXAMPLE, path.join(projects, 'example-budget-explainer'), {recursive: true});
  const library = path.join(root, 'library');
  fs.mkdirSync(library);
  fs.writeFileSync(path.join(library, 'catalog.json'), '{"assets": []}\n');
  const calendar = path.join(root, 'calendar.json');
  fs.copyFileSync(path.join(STUDIO, 'editorial', 'calendar.json'), calendar);
  const env = {IPMS_PROJECTS_DIR: projects, IPMS_LIBRARY_DIR: library, IPMS_CALENDAR: calendar};
  Object.assign(process.env, env);
  return {root, projects, library, calendar, env, example: path.join(projects, 'example-budget-explainer'), cleanup: () => fs.rmSync(root, {recursive: true, force: true})};
}

export function cli(args, env = {}) {
  const r = spawnSync(process.execPath, [CLI, ...args], {encoding: 'utf8', env: {...process.env, ...env}, cwd: STUDIO});
  return {code: r.status, out: r.stdout, err: r.stderr, all: r.stdout + r.stderr};
}

export const haveFfmpeg = () => spawnSync('ffmpeg', ['-version']).status === 0;

/** Synthetic FFmpeg test fixture (colour bars / tone). Test-only, written to a temp dir. */
export function fixtureClip(out, {w = 720, h = 1280, d = 2, fps = 24, audio = true, color} = {}) {
  const v = color ? `color=c=${color}:s=${w}x${h}:r=${fps}:d=${d}` : `testsrc2=s=${w}x${h}:r=${fps}:d=${d}`;
  const args = ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', v];
  if (audio) args.push('-f', 'lavfi', '-i', `sine=f=440:d=${d}:r=44100`);
  args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', ...(audio ? ['-c:a', 'aac'] : []), '-shortest', out);
  const r = spawnSync('ffmpeg', args, {encoding: 'utf8'});
  if (r.status !== 0) throw new Error(r.stderr);
  return out;
}
