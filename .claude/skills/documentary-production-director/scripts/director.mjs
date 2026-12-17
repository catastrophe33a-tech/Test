#!/usr/bin/env node
/**
 * documentary-production-director — orchestrates motion-graphics (+ an optional collage B-roll adapter)
 * into one documentary pipeline. READ-ONLY with respect to every other skill. No paid API calls, ever.
 *
 *  Setup & protection
 *    discover                              locate motion-graphics / collage-broll-explainers, branches, backups
 *    init <slug> [--title ..] [--format 16:9]
 *    protect snapshot|verify|backup <slug>   SHA-256 + Git refs of upstream skills (lock in production/protection)
 *  Planning
 *    analyze <slug> [--force]              script + VO timing → production/plan.json, plan.md, timing.json
 *    validate <slug>                       errors/warnings: timing, TODOs, style, protection, collage state
 *    build <slug>                          plan → motion/storyboard.json, EDL, collage briefs
 *    preview <slug> [--video]              stills + contact sheet + production/preview/summary.md
 *  Gates
 *    approve plan|render <slug> --note "…"
 *    cost request|approve|decline|budget|gate|spend|status|verify <slug>
 *  Collage adapter (DISABLED by default)
 *    collage discover|status|verify|enable|disable|use-mock|briefs|estimate|generate|collect <slug>
 *  Real collage-broll-explainers (agent-mediated through MaxFusion MCP; see reference/collage-integration.md)
 *    collage verify <slug> --path <skill dir>      reviewed-contract check (SKILL.md sha256, markers, git ref)
 *    collage enable <slug> --confirm               adapter 'skill-agent' (only if the contract is 'reviewed')
 *    collage packet <slug>                         Gate-1 inputs per scene (no metaphor is invented)
 *    collage quote <slug> --scene s --image-credits N --video-credits N   record the connector's price quote → ledger requests
 *    collage gate <slug> --scene s --gate 1|2 ...  record the user's Gate 1 / Gate 2 approval
 *    collage preflight <slug> --scene s --op image|video    MUST exit 0 before any paid MaxFusion call
 *    collage model <slug> [--approve-substitution --to <id> --note ...]   retired upstream model needs the user's decision
 *    collage ingest <slug> --scene s --clip f --model m     validate + silent + register a generated clip (--fixture: synthetic projects only)
 *  Delivery
 *    render <slug> [--formats 16:9,9:16] [--allow-placeholders] [--no-assemble]
 *    assemble <slug> [--format 16:9]       FFmpeg: EDL + VO mix + loudness → edit/final
 *    status <slug>
 *  Testing
 *    synth-vo <slug>                       synthetic VO timing + tone audio (projects flagged "synthetic": true only)
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {DirectorError, die, git, gitRoot, hashFile, hashObj, homedir, log, now, readJSON, round, run, sha256File, writeJSON, exists, PROJECTS_DIR} from './lib/util.mjs';
import * as protect from './lib/protect.mjs';
import * as cost from './lib/cost.mjs';
import * as P from './lib/plan.mjs';
import * as A from './lib/adapters.mjs';
import * as C from './lib/collage-contract.mjs';
import {agentAction} from './lib/collage-agent.mjs';

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FORMATS = {'16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080]};
const argv = process.argv.slice(2);
const BOOL = new Set(['force', 'video', 'allow-placeholders', 'no-assemble', 'json', 'confirm', 'save', 'no-vo', 'fixture', 'revoke', 'approve-substitution']);
const flag = (n, d) => { const i = argv.indexOf(`--${n}`); if (i < 0) return d; if (BOOL.has(n)) return true; const v = argv[i + 1]; return v === undefined || v.startsWith('--') ? d : v; };
const pos = []; for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith('--')) { if (!BOOL.has(argv[i].slice(2))) i++; } else pos.push(argv[i]); }
const [cmd, sub, arg3] = pos;

// ───────────────────────── locating the other skills (read-only)
function locateSkill(name, envVar) {
  const root = gitRoot();
  for (const p of [process.env[envVar], path.join(root, '.claude/skills', name), path.join(homedir, '.claude/skills', name)]) if (p && exists(path.join(p, 'SKILL.md'))) return path.resolve(p);
  return null;
}
const mgDir = () => locateSkill('motion-graphics', 'MG_SKILL_DIR') ?? die('motion-graphics skill not found (set MG_SKILL_DIR or install it in .claude/skills/)');
const mgCli = () => path.join(mgDir(), 'scripts', 'mg.mjs');
function mg(args, opts = {}) { return run('node', [mgCli(), ...args], {env: {MG_PROJECTS_DIR: PROJECTS_DIR()}, inherit: opts.inherit ?? true, allowFail: opts.allowFail}); }

// ───────────────────────── project paths
function project(slug) {
  if (!slug) die('missing <project>');
  const dir = exists(path.join(slug, 'project.json')) ? path.resolve(slug) : path.join(PROJECTS_DIR(), slug);
  if (!exists(dir)) die(`project not found: ${slug} (looked in ${PROJECTS_DIR()})`);
  const prod = path.join(dir, 'production');
  const cfgFile = path.join(prod, 'director.config.json');
  const defaults = {format: '16:9', fps: 30, voiceover: 'audio/vo/voiceover.wav', timingFile: 'audio/vo/timing.json', music: null, brollGain: 0, sfxGain: 0.8, loudnessLUFS: -16, collage: {adapter: 'none', fallback: 'block'}};
  const config = {...defaults, ...(exists(cfgFile) ? readJSON(cfgFile) : {})};
  const pj = exists(path.join(dir, 'project.json')) ? readJSON(path.join(dir, 'project.json')) : {};
  return {
    dir, prod, cfgFile, config, pj, slug: path.basename(dir),
    f: {style: path.join(prod, 'style.json'), plan: path.join(prod, 'plan.json'), planMd: path.join(prod, 'plan.md'), timing: path.join(prod, 'timing.json'), approvals: path.join(prod, 'approvals.json'),
      cost: path.join(prod, 'cost-log.json'), edl: path.join(prod, 'edl.json'), state: path.join(prod, 'state.json'), lock: path.join(prod, 'protection', 'lock.json'),
      storyboard: path.join(dir, 'motion', 'storyboard.json'), script: path.join(dir, pj.script ?? 'script.md'), results: path.join(prod, 'collage', 'results.json'), briefs: path.join(prod, 'collage', 'briefs'),
      edlMg: (fmt) => path.join(dir, 'edit', `edl.director.${fmt.replace(':', 'x')}.json`), renders: path.join(dir, 'motion', 'renders'), final: path.join(dir, 'edit', 'final')},
  };
}
const rd = (f, d = null) => (exists(f) ? readJSON(f) : d);
const state = (p) => rd(p.f.state, {});
const setState = (p, patch) => writeJSON(p.f.state, {...state(p), ...patch});
const fpsOf = (p) => p.config.fps ?? p.pj.fps ?? 30;
const fmtOf = (p) => flag('format', flag('formats', p.config.format ?? p.pj.formats?.[0] ?? '16:9')).split(',')[0];
const secs = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

// ───────────────────────── discovery & protection
function skillsToProtect(p) {
  const out = [{name: 'motion-graphics', dir: mgDir()}];
  const loc = A.loadCollageConfig(SKILL, p?.config ?? {}).location;
  if (loc?.verified && loc.path && exists(loc.path)) out.push({name: A.COLLAGE_NAME, dir: loc.path});
  return out;
}
function cmdDiscover() {
  const root = gitRoot();
  const m = locateSkill('motion-graphics', 'MG_SKILL_DIR');
  const rep = {repoRoot: root, currentBranch: git(root, 'rev-parse', '--abbrev-ref', 'HEAD'), head: git(root, 'rev-parse', 'HEAD'),
    branches: (git(root, 'for-each-ref', '--format=%(refname:short) %(objectname:short)', 'refs/heads', 'refs/remotes') ?? '').split('\n'),
    motionGraphics: m ? {path: m, ...(() => { const s = protect.snapshotSkill('motion-graphics', m); return {treeSha256: s.treeSha256, fileCount: s.fileCount, git: s.git, backups: s.backups}; })()} : null,
    collage: A.discoverCollage(flag('repo') ? [path.resolve(flag('repo'))] : [])};
  console.log(JSON.stringify(rep, null, 2));
  log(m ? `motion-graphics: ${m}` : 'motion-graphics: NOT FOUND');
  log(rep.collage.found.length ? `collage-broll-explainers: found at ${rep.collage.found.map((f) => f.path).join(', ')}` : 'collage-broll-explainers: NOT FOUND in any searched location (see "searched"). Adapter stays disabled.');
}

function cmdProtect(p) {
  const action = sub; if (!['snapshot', 'verify', 'backup'].includes(action)) die('protect snapshot|verify|backup <slug>');
  const skills = skillsToProtect(p);
  if (action === 'snapshot') {
    const snaps = skills.map((s) => protect.snapshotSkill(s.name, s.dir));
    protect.writeLock(p.f.lock, snaps);
    for (const s of snaps) log(`locked ${s.name}: ${s.fileCount} files, tree sha256 ${s.treeSha256.slice(0, 16)}…, ${s.git ? `git ${s.git.branch}@${s.git.lastCommitTouchingSkill?.slice(0, 10)}${s.git.modifiedFiles.length ? ` (${s.git.modifiedFiles.length} uncommitted changes!)` : ''}` : 'no git'}, ${s.backups.length} backup(s) recorded`);
  } else if (action === 'verify') {
    const lock = rd(p.f.lock); if (!lock) die('no lock: run `protect snapshot <slug>` first');
    const bad = protect.verifyLock(lock, (n) => skills.find((s) => s.name === n)?.dir);
    if (bad.length) { bad.forEach((b) => console.error('  ✘', b)); die('upstream skill drift detected (re-snapshot only if the change was intentional)'); }
    log(`protection OK: ${Object.keys(lock.skills).join(', ')} unchanged since ${lock.createdAt}`);
  } else {
    const dest = path.join(p.prod, 'protection', 'backups'); fs.mkdirSync(dest, {recursive: true});
    for (const s of skills) {
      const snap = protect.snapshotSkill(s.name, s.dir);
      const out = path.join(dest, `${s.name}-${snap.treeSha256.slice(0, 12)}.tar.gz`);
      if (exists(out)) { log(`backup exists, left untouched: ${out}`); continue; }
      run('tar', ['--exclude=node_modules', '--exclude=.cache', '-czf', out, '-C', path.dirname(s.dir), path.basename(s.dir)]);
      fs.writeFileSync(`${out}.sha256`, `${sha256File(out)}  ${path.basename(out)}\n`); fs.chmodSync(out, 0o444);
      log(`backup written (read-only): ${out}`);
    }
  }
}
function requireProtection(p) {
  const lock = rd(p.f.lock); if (!lock) die('upstream skills are not locked. Run: director.mjs protect snapshot <slug>');
  const bad = protect.verifyLock(lock, (n) => skillsToProtect(p).find((s) => s.name === n)?.dir);
  if (bad.length) die(`upstream skill drift:\n  ${bad.join('\n  ')}`);
}

// ───────────────────────── init
function cmdInit() {
  const slug = sub; if (!slug) die('init <slug>');
  mg(['init', slug, '--title', flag('title', slug), '--format', flag('format', '16:9')], {inherit: false});
  const p = project(slug);
  for (const d of ['production/collage/briefs', 'production/preview', 'production/protection', 'production/delivery']) fs.mkdirSync(path.join(p.dir, d), {recursive: true});
  if (!exists(p.f.style)) fs.copyFileSync(path.join(SKILL, 'templates/style.template.json'), p.f.style);
  if (!exists(p.cfgFile)) writeJSON(p.cfgFile, {format: flag('format', '16:9'), fps: 30, voiceover: 'audio/vo/voiceover.wav', timingFile: 'audio/vo/timing.json', music: null, brollGain: 0, collage: {adapter: 'none', fallback: 'block'}});
  const pjFile = path.join(p.dir, 'project.json'); const pj = readJSON(pjFile);
  pj.paths = {...(pj.paths ?? {}), production: 'production'};
  pj.skills = {...(pj.skills ?? {}), 'documentary-production-director': {plan: 'production/plan.json', edl: 'production/edl.json', style: 'production/style.json', collageAdapter: 'disabled until verified'}};
  writeJSON(pjFile, pj);
  const gi = path.join(p.dir, '.gitignore'); const add = '\n# director\nproduction/protection/backups/\nproduction/delivery/*.mp4\nedit/.work/\nbroll/*.mock.mp4\nbroll/_placeholders/\n';
  if (!exists(gi) || !fs.readFileSync(gi, 'utf8').includes('# director')) fs.appendFileSync(gi, add);
  log(`project ready: ${p.dir}`); console.log(p.dir);
}

// ───────────────────────── analyze
function loadScriptAndTiming(p, style) {
  const units = P.parseScript(fs.readFileSync(p.f.script, 'utf8'));
  const flat = units.flatMap((u) => u.words);
  const tFile = path.join(p.dir, p.config.timingFile);
  const timing = exists(tFile) ? P.loadTimingFile(tFile) : P.estimateTiming(units, style.pacing ?? {});
  const al = P.alignWords(flat, timing.words);
  if (al.ratio < 0.8) die(`VO timing matches only ${Math.round(al.ratio * 100)}% of the script words (${tFile}). Re-export the transcript from the final script.`);
  return {units, flat, timing, al};
}
function cmdAnalyze(p) {
  const style = readJSON(p.f.style);
  const st = state(p);
  if (exists(p.f.plan) && st.generated?.plan && hashFile(p.f.plan) !== st.generated.plan && !flag('force', false)) die('plan.json was edited by hand since it was generated. Use --force to regenerate (your edits will be overwritten).');
  const {units, flat, timing, al} = loadScriptAndTiming(p, style);
  const places = [...P.countryList(mgDir()), 'United States', 'USA', 'UK', 'Britain', 'Gulf', 'Middle East', 'Europe', 'Africa', 'Asia', 'Strait of Hormuz', 'Red Sea', 'Suez'];
  const placeRe = new RegExp(`\\b(${places.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'g');
  const scenes = P.allocate(units, {style, projectDir: p.dir, placeRe});
  const tl = P.timeline(scenes, al.times, fpsOf(p), style.pacing);
  const issues = [...tl.issues, ...P.styleCheck(style, scenes), ...P.timingStats(scenes, style.pacing).issues];
  for (const s of scenes) if (s.motion && /TODO/.test(JSON.stringify(s.motion.props))) issues.push({level: 'error', scene: s.id, msg: 'props contain TODO placeholders — fill them in (scene directive in script.md or edit plan.json) with sourced data'});
  const words = flat.map((w, i) => ({i, w, start: round(al.times[i].start, 3), end: round(al.times[i].end, 3)}));
  writeJSON(p.f.timing, {source: timing.source, file: timing.file ?? null, alignRatio: round(al.ratio, 3), words});
  const plan = {version: 1, project: p.slug, generatedAt: now(), format: fmtOf(p), fps: fpsOf(p), styleHash: hashFile(p.f.style), timing: {source: timing.source, alignRatio: round(al.ratio, 3), total: round(tl.total, 4)}, stats: P.timingStats(scenes, style.pacing), issues, scenes};
  writeJSON(p.f.plan, plan);
  setState(p, {generated: {...st.generated, plan: hashFile(p.f.plan)}});
  writePlanMd(p, plan);
  const by = (r) => scenes.filter((s) => s.route === r).length;
  log(`plan: ${scenes.length} scenes — motion ${by('motion')}, collage ${by('collage')}, both ${by('both')}; ${round(tl.total)}s; VO ${timing.source} (aligned ${Math.round(al.ratio * 100)}%); ${issues.filter((i) => i.level === 'error').length} error(s), ${issues.filter((i) => i.level === 'warn').length} warning(s)`);
  for (const i of issues) console.error(`  ${i.level === 'error' ? '✘' : '!'} ${i.scene}: ${i.msg}`);
}
function adapterStateFor(p) { return A.adapterState(A.loadCollageConfig(SKILL, p.config)); }
function writePlanMd(p, plan) {
  const ad = adapterStateFor(p);
  const rows = plan.scenes.map((s) => `| ${s.order} | \`${s.id}\` | ${secs(s.start)}–${secs(s.end)} | ${round(s.duration, 1)}s | **${s.route}** | ${s.motion?.type ?? '—'} | ${s.reason} | ${s.text.replace(/\|/g, '\\|').slice(0, 90)} |`);
  fs.writeFileSync(p.f.planMd, `# Production plan — ${p.pj.title ?? p.slug}\n\n- Format **${plan.format}**, ${plan.fps} fps, total **${secs(plan.timing.total)}**, VO timing: ${plan.timing.source} (aligned ${Math.round(plan.timing.alignRatio * 100)}%)\n- Collage adapter: **${ad.state}** — ${ad.why}\n- Scenes: ${plan.stats.scenes}, avg ${plan.stats.avgSeconds}s (shortest ${plan.stats.shortest}s, longest ${plan.stats.longest}s)\n\n| # | id | time | dur | route | motion type | why | narration |\n|---|---|---|---|---|---|---|---|\n${rows.join('\n')}\n\n${plan.issues.length ? '## Issues\n' + plan.issues.map((i) => `- **${i.level}** ${i.scene}: ${i.msg}`).join('\n') : '## Issues\nnone'}\n\nRoutes: *motion* = rendered by motion-graphics; *collage* = B-roll via the collage adapter; *both* = collage B-roll with a motion-graphics data overlay.\n`);
}

// ───────────────────────── validate
function validate(p, {quiet = false} = {}) {
  const plan = rd(p.f.plan); if (!plan) die('no plan: run analyze');
  const errs = plan.issues.filter((i) => i.level === 'error').map((i) => `${i.scene}: ${i.msg}`);
  const warns = plan.issues.filter((i) => i.level === 'warn').map((i) => `${i.scene}: ${i.msg}`);
  if (plan.styleHash !== hashFile(p.f.style)) warns.push('style.json changed since analyze — re-run analyze');
  let t = 0; for (const s of plan.scenes) { if (Math.abs(s.start - t) > 1e-3) errs.push(`${s.id}: gap/overlap in timeline (${t} → ${s.start})`); t = s.end; }
  const ad = adapterStateFor(p);
  const pend = plan.scenes.filter((s) => s.collage && !collageResult(p, s));
  if (pend.length) (ad.usable ? warns : warns).push(`collage clips pending for ${pend.map((s) => s.id).join(', ')} (adapter ${ad.state}: ${ad.why})`);
  for (const s of plan.scenes.filter((x) => x.route === 'collage')) if (s.duration > 7.5) warns.push(`${s.id}: collage-only scene is ${round(s.duration, 1)}s but collage-broll-explainers makes one 5s clip per line; the finished frame would be frozen for ${round(s.duration - 5, 1)}s. Shorten the line, split the scene, or use route "both" (motion overlay animates over the held collage).`);
  if (!quiet) { errs.forEach((e) => console.error('  ✘', e)); warns.forEach((w) => console.error('  !', w)); }
  if (errs.length && !quiet) die(`${errs.length} plan error(s)`);
  if (!quiet) log(`plan OK: ${plan.scenes.length} scenes, ${warns.length} warning(s)`);
  return {errs, warns, plan};
}
const collageResult = (p, s) => { const r = rd(p.f.results, {})[s.id]; return r && exists(path.join(p.dir, r.clip)) ? r : null; };

// ───────────────────────── build (plan → storyboard + EDL + briefs)
function build(p) {
  const plan = rd(p.f.plan); if (!plan) die('no plan: run analyze');
  const style = readJSON(p.f.style); const tw = readJSON(p.f.timing).words; const fmt = plan.format; const fps = plan.fps;
  const [W, H] = FORMATS[fmt];
  const sbScenes = []; const clips = [];
  for (const s of plan.scenes) {
    const ready = s.collage ? collageResult(p, s) : null;
    let motion = s.motion;
    const fb = p.config.collage?.fallback;
    if (s.route === 'collage' && !ready && fb === 'motion-collage' && s.collage.layers?.length) motion = {type: 'collage', props: {layers: s.collage.layers, headline: s.collage.headline}, sfx: [{at: 0.2, src: 'paper', gain: 0.5}]};
    if (motion) {
      const props = {...motion.props};
      if (motion.type === 'kinetic' && !props.words && !props.text) {
        let k = 0; props.words = [];
        for (const tok of s.text.split(/\s+/)) { if (!P.norm(tok)) continue; const w = tw[s.wordRange[0] + k++]; props.words.push({text: tok.replace(/\*/g, ''), at: round(Math.max(0, w.start - s.start), 2), emphasis: /^\*.*\*$/.test(tok)}); }
      }
      const sfx = (motion.sfx ?? []).map((c) => {
        if (c.atWord === undefined) return c; const idx = s.wordRange ? tw.slice(s.wordRange[0], s.wordRange[1] + 1).findIndex((w) => P.norm(w.w) === P.norm(c.atWord)) : -1;
        if (idx < 0) die(`${s.id}: sfx atWord "${c.atWord}" not found in the scene's narration`);
        const {atWord, ...rest} = c; return {...rest, at: round(Math.max(0, tw[s.wordRange[0] + idx].start - s.start + (c.offset ?? 0)), 2)};
      });
      const id = `${s.id}-${motion.type}`;
      sbScenes.push({id, type: motion.type, duration: s.duration, props, sfx, camera: motion.camera, background: motion.background, overrides: motion.overrides, vo: s.text.slice(0, 200), notes: `director plan ${s.id} (${s.route})`});
      s._motionId = id;
    }
    s._ready = ready;
  }
  const theme = P.themeFromStyle(style);
  const sb = {meta: {title: p.pj.title ?? p.slug, fps, format: fmt, theme: style.base ?? 'editorial-dark', direction: style.direction ?? 'ltr'}, theme, scenes: sbScenes};
  // EDL
  for (const s of plan.scenes) {
    const base = {order: s.order, plan: s.id, start: s.start, end: s.end, duration: s.duration, route: s.route};
    if (s.route === 'motion' || (s._motionId && s.route === 'collage')) clips.push({...base, source: s.route === 'motion' ? 'motion-graphics' : 'motion-graphics(collage-fallback)', motionScene: s._motionId, status: 'planned'});
    else {
      const ready = s._ready;
      clips.push({...base, source: s.route === 'both' ? 'collage+motion-graphics' : 'collage', collage: {status: ready ? (ready.mock ? 'ready(MOCK)' : ready.fixture ? 'ready(FIXTURE)' : 'ready') : 'pending', clip: ready?.clip ?? null, mock: !!ready?.mock, fixture: !!ready?.fixture}, overlayScene: s.route === 'both' ? s._motionId : undefined, status: ready ? 'planned' : 'blocked-collage-pending'});
    }
  }
  const sbOut = JSON.stringify(sb, null, 2) + '\n';
  const st = state(p);
  if (exists(p.f.storyboard) && st.generated?.storyboard && hashFile(p.f.storyboard) !== st.generated.storyboard && !flag('force', false)) die('motion/storyboard.json was edited by hand since the last build. Use --force to overwrite, or move your edits into the plan/script directives.');
  fs.writeFileSync(p.f.storyboard, sbOut);
  const edl = {version: 1, project: p.slug, format: fmt, fps, size: {width: W, height: H}, total: plan.timing.total, voiceover: p.config.voiceover, planHash: hashFile(p.f.plan), clips};
  writeJSON(p.f.edl, edl);
  fs.mkdirSync(p.f.briefs, {recursive: true}); const stExport = P.styleExport(style);
  writeJSON(path.join(p.prod, 'style.export.json'), stExport);
  for (const s of plan.scenes.filter((x) => x.collage)) writeJSON(path.join(p.f.briefs, `${s.id}.json`), {sceneId: s.id, route: s.route, duration: s.duration, fps, format: fmt, size: [W, H], ...s.collage.brief, assets: s.collage.assets, layers: s.collage.layers, style: stExport, overlayWillBeAdded: s.route === 'both'});
  setState(p, {generated: {...st.generated, storyboard: hashFile(p.f.storyboard)}, built: {planHash: hashFile(p.f.plan), storyboardHash: hashFile(p.f.storyboard), edlHash: hashFile(p.f.edl), at: now()}, previewed: null});
  log(`built: ${sbScenes.length} motion scenes → motion/storyboard.json; EDL ${clips.length} clips (${clips.filter((c) => c.status !== 'planned').length} blocked); briefs for ${plan.scenes.filter((x) => x.collage).length} collage scenes`);
  return {plan, edl, sb};
}

// ───────────────────────── preview
function cmdPreview(p) {
  validate(p, {quiet: false});
  const {plan, edl} = build(p);
  mg(['validate', p.dir]);
  mg(['preview', p.dir, '--formats', plan.format, ...(flag('video', false) ? ['--video'] : [])]);
  const fm = plan.format.replace(':', 'x'); const sheet = path.join(p.dir, 'motion', 'previews', fm, 'contact-sheet.jpg');
  const ad = adapterStateFor(p); const lock = rd(p.f.lock); const cs = cost.status(p.f.cost);
  fs.mkdirSync(path.join(p.prod, 'preview'), {recursive: true});
  const rows = edl.clips.map((c) => `| ${c.order} | ${c.plan} | ${secs(c.start)}–${secs(c.end)} | ${c.route} | ${c.source} | ${c.motionScene ? `![](../../motion/previews/${fm}/${c.motionScene}.jpg)` : (c.overlayScene ? `overlay: ${c.overlayScene}` : '')} | ${c.collage ? c.collage.status : 'n/a'} |`);
  fs.writeFileSync(path.join(p.prod, 'preview', 'summary.md'), `# Preview — ${p.pj.title ?? p.slug}\n\nContact sheet: \`${path.relative(p.dir, sheet)}\`\n\n| # | scene | time | route | source | still | collage |\n|---|---|---|---|---|---|---|\n${rows.join('\n')}\n\n- Collage adapter: **${ad.state}** (${ad.why})\n- Upstream protection: ${lock ? `locked ${Object.keys(lock.skills).join(', ')} at ${lock.createdAt}` : '**not locked**'}\n- Paid items: ${cs.items.length} (approved estimate ${cs.approvedEstimate}/${cs.budgetLimit} ${cs.unit})\n\n**Waiting for user approval.** Nothing has been finally rendered.\n`);
  setState(p, {previewed: {planHash: hashFile(p.f.plan), storyboardHash: hashFile(p.f.storyboard), edlHash: hashFile(p.f.edl), at: now()}});
  console.log(`\nPREVIEW READY → ${sheet}\nSummary → ${path.join(p.prod, 'preview', 'summary.md')}\nShow these to the user and WAIT for approval. Then: approve plan, approve render.`);
}

// ───────────────────────── approvals
function cmdApprove(p) {
  const kind = sub; const note = flag('note'); if (!['plan', 'render'].includes(kind)) die('approve plan|render <slug> --note "<the user\'s approval>"');
  if (!note) die('--note is required: quote the user\'s explicit approval. Never approve on their behalf.');
  const ap = rd(p.f.approvals, {});
  const {errs, plan} = validate(p, {quiet: true}); if (errs.length) die(`plan has errors, cannot approve:\n  ${errs.join('\n  ')}`);
  if (kind === 'plan') { ap.plan = {at: now(), note, planHash: hashFile(p.f.plan), styleHash: hashFile(p.f.style)}; log('plan approved (hash-locked to plan.json + style.json)'); }
  else {
    const st = state(p);
    if (!ap.plan || ap.plan.planHash !== hashFile(p.f.plan) || ap.plan.styleHash !== hashFile(p.f.style)) die('the plan is not approved (or changed since approval). approve plan first.');
    if (!st.previewed || st.previewed.planHash !== hashFile(p.f.plan) || st.previewed.storyboardHash !== hashFile(p.f.storyboard) || st.previewed.edlHash !== hashFile(p.f.edl)) die('no up-to-date preview for the current plan/storyboard/EDL. Run preview, show it to the user, then approve.');
    requireProtection(p);
    ap.render = {at: now(), note, planHash: hashFile(p.f.plan), storyboardHash: hashFile(p.f.storyboard), edlHash: hashFile(p.f.edl)}; log('final render approved (hash-locked to plan, storyboard and EDL)');
  }
  writeJSON(p.f.approvals, ap);
}
function requireRenderApproval(p) {
  const ap = rd(p.f.approvals, {});
  if (!ap.render) die('final rendering is not approved. Present the preview, get explicit user approval, then: approve render <slug> --note "…"');
  const now_ = {planHash: hashFile(p.f.plan), storyboardHash: hashFile(p.f.storyboard), edlHash: hashFile(p.f.edl)};
  for (const k of Object.keys(now_)) if (ap.render[k] !== now_[k]) die(`${k.replace('Hash', '')} changed since render approval. Re-preview and re-approve.`);
  requireProtection(p);
}

// ───────────────────────── cost
function cmdCost(p) {
  const f = p.f.cost; const note = flag('note'); const id = flag('id');
  switch (sub) {
    case 'request': cost.request(f, {id, tool: flag('tool'), description: flag('desc'), scene: flag('scene') ?? null, estimate: flag('estimate') !== undefined ? +flag('estimate') : null, unit: flag('unit') ?? undefined, paid: flag('paid') === 'false' ? false : flag('paid') === 'true' ? true : 'unknown'}); log(`requested ${id} (pending user approval)`); break;
    case 'approve': cost.approve(f, id, note); log(`approved ${id}`); break;
    case 'decline': cost.decline(f, id, note); log(`declined ${id}`); break;
    case 'budget': cost.budget(f, +flag('limit'), note); log(`budget limit set to ${flag('limit')}`); break;
    case 'spend': cost.spend(f, id, +flag('amount'), note); log(`recorded spend on ${id}`); break;
    case 'gate': { const g = cost.gate(f, id); console.log(JSON.stringify(g)); if (!g.ok) { console.error(`BLOCKED: ${g.reason}`); process.exit(3); } break; }
    case 'verify': { const c = cost.verifyChain(cost.load(f)); if (c) die(c); log('cost ledger chain OK'); break; }
    case 'status': default: console.log(JSON.stringify(cost.status(f), null, 2));
  }
}

// ───────────────────────── collage adapter
const saveProjectCollage = (p, patch) => { const c = rd(p.cfgFile, {}); c.collage = {...(c.collage ?? {}), ...patch, location: {...(c.collage?.location ?? {}), ...(patch.location ?? {})}}; writeJSON(p.cfgFile, c); };
async function getAdapter(p) {
  const cfg = A.loadCollageConfig(SKILL, readJSON(p.cfgFile));
  const style = P.styleExport(readJSON(p.f.style));
  return A.loadAdapter(SKILL, cfg, {projectDir: p.dir, style, styleFile: path.join(p.prod, 'style.export.json'), costGate: (id) => cost.gate(p.f.cost, id), log});
}
async function cmdCollage(p) {
  const act = sub;
  if (act === 'discover') { const d = A.discoverCollage(flag('repo') ? [path.resolve(flag('repo'))] : []); console.log(JSON.stringify(d, null, 2)); log(d.found.length ? `found: ${d.found.map((f) => f.path).join(', ')}` : 'collage-broll-explainers not found. Adapter remains disabled.'); return; }
  if (!p) die(`collage ${act} needs a <slug>`);
  const cfg = A.loadCollageConfig(SKILL, readJSON(p.cfgFile)); const st = A.adapterState(cfg);
  switch (act) {
    case 'status': console.log(JSON.stringify({adapter: cfg.adapter, enabled: cfg.enabled, ...st, location: cfg.location, contract: cfg.location?.contract?.status ?? null, model: cfg.model ?? null, bindings: Object.fromEntries(A.OPS.map((o) => [o, cfg.bindings?.[o] ? 'configured' : 'MISSING'])), fallback: p.config.collage?.fallback}, null, 2)); return;
    case 'verify': {
      const dir = flag('path'); if (!dir) die('collage verify --path <skill dir>'); const loc = A.verifyLocation(path.resolve(dir), SKILL);
      saveProjectCollage(p, {location: loc}); log(`location verified (SKILL.md name, sha256 ${loc.skillMdSha256.slice(0, 12)}…, commit ${loc.commit?.slice(0, 10) ?? 'n/a'}). Upstream contract: ${loc.contract.status}${loc.contract.missing.length ? ` — missing markers: ${loc.contract.missing.join(' | ')}` : ''}${loc.contract.status === 'drift' ? ' (SKILL.md differs from the reviewed version: re-review before enabling)' : ''}.`);
      if (loc.dirty.length) log(`warning: collage skill has uncommitted changes: ${loc.dirty.join(', ')}`); return; }
    case 'enable': {
      const ct = cfg.location?.contract?.status;
      if (ct !== 'reviewed' && !A.bindingsComplete(cfg)) die(`cannot enable: upstream contract is "${ct ?? 'unchecked'}" and no command bindings are configured. ${ct === 'drift' ? 'SKILL.md differs from the reviewed version: a person must re-review it and update adapters/collage/upstream.lock.json.' : 'Run collage verify --path <skill dir> first.'}`);
      const kind = ct === 'reviewed' ? 'skill-agent' : 'skill';
      const next = {...cfg, adapter: kind, enabled: true}; const ns = A.adapterState(next);
      if (!ns.usable) die(`cannot enable: ${ns.why}`); if (!flag('confirm', false)) die('add --confirm to enable (enabling spends nothing: every paid operation still needs its own preflight, gates and a ledger approval)');
      saveProjectCollage(p, {adapter: kind, enabled: true}); log(`collage adapter enabled (${kind}); paid operations remain gated and disabled until approved`); return; }
    case 'disable': saveProjectCollage(p, {adapter: 'none', enabled: false}); log('collage adapter disabled'); return;
    case 'use-mock': saveProjectCollage(p, {adapter: 'mock'}); log('MOCK adapter selected: free, synthetic, interface-test only. Output is watermarked and flagged in every manifest.'); return;
    case 'briefs': { const plan = rd(p.f.plan); if (!plan) die('run analyze'); build(p); log('briefs written to production/collage/briefs'); return; }
    case 'packet': case 'quote': case 'gate': case 'preflight': case 'model': case 'ingest':
      return agentAction(act, p, {flag, log, SKILL, requireProtection: () => requireProtection(p), saveProjectCollage, styleExport: P.styleExport(readJSON(p.f.style))});
  }
  if (cfg.adapter === 'skill-agent' && ['estimate', 'generate', 'collect'].includes(act)) {
    const plan = rd(p.f.plan); if (!plan) die('run analyze'); const res = rd(p.f.results, {});
    for (const s of plan.scenes.filter((x) => x.collage)) log(`${s.id}: ${res[s.id] ? `ingested (${res[s.id].fixture ? 'FIXTURE' : 'real'}) ${res[s.id].clip}` : 'PENDING — agent action required (packet → Gate 1 → quote → approve → Gate 2 → preflight → MaxFusion → ingest). Node cannot call MaxFusion MCP tools.'}`);
    return;
  }
  const plan = rd(p.f.plan); if (!plan) die('run analyze'); build(p);
  const {adapter, state: ast} = await getAdapter(p); if (!adapter) die(`collage adapter is ${ast.state}: ${ast.why}`);
  const targets = plan.scenes.filter((s) => s.collage && (!flag('scenes') || flag('scenes').split(',').includes(s.id)));
  const results = rd(p.f.results, {});
  for (const s of targets) {
    const brief = readJSON(path.join(p.f.briefs, `${s.id}.json`)); const cid = `collage-${s.id}`;
    if (act === 'estimate') {
      const e = await adapter.estimateCost(brief);
      cost.request(p.f.cost, {id: cid, tool: adapter.id, description: `collage B-roll for ${s.id} (${round(s.duration, 1)}s)`, scene: s.id, estimate: e.estimate, unit: e.unit, paid: e.paid});
      log(`${s.id}: ${e.paid === false ? 'free' : `PAID/unknown, estimate ${e.estimate ?? '?'} ${e.unit}`} → ledger item ${cid} (needs user approval if paid)`);
    } else if (act === 'generate') {
      const g = cost.gate(p.f.cost, cid); if (!g.ok) die(`${s.id}: ${g.reason}. Run collage estimate, then get the user's approval (cost approve).`);
      const r = await adapter.generate(brief); results[s.id] = {clip: path.relative(p.dir, r.clip), duration: r.duration, mock: !!r.mock, adapter: adapter.id, at: now()};
      writeJSON(p.f.results, results); if (cost.isPaid(g.item)) cost.spend(p.f.cost, cid, flag('actual') ? +flag('actual') : g.item.estimate ?? 0, 'auto-recorded after generate');
      log(`${s.id}: ${results[s.id].clip}${r.mock ? ' (MOCK)' : ''}`);
    } else if (act === 'collect') {
      const r = await adapter.collect(brief); if (r) { results[s.id] = {clip: path.relative(p.dir, r.clip), duration: r.duration, mock: !!r.mock, adapter: adapter.id, at: now()}; writeJSON(p.f.results, results); log(`${s.id}: collected ${results[s.id].clip}`); } else log(`${s.id}: nothing to collect`);
    } else die(`unknown collage action ${act}`);
  }
}

// ───────────────────────── render + assemble
const probeDur = (f) => parseFloat(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).stdout);
const sizeOf = (fmt) => FORMATS[fmt] ?? die(`bad format ${fmt}`);
const formatsOf = (p) => String(flag('formats', flag('format', p.config.format ?? '16:9'))).split(',').map((x) => x.trim());

function cmdRender(p) {
  requireRenderApproval(p);
  const sb = readJSON(p.f.storyboard); const edl = readJSON(p.f.edl); const ap = readJSON(p.f.approvals);
  const blocked = edl.clips.filter((c) => c.status.startsWith('blocked'));
  if (blocked.length && !flag('allow-placeholders', false)) die(`${blocked.length} scene(s) wait for collage clips: ${blocked.map((c) => c.plan).join(', ')}.\n  Resolve via the collage adapter (estimate → user approval → generate) or pass --allow-placeholders to render with labelled slates.`);
  const overlay = new Set(edl.clips.map((c) => c.overlayScene).filter(Boolean));
  const opaque = sb.scenes.map((s) => s.id).filter((id) => !overlay.has(id));
  mg(['approve', p.dir, '--note', `derived from director render approval (${ap.render.at}): ${ap.render.note}`], {inherit: false});
  for (const fmt of formatsOf(p)) {
    if (opaque.length) mg(['render', p.dir, '--scenes', opaque.join(','), '--formats', fmt]);
    if (overlay.size) mg(['render', p.dir, '--scenes', [...overlay].join(','), '--formats', fmt, '--alpha']);
  }
  if (!flag('no-assemble', false)) cmdAssemble(p, true);
}

function slate(p, c, fmt) {
  const out = path.join(p.dir, 'broll', '_placeholders', `${c.plan}.${fmt.replace(':', 'x')}.mp4`); fs.mkdirSync(path.dirname(out), {recursive: true});
  const [w, h] = sizeOf(fmt);
  run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `color=c=0x303030:s=${w}x${h}:r=${fpsOf(p)}:d=${c.duration}`, '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', String(c.duration), '-shortest',
    '-vf', `drawtext=text='PLACEHOLDER - COLLAGE CLIP PENDING':x=(w-text_w)/2:y=h*0.45:fontsize=h/16:fontcolor=white,drawtext=text='scene ${c.plan}':x=(w-text_w)/2:y=h*0.56:fontsize=h/24:fontcolor=white`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', out]);
  return out;
}
function ensureLength(p, clipAbs, dur, id) {
  const have = probeDur(clipAbs); if (have >= dur - 0.04) return clipAbs;
  const out = path.join(p.dir, 'edit', '.work', 'padded', `${id}.mp4`); fs.mkdirSync(path.dirname(out), {recursive: true});
  run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', clipAbs, '-vf', `tpad=stop_mode=clone:stop_duration=${round(dur - have + 0.1)}`, '-af', 'apad', '-t', String(dur), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', out]);
  log(`${id}: collage clip ${round(have)}s < scene ${round(dur)}s → last frame held`); return out;
}

function cmdAssemble(p, fromRender = false) {
  requireRenderApproval(p);
  const plan = readJSON(p.f.plan); const edl = readJSON(p.f.edl); const outs = [];
  for (const fmt of (fromRender ? formatsOf(p) : formatsOf(p))) {
    const mocks = []; const fixtures = []; const slates = []; const clips = []; const conformed = [];
    for (const c of edl.clips) {
      if (c.motionScene) { clips.push({type: 'motion', scene: c.motionScene, duration: c.duration}); continue; }
      const res = collageResult(p, {id: c.plan}); let abs;
      if (res) { abs = path.join(p.dir, res.clip); if (res.mock) mocks.push(c.plan); if (res.fixture) fixtures.push(c.plan); }
      else if (flag('allow-placeholders', false)) { abs = slate(p, c, fmt); slates.push(c.plan); }
      else die(`${c.plan}: collage clip missing and placeholders not allowed (--allow-placeholders)`);
      if (res) { const [cw, ch] = sizeOf(fmt); const cf = C.conform({clip: abs, out: path.join(p.dir, 'edit', '.work', 'collage', `${c.plan}.${fmt.replace(':', 'x')}.mp4`), W: cw, H: ch, fps: fpsOf(p), dur: c.duration, align: c.overlayScene ? (p.config.collage?.overlayAlign ?? 'right') : (p.config.collage?.align ?? 'center')}); abs = cf.out; conformed.push({scene: c.plan, ...cf, out: undefined});
        log(`${c.plan}: collage ${round(cf.clipSeconds, 2)}s 9:16 → ${fmt} contained (no crop, ${cf.align}), field ${cf.fieldColor}${cf.heldSeconds ? `, final frame held ${cf.heldSeconds}s` : ''}${cf.truncatedSeconds ? `, TRUNCATED ${cf.truncatedSeconds}s` : ''}`); }
      else abs = ensureLength(p, abs, c.duration, c.plan);
      clips.push({type: 'broll', src: path.relative(p.dir, abs), in: 0, duration: c.duration, gain: p.config.brollGain ?? 0, ...(c.overlayScene ? {overlay: {scene: c.overlayScene, at: 0}} : {})});
    }
    const mgEdl = p.f.edlMg(fmt); writeJSON(mgEdl, {format: fmt, fps: edl.fps, note: 'generated by documentary-production-director from production/edl.json', clips});
    mg(['assemble', p.dir, '--edl', mgEdl, '--format', fmt]);
    const baseName = `${p.pj.name ?? p.slug}_${fmt.replace(':', 'x')}.mp4`; const base = path.join(p.f.final, baseName);
    const tag = `${mocks.length ? '_MOCK-COLLAGE' : ''}${fixtures.length ? '_FIXTURE-COLLAGE' : ''}${slates.length ? '_PLACEHOLDERS' : ''}`;
    const finalOut = path.join(p.f.final, `${baseName.replace(/\.mp4$/, '')}_director${tag}.mp4`);
    // VO + SFX mix, loudness normalisation
    const vo = path.join(p.dir, p.config.voiceover);
    const args = ['-hide_banner', '-loglevel', 'error', '-y', '-i', base];
    let fc;
    const sfx = `[0:a]volume=${p.config.sfxGain ?? 0.8}[s]`;
    if (exists(vo)) {
      args.push('-i', vo); const music = p.config.music && exists(path.join(p.dir, p.config.music.src ?? p.config.music)) ? path.join(p.dir, p.config.music.src ?? p.config.music) : null;
      const voN = '[1:a]aresample=48000,aformat=channel_layouts=stereo';
      if (music) { args.push('-stream_loop', '-1', '-i', music); fc = `${sfx};${voN},asplit=2[v1][v2];[2:a]aresample=48000,aformat=channel_layouts=stereo,volume=${p.config.music.gain ?? 0.3}[mu];[mu][v2]sidechaincompress=threshold=0.03:ratio=10:attack=20:release=400[duck];[s][v1][duck]amix=inputs=3:normalize=0:duration=first[m]`; }
      else fc = `${sfx};${voN}[v];[s][v]amix=inputs=2:normalize=0:duration=first[m]`;
    } else if (flag('no-vo', false)) fc = `${sfx};[s]anull[m]`; else die(`voiceover not found: ${vo} (use --no-vo to assemble without it)`);
    fc += `;[m]loudnorm=I=${p.config.loudnessLUFS ?? -16}:TP=-1.5:LRA=11[a]`;
    run('ffmpeg', [...args, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-ar', '48000', '-b:a', '192k', '-t', String(plan.timing.total), '-movflags', '+faststart', finalOut]);
    const dur = probeDur(finalOut); const drift = round(dur - plan.timing.total, 3);
    if (Math.abs(drift) > 0.15) log(`WARNING sync drift ${drift}s between final video and planned timeline`);
    outs.push({format: fmt, file: path.relative(p.dir, finalOut), sha256: sha256File(finalOut), seconds: round(dur, 3), plannedSeconds: plan.timing.total, driftSeconds: drift, mockCollage: mocks, fixtureCollage: fixtures, collageConform: conformed, placeholders: slates});
    log(`✔ ${path.relative(p.dir, finalOut)} (${round(dur, 2)}s, drift ${drift}s${mocks.length ? `, MOCK collage: ${mocks.join(',')}` : ''}${fixtures.length ? `, FIXTURE collage: ${fixtures.join(',')}` : ''}${slates.length ? `, PLACEHOLDERS: ${slates.join(',')}` : ''})`);
  }
  const lock = rd(p.f.lock, {skills: {}}); const ad = adapterStateFor(p);
  writeJSON(path.join(p.prod, 'delivery', 'manifest.json'), {createdAt: now(), project: p.slug, outputs: outs, hashes: {plan: hashFile(p.f.plan), storyboard: hashFile(p.f.storyboard), edl: hashFile(p.f.edl), style: hashFile(p.f.style)}, approvals: rd(p.f.approvals),
    upstream: Object.fromEntries(Object.entries(lock.skills).map(([n, s]) => [n, {treeSha256: s.treeSha256, commit: s.git?.lastCommitTouchingSkill, branch: s.git?.branch, remote: s.git?.remote}])), collage: {adapter: ad.state, why: ad.why}, cost: cost.status(p.f.cost),
    collageResults: Object.fromEntries(Object.entries(rd(p.f.results, {})).map(([k, v]) => [k, {fixture: !!v.fixture, mock: !!v.mock, sha256: v.sha256, model: v.model ?? null, upstreamCommit: v.upstreamCommit ?? null, ids: v.ids ?? null}])),
    unverified: [...(ad.state === 'enabled' ? [] : ['collage-broll-explainers integration not enabled in this project']), ...(Object.values(rd(p.f.results, {})).some((v) => !v.fixture && !v.mock) ? [] : ['no REAL collage generation has been run for this documentary (fixtures/mocks only)'])]});
  log(`manifest: ${path.relative(p.dir, path.join(p.prod, 'delivery', 'manifest.json'))}`);
}

// ───────────────────────── status
function cmdStatus(p) {
  const ap = rd(p.f.approvals, {}); const st = state(p); const lock = rd(p.f.lock); const ad = adapterStateFor(p); const cs = cost.status(p.f.cost); const plan = rd(p.f.plan);
  const cur = (a, k, f) => (a && a[k] === hashFile(f) ? 'current' : a ? 'STALE' : 'no');
  const rep = {
    project: p.dir,
    protection: lock ? (protect.verifyLock(lock, (n) => skillsToProtect(p).find((s) => s.name === n)?.dir).length ? 'DRIFT' : `ok (${Object.keys(lock.skills).join(', ')})`) : 'not locked',
    plan: plan ? `${plan.scenes.length} scenes, ${secs(plan.timing.total)}, VO ${plan.timing.source}` : 'none',
    routes: plan ? Object.fromEntries(['motion', 'collage', 'both'].map((r) => [r, plan.scenes.filter((s) => s.route === r).length])) : null,
    preview: st.previewed ? (st.previewed.planHash === hashFile(p.f.plan) && st.previewed.edlHash === hashFile(p.f.edl) ? 'current' : 'STALE') : 'no',
    planApproval: cur(ap.plan, 'planHash', p.f.plan), renderApproval: ap.render ? (ap.render.planHash === hashFile(p.f.plan) && ap.render.storyboardHash === hashFile(p.f.storyboard) && ap.render.edlHash === hashFile(p.f.edl) ? 'current' : 'STALE') : 'no',
    collageAdapter: `${ad.state}: ${ad.why}`, paidItems: cs.items.length, costLedger: cs.chain, final: fs.existsSync(p.f.final) ? fs.readdirSync(p.f.final).filter((f) => f.includes('_director')) : [],
  };
  console.log(JSON.stringify(rep, null, 2));
}

// ───────────────────────── synthetic VO (tests only)
function cmdSynthVo(p) {
  if (!p.pj.synthetic) die('synth-vo is for projects flagged "synthetic": true in project.json (it fabricates timing + tone audio for tests)');
  const style = readJSON(p.f.style); const units = P.parseScript(fs.readFileSync(p.f.script, 'utf8'));
  const t = P.estimateTiming(units, {wpm: style.pacing?.wpm ?? 150});
  fs.mkdirSync(path.join(p.dir, 'audio', 'vo'), {recursive: true});
  writeJSON(path.join(p.dir, p.config.timingFile), {synthetic: true, note: 'fabricated timing for tests; not real speech', words: t.words.map((w) => ({word: w.w, start: round(w.start, 3), end: round(w.end, 3)}))});
  const parts = []; let k = 0;
  for (const u of units) {
    if (!u.words.length) continue;
    const ws = t.words.slice(k, k + u.words.length); k += u.words.length;
    const a = ws[0].start, b = ws.at(-1).end + 0.1; const gate = ws.map((w) => `between(t,${round(w.start - a, 3)},${round(w.end - a, 3)})`).join('+');
    parts.push({a, dur: b - a, expr: `0.16*sin(2*PI*(150+35*sin(2*PI*2.7*t))*t)*(${gate})`});
  }
  const total = t.words.at(-1).end + 1.5;
  const fc = parts.map((q, i) => `aevalsrc='${q.expr}':s=48000:d=${round(q.dur, 3)}[a${i}];[a${i}]adelay=${Math.round(q.a * 1000)}|${Math.round(q.a * 1000)}[d${i}]`).join(';') + `;${parts.map((_, i) => `[d${i}]`).join('')}amix=inputs=${parts.length}:normalize=0,apad=whole_dur=${round(total, 2)}[out]`;
  const script = path.join(fs.mkdtempSync(path.join(process.env.TMPDIR ?? '/tmp', 'synthvo-')), 'fc.txt'); fs.writeFileSync(script, fc);
  const out = path.join(p.dir, p.config.voiceover); fs.mkdirSync(path.dirname(out), {recursive: true});
  run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-filter_complex_script', script, '-map', '[out]', '-t', String(round(total, 2)), '-ac', '2', '-ar', '48000', out]);
  log(`synthetic VO: ${path.relative(p.dir, out)} (${round(total, 1)}s tone, NOT speech) + timing.json (${t.words.length} words)`);
}

// ───────────────────────── dispatch
const NEEDS = {analyze: sub, validate: sub, build: sub, preview: sub, approve: arg3, cost: arg3, render: sub, assemble: sub, status: sub, 'synth-vo': sub, protect: arg3, collage: arg3};
async function main() {
  if (!cmd || cmd === 'help' || cmd === '--help') { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').replace(/^#!.*\n/, '').split('*/')[0].replace('/**', '').replace(/^ \* ?/gm, '')); return; }
  if (cmd === 'discover') return cmdDiscover();
  if (cmd === 'init') return cmdInit();
  if (cmd === 'collage' && sub === 'discover') return cmdCollage(null);
  if (!(cmd in NEEDS)) die(`unknown command "${cmd}" (try: help)`);
  const p = project(NEEDS[cmd]);
  switch (cmd) {
    case 'analyze': return cmdAnalyze(p);
    case 'validate': return validate(p);
    case 'build': return build(p);
    case 'preview': return cmdPreview(p);
    case 'approve': return cmdApprove(p);
    case 'cost': return cmdCost(p);
    case 'render': return cmdRender(p);
    case 'assemble': return cmdAssemble(p);
    case 'status': return cmdStatus(p);
    case 'synth-vo': return cmdSynthVo(p);
    case 'protect': return cmdProtect(p);
    case 'collage': return cmdCollage(p);
  }
}
main().catch((e) => { if (e instanceof DirectorError) { console.error('\x1b[1;31m[director] ERROR:\x1b[0m', e.message); process.exit(1); } console.error(e.stack ?? e); process.exit(1); });
