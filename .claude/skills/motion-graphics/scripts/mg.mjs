#!/usr/bin/env node
/**
 * motion-graphics CLI — one entry point for the whole workflow.
 *
 *   node mg.mjs init <slug> [--title "..."] [--format 16:9] [--theme editorial-dark]
 *   node mg.mjs analyze <project> [--wpm 150] [--force]     script.md -> draft storyboard + EDL
 *   node mg.mjs validate <project>                          schema, assets, timing checks
 *   node mg.mjs sheet <project>                             storyboard.md (human-readable)
 *   node mg.mjs preview <project> [--format f] [--video] [--scenes a,b]   stills + contact sheet (+ low-res mp4)
 *   node mg.mjs approve <project> [--note "..."]            record user approval (hash-locked)
 *   node mg.mjs render <project> [--formats 16:9,9:16] [--scenes a,b] [--full] [--alpha] [--scale 1]
 *   node mg.mjs assemble <project> [--format 16:9]          interleave B-roll + motion scenes via FFmpeg
 *   node mg.mjs sfx <project>                               synthesise local SFX kit
 *
 * Everything runs locally. Nothing here calls a paid API.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {execFileSync, spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const SKILL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENGINE = path.join(SKILL_DIR, 'engine');
const requireEngine = createRequire(path.join(ENGINE, 'package.json'));
const FORMATS = {'16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080]};

// ───────────────────────────────────────── helpers
const args = process.argv.slice(2);
const cmd = args[0];
const BOOL_FLAGS = new Set(['video', 'force', 'full', 'alpha', 'dry-run']);
const flag = (name, def) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return def;
  if (BOOL_FLAGS.has(name)) return true;
  const v = args[i + 1];
  return v === undefined || v.startsWith('--') ? def : v;
};
const positional = [];
for (let i = 1; i < args.length; i++) {
  if (args[i].startsWith('--')) { if (!BOOL_FLAGS.has(args[i].slice(2))) i++; continue; }
  positional.push(args[i]);
}
const log = (...m) => console.error('\x1b[1;36m[mg]\x1b[0m', ...m);
const die = (m) => { console.error('\x1b[1;31m[mg] ERROR:\x1b[0m', m); process.exit(1); };
const readJSON = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const writeJSON = (p, o) => { fs.mkdirSync(path.dirname(p), {recursive: true}); fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n'); };
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

function gitRoot() {
  try { return execFileSync('git', ['rev-parse', '--show-toplevel'], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}).trim(); } catch { return process.cwd(); }
}
const PROJECTS_DIR = process.env.MG_PROJECTS_DIR || path.join(gitRoot(), 'video-projects');

function projectDir(p) {
  if (!p) die('missing <project> (slug under video-projects/ or a path)');
  if (fs.existsSync(path.join(p, 'project.json')) || fs.existsSync(path.join(p, 'motion'))) return path.resolve(p);
  const d = path.join(PROJECTS_DIR, p);
  if (fs.existsSync(d)) return d;
  die(`project not found: ${p} (looked in ${PROJECTS_DIR})`);
}
const paths = (dir) => {
  const pj = fs.existsSync(path.join(dir, 'project.json')) ? readJSON(path.join(dir, 'project.json')) : {};
  const P = pj.paths ?? {};
  const motion = path.join(dir, P.motion ?? 'motion');
  return {
    dir, pj,
    motion,
    storyboard: path.join(motion, 'storyboard.json'),
    sheet: path.join(motion, 'storyboard.md'),
    previews: path.join(motion, 'previews'),
    renders: path.join(motion, 'renders'),
    approval: path.join(motion, 'APPROVED.json'),
    edl: path.join(dir, P.edit ?? 'edit', 'edl.json'),
    final: path.join(dir, P.edit ?? 'edit', 'final'),
    script: path.join(dir, pj.script ?? 'script.md'),
    sfx: path.join(dir, P.audio ?? 'audio', 'sfx'),
  };
};
const fmtTime = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

function knownSceneTypes() {
  const src = fs.readFileSync(path.join(ENGINE, 'src/scenes/registry.tsx'), 'utf8');
  const block = src.slice(src.indexOf('SCENES'));
  return [...block.matchAll(/^\s*'?([a-z-]+)'?:\s*[A-Z]\w+Scene,/gm)].map((m) => m[1]);
}
function sceneStarts(sb) {
  let c = 0;
  return sb.scenes.map((s, i) => {
    const tr = i === 0 || !s.transition || s.transition.type === 'none' ? 0 : s.transition.duration ?? 0.5;
    c -= tr; const st = c; c += s.duration; return st;
  });
}
const totalSeconds = (sb) => { const st = sceneStarts(sb); const l = sb.scenes.length - 1; return l < 0 ? 0 : st[l] + sb.scenes[l].duration; };

// ───────────────────────────────────────── init
function cmdInit() {
  const slug = positional[0] || die('usage: init <slug>');
  if (!/^[a-z0-9][a-z0-9-_]*$/i.test(slug)) die('slug must be letters, digits, - or _');
  const dir = path.join(PROJECTS_DIR, slug);
  const existed = fs.existsSync(dir);
  for (const d of ['assets/images', 'assets/cutouts', 'assets/textures', 'assets/logos', 'audio/vo', 'audio/sfx', 'audio/music', 'broll', 'data',
    'motion/previews', 'motion/renders', 'edit/final']) fs.mkdirSync(path.join(dir, d), {recursive: true});
  // project.json is shared with collage-broll-explainers: merge, never clobber.
  const pjPath = path.join(dir, 'project.json');
  const pj = fs.existsSync(pjPath) ? readJSON(pjPath) : {};
  pj.name ??= slug;
  pj.title ??= flag('title', slug);
  pj.formats ??= [flag('format', '16:9')];
  pj.fps ??= 30;
  pj.script ??= 'script.md';
  pj.paths = {assets: 'assets', broll: 'broll', audio: 'audio', data: 'data', motion: 'motion', edit: 'edit', ...(pj.paths ?? {})};
  pj.skills = {...(pj.skills ?? {}), 'motion-graphics': {storyboard: `${pj.paths.motion}/storyboard.json`, renders: `${pj.paths.motion}/renders`}};
  writeJSON(pjPath, pj);
  const P = paths(dir);
  if (!fs.existsSync(P.script)) fs.writeFileSync(P.script, `# ${pj.title}\n\nPaste the narration script here. Use '## ' headings for chapters.\n`);
  if (!fs.existsSync(P.storyboard)) {
    const tpl = readJSON(path.join(SKILL_DIR, 'templates/storyboard.template.json'));
    tpl.meta.title = pj.title; tpl.meta.format = pj.formats[0]; tpl.meta.theme = flag('theme', tpl.meta.theme);
    writeJSON(P.storyboard, tpl);
  }
  if (!fs.existsSync(P.edl)) writeJSON(P.edl, {format: pj.formats[0], fps: pj.fps, clips: []});
  const gi = path.join(dir, '.gitignore');
  if (!fs.existsSync(gi)) fs.writeFileSync(gi, '# heavy / regenerable outputs\nmotion/previews/**/*.mp4\nmotion/renders/\nedit/final/\nedit/.work/\naudio/sfx/*.wav\n');
  if (!fs.readdirSync(P.sfx).some((f) => f.endsWith('.wav'))) cmdSfx(dir);
  log(`${existed ? 'updated' : 'created'} project ${dir}`);
  console.log(dir);
}

function cmdSfx(dirArg) {
  const dir = dirArg ?? projectDir(positional[0]);
  const r = spawnSync('bash', [path.join(SKILL_DIR, 'scripts/make-sfx.sh'), paths(dir).sfx], {stdio: 'inherit'});
  if (r.status !== 0) die('SFX synthesis failed');
}

// ───────────────────────────────────────── analyze
function countryNames() {
  try {
    const topo = readJSON(requireEngine.resolve('world-atlas/countries-110m.json'));
    return topo.objects.countries.geometries.map((g) => g.properties.name).filter((n) => n && n.length > 3);
  } catch { return []; }
}
const EXTRA_PLACES = ['United States', 'USA', 'UK', 'Britain', 'Gulf', 'Middle East', 'Europe', 'Africa', 'Asia', 'Strait of Hormuz', 'Red Sea', 'Suez'];

function cmdAnalyze() {
  const dir = projectDir(positional[0]);
  const P = paths(dir);
  const src = positional[1] ? path.resolve(positional[1]) : P.script;
  if (!fs.existsSync(src)) die(`script not found: ${src}`);
  const text = fs.readFileSync(src, 'utf8');
  const wpm = Number(flag('wpm', 150));
  const places = [...countryNames(), ...EXTRA_PLACES];
  const placeRe = new RegExp(`\\b(${places.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'g');
  const numRe = /([$€£]?\s?\d[\d,.]*\s?(%|percent|million|billion|trillion|k|bn|m)?)/gi;
  const yearRe = /\b(1[89]\d{2}|20\d{2})\b/g;

  const scenes = [];
  const report = [];
  const edl = [];
  let chapter = 0;
  let sIdx = 0;
  const id = (t) => `s${String(++sIdx).padStart(2, '0')}-${t}`;
  const dur = (words) => Math.max(2.5, Math.round((words / (wpm / 60)) * 2) / 2 + 0.5);

  const title = (text.match(/^#\s+(.+)$/m) ?? [])[1];
  if (title) {
    const s = {id: id('title'), type: 'title', duration: 4, sfx: [{at: 0.25, src: 'impact', gain: 0.5}], props: {kicker: 'Analysis', title: title.trim(), subtitle: ''}, notes: 'auto: script H1'};
    scenes.push(s); edl.push({type: 'motion', scene: s.id});
  }
  const blocks = text.replace(/^#\s+.+$/m, '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  for (const b of blocks) {
    const h2 = b.match(/^##\s+(.+)$/m);
    if (h2) {
      chapter++;
      const s = {id: id('section'), type: 'section', duration: 3, transition: {type: 'wipe', duration: 0.5}, sfx: [{at: 0, src: 'whoosh', gain: 0.5}],
        props: {number: String(chapter).padStart(2, '0'), label: 'Chapter', title: h2[1].trim()}, notes: 'auto: H2 heading'};
      scenes.push(s); edl.push({type: 'motion', scene: s.id});
      const rest = b.replace(/^##\s+.+$/m, '').trim();
      if (!rest) continue;
    }
    const para = b.replace(/^##\s+.+$/m, '').trim();
    if (!para || para.startsWith('<!--')) continue;
    const words = para.split(/\s+/).length;
    const years = [...new Set(para.match(yearRe) ?? [])];
    const placesHit = [...new Set(para.match(placeRe) ?? [])];
    const nums = (para.match(numRe) ?? []).map((n) => n.trim().replace(/[,.;:]+$/, "")).filter((n) => !/^(1[89]\d{2}|20\d{2})$/.test(n) && /\d/.test(n));
    const quote = para.match(/["“]([^"”]{12,220})["”]/);
    const d = dur(words);
    let s;
    let reason;
    if (quote) {
      s = {type: 'quote', props: {text: quote[1], attribution: '', highlight: []}}; reason = 'direct quotation';
    } else if (years.length >= 2 && nums.length >= 2) {
      s = {type: 'line-chart', props: {title: '', series: [{name: 'TODO', points: years.sort().map((y, i) => [Number(y), parseFloat(String(nums[i] ?? nums[0]).replace(/[^\d.]/g, '')) || 0])}], source: 'TODO'}};
      reason = `values over time (${years.join(', ')})`;
    } else if (years.length >= 3) {
      s = {type: 'timeline', props: {title: '', events: years.sort().map((y) => ({date: y, label: 'TODO: event'}))}}; reason = `${years.length} dates`;
    } else if (nums.length >= 3) {
      s = {type: 'bar-chart', props: {title: '', data: nums.slice(0, 6).map((n) => ({label: 'TODO', value: parseFloat(n.replace(/[^\d.]/g, '')) || 0})), source: 'TODO'}};
      reason = `${nums.length} figures → comparison${placesHit.length ? ` (${placesHit.join(', ')})` : ''}`;
    } else if (placesHit.length) {
      s = {type: 'map', props: {title: '', from: {center: [15, 25], zoom: 1}, to: {focus: placesHit.slice(0, 4)}, highlight: placesHit.slice(0, 4).map((c) => ({country: c})), dimOthers: true}};
      reason = `places: ${placesHit.join(', ')}`;
    } else if (nums.length >= 1) {
      const n = nums[0];
      s = {type: 'stat', props: {label: 'TODO', value: parseFloat(n.replace(/[^\d.]/g, '')) || 0, suffix: /%|percent/i.test(n) ? '%' : '', caption: '', source: 'TODO'}};
      reason = `key figure ${n}`;
    } else if (/\b(because|leads? to|result(s|ed)? in|therefore|which means|causes?)\b/i.test(para)) {
      s = {type: 'diagram', props: {title: '', nodes: [{id: 'a', label: 'Cause', x: 0.28, y: 0.55}, {id: 'b', label: 'Effect', x: 0.72, y: 0.55}], edges: [{from: 'a', to: 'b'}]}};
      reason = 'causal language';
    } else {
      // Narrative / descriptive line: leave for B-roll (collage-broll-explainers) unless short and punchy.
      if (words <= 14) {
        s = {type: 'kinetic', props: {text: para.replace(/\s+/g, ' '), style: 'rise'}}; reason = 'short punchy line';
      } else {
        edl.push({type: 'broll', src: 'broll/TODO.mp4', duration: d, vo: para.slice(0, 160), notes: 'narrative → B-roll / collage'});
        report.push({kind: 'broll', seconds: d, text: para.slice(0, 90)});
        continue;
      }
    }
    const scene = {id: id(s.type), type: s.type, duration: d, transition: {type: 'fade', duration: 0.4}, vo: para, notes: `auto: ${reason}`, props: s.props};
    scenes.push(scene); edl.push({type: 'motion', scene: scene.id});
    report.push({kind: s.type, seconds: d, text: para.slice(0, 90), reason});
  }
  const out = path.join(P.motion, 'storyboard.draft.json');
  const pj = P.pj;
  const draft = {meta: {title: title ?? pj.title ?? 'Untitled', fps: pj.fps ?? 30, format: pj.formats?.[0] ?? '16:9', theme: 'editorial-dark'}, scenes};
  writeJSON(out, draft);
  const edlOut = path.join(path.dirname(P.edl), 'edl.draft.json');
  writeJSON(edlOut, {format: draft.meta.format, fps: draft.meta.fps, clips: edl});
  if (flag('force', false) || !fs.existsSync(P.storyboard) || readJSON(P.storyboard).scenes.every((s) => s.id?.startsWith('example-'))) {
    writeJSON(P.storyboard, draft); log('storyboard.json written from draft');
  } else log('storyboard.json kept (use --force to replace); draft at', out);
  console.log('\nSegment plan (motion graphics vs B-roll):');
  for (const r of report) console.log(`  ${r.kind.padEnd(10)} ${String(r.seconds).padStart(5)}s  ${r.reason ? `[${r.reason}] ` : ''}${r.text}`);
  console.log(`\n${scenes.length} motion scenes, ${edl.filter((e) => e.type === 'broll').length} B-roll slots. Draft: ${out}\nEDL draft: ${edlOut}`);
  console.log('Next: fill every TODO with real data/labels, then `validate`, `sheet`, `preview`.');
}

// ───────────────────────────────────────── validate
function validate(dir, {quiet = false} = {}) {
  const P = paths(dir);
  if (!fs.existsSync(P.storyboard)) die(`no storyboard at ${P.storyboard}`);
  let sb;
  try { sb = readJSON(P.storyboard); } catch (e) { die(`storyboard.json is not valid JSON: ${e.message}`); }
  const types = knownSceneTypes();
  const errors = [];
  const warns = [];
  if (!sb.meta) errors.push('missing meta');
  if (sb.meta?.format && !FORMATS[sb.meta.format]) errors.push(`meta.format must be one of ${Object.keys(FORMATS).join(', ')}`);
  if (!sb.scenes?.length) errors.push('no scenes');
  const ids = new Set();
  const assetRefs = [];
  if (sb.meta?.voiceover) assetRefs.push(['meta.voiceover', sb.meta.voiceover]);
  if (sb.meta?.music?.src) assetRefs.push(['meta.music', sb.meta.music.src]);
  (sb.scenes ?? []).forEach((s, i) => {
    const w = `scene ${i + 1} (${s.id})`;
    if (!s.id) errors.push(`scene ${i + 1}: missing id`);
    if (ids.has(s.id)) errors.push(`${w}: duplicate id`);
    ids.add(s.id);
    if (!types.includes(s.type)) errors.push(`${w}: unknown type "${s.type}". Known: ${types.join(', ')}`);
    if (!(s.duration > 0)) errors.push(`${w}: duration must be > 0`);
    const tr = i === 0 || !s.transition || s.transition.type === 'none' ? 0 : s.transition.duration ?? 0.5;
    if (i > 0 && tr >= Math.min(s.duration, sb.scenes[i - 1].duration)) errors.push(`${w}: transition ${tr}s too long for neighbouring scenes`);
    if (s.vo) {
      const need = s.vo.split(/\s+/).length / 2.5;
      if (need > s.duration + 0.25) warns.push(`${w}: VO (~${need.toFixed(1)}s at 150 wpm) longer than scene (${s.duration}s)`);
    }
    const json = JSON.stringify(s.props ?? {});
    if (/TODO/.test(json)) warns.push(`${w}: contains TODO placeholders`);
    (s.sfx ?? []).forEach((c) => {
      const f = c.src.includes('/') || c.src.includes('.') ? c.src : `audio/sfx/${c.src}.wav`;
      assetRefs.push([`${w} sfx`, f]);
      if (c.at > s.duration) warns.push(`${w}: sfx at ${c.at}s is after scene end`);
    });
    (s.props?.layers ?? []).forEach((l) => l.src && assetRefs.push([`${w} layer`, l.src]));
    if (s.type === 'title') {
      const lines = Array.isArray(s.props?.title) ? s.props.title : String(s.props?.title ?? '').split('\n');
      if (lines.some((l) => l.length > 26)) warns.push(`${w}: title line > 26 chars may wrap; split with \\n`);
    }
    if (s.type === 'kinetic' && (s.props?.text ?? '').split(/\s+/).length > 18) warns.push(`${w}: kinetic text > 18 words — split into two scenes`);
  });
  for (const [where, f] of assetRefs) if (!fs.existsSync(path.join(dir, f))) errors.push(`${where}: missing file ${f} (paths are relative to the project folder)`);
  if (!quiet || errors.length) {
    for (const e of errors) console.error('  \x1b[31m✘\x1b[0m', e);
    for (const e of warns) console.error('  \x1b[33m!\x1b[0m', e);
  }
  if (errors.length) die(`${errors.length} error(s) in ${P.storyboard}`);
  if (!quiet) log(`storyboard OK: ${sb.scenes.length} scenes, ${totalSeconds(sb).toFixed(1)}s, ${warns.length} warning(s)`);
  return sb;
}
const cmdValidate = () => validate(projectDir(positional[0]));

// ───────────────────────────────────────── sheet
function summarize(s) {
  const p = s.props ?? {};
  switch (s.type) {
    case 'title': return `${p.kicker ? `[${p.kicker}] ` : ''}${String(p.title).replace(/\n/g, ' / ')}${p.subtitle ? ` — ${p.subtitle}` : ''}`;
    case 'section': return `${p.number} ${p.title}`;
    case 'kinetic': return p.text ?? (p.words ?? []).map((w) => w.text).join(' ');
    case 'stat': return `${p.prefix ?? ''}${p.value}${p.suffix ?? ''} — ${p.label ?? ''}`;
    case 'bar-chart': return `${p.title ?? ''}: ${(p.data ?? []).map((d) => `${d.label} ${d.value}`).join(', ')}`;
    case 'line-chart': return `${p.title ?? ''} (${(p.series ?? []).map((x) => x.name).join(', ')})`;
    case 'map': return `${p.title ?? ''} → ${(p.highlight ?? []).map((h) => h.country).join(', ')}${p.arrows?.length ? `, ${p.arrows.length} arrows` : ''}`;
    case 'timeline': return `${p.title ?? ''}: ${(p.events ?? []).map((e) => e.date).join(' → ')}`;
    case 'diagram': return `${p.title ?? ''}: ${(p.nodes ?? []).map((n) => n.label).join(' / ')}`;
    case 'collage': return `${(p.layers ?? []).length} cut-outs${p.headline ? ` + headline "${p.headline}"` : ''}`;
    case 'quote': return `“${p.text}” — ${p.attribution ?? ''}`;
    case 'document': return `${p.header ?? 'document'}; highlights: ${(p.highlights ?? []).map((h) => h.text).join(' | ')}`;
    case 'lower-third': return `${p.name} — ${p.role}`;
    default: return '';
  }
}
function cmdSheet(dirArg) {
  const dir = dirArg ?? projectDir(positional[0]);
  const P = paths(dir);
  const sb = validate(dir, {quiet: true});
  const st = sceneStarts(sb);
  const fmt = sb.meta.format ?? '16:9';
  const rows = sb.scenes.map((s, i) => {
    const still = `previews/${fmt.replace(':', 'x')}/${s.id}.jpg`;
    const img = fs.existsSync(path.join(P.motion, still)) ? `![](${still})` : '';
    const sfx = (s.sfx ?? []).map((c) => `${c.src}@${c.at}s`).join(', ');
    const tr = i === 0 ? '—' : s.transition?.type ?? 'cut';
    const esc = (x) => String(x ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
    return `| ${i + 1} | \`${s.id}\` | ${fmtTime(st[i])} | ${s.duration}s | ${s.type} | ${tr} | ${esc(summarize(s))} | ${esc(s.vo)} | ${sfx} | ${img} |`;
  });
  const md = `# Storyboard — ${sb.meta.title}\n\nFormat **${fmt}** · ${sb.meta.fps ?? 30} fps · theme \`${sb.meta.theme ?? 'editorial-dark'}\` · total **${totalSeconds(sb).toFixed(1)}s** · ${sb.scenes.length} scenes\n\n` +
    `| # | id | start | dur | type | in | on screen | voiceover | sfx | preview |\n|---|---|---|---|---|---|---|---|---|---|\n${rows.join('\n')}\n\n` +
    `Edit \`storyboard.json\` to change any text, timing or transition, then re-run preview.\n`;
  fs.writeFileSync(P.sheet, md);
  log(`sheet written: ${P.sheet}`);
}

// ───────────────────────────────────────── remotion plumbing
async function remotion() {
  const {bundle} = requireEngine('@remotion/bundler');
  const R = requireEngine('@remotion/renderer');
  return {bundle, ...R};
}
function browserExecutable() {
  for (const c of [process.env.MG_BROWSER, '/opt/pw-browsers/chromium_headless_shell']) if (c && fs.existsSync(c)) return c;
  return null;
}
async function prepare(dir) {
  if (!fs.existsSync(path.join(ENGINE, 'node_modules/remotion'))) die(`engine not installed: bash ${SKILL_DIR}/scripts/setup.sh`);
  const R = await remotion();
  log('bundling engine (public dir = project folder)…');
  const serveUrl = await R.bundle({entryPoint: path.join(ENGINE, 'src/index.ts'), publicDir: dir, outDir: path.join(os.tmpdir(), `mg-bundle-${sha(dir)}`)});
  const exe = browserExecutable();
  const chromiumOptions = {gl: 'swangle'};
  const browser = await R.openBrowser('chrome', {browserExecutable: exe, chromiumOptions, logLevel: 'error'});
  return {R, serveUrl, exe, chromiumOptions, browser};
}
const formatsArg = (sb, def) => String(flag('formats', flag('format', def ?? sb.meta.format ?? '16:9'))).split(',').map((f) => f.trim());
const scenesArg = (sb) => { const s = flag('scenes'); return s ? String(s).split(',').map((x) => x.trim()) : sb.scenes.map((x) => x.id); };

// ───────────────────────────────────────── preview
async function cmdPreview() {
  const dir = projectDir(positional[0]);
  const P = paths(dir);
  const sb = validate(dir);
  const formats = formatsArg(sb);
  const ids = scenesArg(sb);
  const {R, serveUrl, exe, chromiumOptions, browser} = await prepare(dir);
  try {
    for (const format of formats) {
      if (!FORMATS[format]) die(`unknown format ${format}`);
      const outDir = path.join(P.previews, format.replace(':', 'x'));
      fs.mkdirSync(outDir, {recursive: true});
      const inputProps = {storyboard: sb, format};
      const comp = await R.selectComposition({serveUrl, id: 'Storyboard', inputProps, browserExecutable: exe, chromiumOptions, puppeteerInstance: browser, logLevel: 'error'});
      const st = sceneStarts(sb);
      const fps = comp.fps;
      const stills = [];
      for (const id of ids) {
        const i = sb.scenes.findIndex((s) => s.id === id);
        if (i < 0) die(`unknown scene ${id}`);
        const s = sb.scenes[i];
        const at = s.previewAt ?? Math.min(s.duration - 0.6, Math.max(1.2, s.duration * 0.7));
        const frame = Math.min(comp.durationInFrames - 1, Math.round((st[i] + at) * fps));
        const output = path.join(outDir, `${id}.jpg`);
        await R.renderStill({composition: comp, serveUrl, inputProps, frame, output, imageFormat: 'jpeg', jpegQuality: 85, scale: 0.5,
          browserExecutable: exe, chromiumOptions, puppeteerInstance: browser, overwrite: true, logLevel: 'error'});
        stills.push(output);
        log(`still ${format} ${id} @${at.toFixed(1)}s`);
      }
      // contact sheet with labels
      const [w, h] = FORMATS[format].map((x) => x / 4);
      const cols = format === '9:16' ? 6 : 4;
      const list = stills.map((f) => `-i "${f}"`).join(' ');
      const filters = stills.map((f, k) => `[${k}]scale=${w}:${h},drawtext=text='${k + 1} ${path.basename(f, '.jpg').replace(/[:']/g, '')}':x=8:y=8:fontsize=${Math.round(Math.min(w, h) / 12)}:fontcolor=white:box=1:boxcolor=black@0.6[v${k}]`).join(';');
      const rows = Math.ceil(stills.length / cols);
      const layout = stills.map((_, k) => `${(k % cols) * w}_${Math.floor(k / cols) * h}`).join('|');
      const sheetOut = path.join(outDir, 'contact-sheet.jpg');
      const stack = stills.length === 1 ? `[v0]copy[out]` : `${stills.map((_, k) => `[v${k}]`).join('')}xstack=inputs=${stills.length}:layout=${layout}:fill=black[out]`;
      execFileSync('bash', ['-c', `ffmpeg -hide_banner -loglevel error -y ${list} -filter_complex "${filters};${stack}" -map "[out]" -frames:v 1 -q:v 3 "${sheetOut}"`]);
      log(`contact sheet: ${sheetOut} (${rows}x${cols})`);
      if (flag('video', false)) {
        const out = path.join(outDir, 'preview.mp4');
        log('rendering low-res preview video (50% scale, fast preset)…');
        let last = -1;
        await R.renderMedia({composition: comp, serveUrl, codec: 'h264', outputLocation: out, inputProps, scale: 0.5, crf: 28, x264Preset: 'veryfast',
          imageFormat: 'jpeg', jpegQuality: 70, concurrency: os.cpus().length, browserExecutable: exe, chromiumOptions, puppeteerInstance: browser, overwrite: true,
          logLevel: 'error', onProgress: ({progress}) => { const p = Math.floor(progress * 10); if (p !== last) { last = p; log(`preview ${p * 10}%`); } }});
        log(`preview video: ${out}`);
      }
    }
  } finally { await browser.close({silent: true}); }
  cmdSheet(dir);
  console.log('\nPREVIEW READY. Show the contact sheet / preview to the user and WAIT for approval before `render`.');
}

// ───────────────────────────────────────── approve
function cmdApprove() {
  const dir = projectDir(positional[0]);
  const P = paths(dir);
  validate(dir, {quiet: true});
  const hash = sha(fs.readFileSync(P.storyboard));
  writeJSON(P.approval, {approvedAt: new Date().toISOString(), storyboardHash: hash, note: flag('note', '')});
  log(`approval recorded for storyboard ${hash}. Any later edit to storyboard.json requires re-approval.`);
}
function checkApproval(P) {
  if (!fs.existsSync(P.approval)) die('storyboard not approved. Generate a preview, get the user\'s explicit approval, then run `approve`.');
  const a = readJSON(P.approval);
  const now = sha(fs.readFileSync(P.storyboard));
  if (a.storyboardHash !== now) die(`storyboard changed since approval (${a.storyboardHash} → ${now}). Re-preview and re-approve.`);
}

// ───────────────────────────────────────── render
async function cmdRender() {
  const dir = projectDir(positional[0]);
  const P = paths(dir);
  const sb = validate(dir);
  if (!flag('dry-run', false)) checkApproval(P);
  const formats = formatsArg(sb, (P.pj.formats ?? []).join(',') || undefined);
  const full = !!flag('full', false);
  // --full alone renders only the whole sequence; add --scenes to also export individual clips
  const ids = full && !flag('scenes') ? [] : scenesArg(sb);
  const alpha = !!flag('alpha', false);
  const scale = Number(flag('scale', 1));
  const conc = Number(flag('concurrency', os.cpus().length));
  if (flag('dry-run', false)) { console.log({formats, ids, alpha, full, scale}); return; }
  const {R, serveUrl, exe, chromiumOptions, browser} = await prepare(dir);
  const manifest = {project: P.pj.name ?? path.basename(dir), renderedAt: new Date().toISOString(), storyboardHash: sha(fs.readFileSync(P.storyboard)), outputs: []};
  try {
    for (const format of formats) {
      const outDir = path.join(P.renders, format.replace(':', 'x'));
      fs.mkdirSync(outDir, {recursive: true});
      const jobs = [...(full ? [{id: null}] : []), ...ids.map((id) => ({id}))];
      for (const job of jobs) {
        const inputProps = {storyboard: sb, format, alpha, ...(job.id ? {sceneId: job.id} : {})};
        const comp = await R.selectComposition({serveUrl, id: job.id ? 'Scene' : 'Storyboard', inputProps, browserExecutable: exe, chromiumOptions, puppeteerInstance: browser, logLevel: 'error'});
        const name = job.id ?? 'full';
        const ext = alpha ? 'mov' : 'mp4';
        const out = path.join(outDir, `${name}.${ext}`);
        const t0 = Date.now();
        let last = -1;
        await R.renderMedia({composition: comp, serveUrl, inputProps, outputLocation: out, scale, concurrency: conc,
          ...(alpha ? {codec: 'prores', proResProfile: '4444', pixelFormat: 'yuva444p10le', imageFormat: 'png'} : {codec: 'h264', crf: 18, x264Preset: 'medium', pixelFormat: 'yuv420p', imageFormat: 'jpeg', jpegQuality: 92}),
          audioCodec: alpha ? 'pcm-16' : 'aac', enforceAudioTrack: true, colorSpace: 'bt709', browserExecutable: exe, chromiumOptions, puppeteerInstance: browser, overwrite: true, logLevel: 'error',
          onProgress: ({progress}) => { const p = Math.floor(progress * 4); if (p !== last) { last = p; log(`${format} ${name} ${p * 25}%`); } }});
        manifest.outputs.push({format, scene: job.id, file: path.relative(dir, out), width: comp.width * scale, height: comp.height * scale, fps: comp.fps,
          seconds: comp.durationInFrames / comp.fps, alpha, renderSeconds: Math.round((Date.now() - t0) / 1000)});
        log(`✔ ${path.relative(dir, out)} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
      }
    }
  } finally { await browser.close({silent: true}); }
  const mPath = path.join(P.renders, 'manifest.json');
  const prev = fs.existsSync(mPath) ? readJSON(mPath) : {outputs: []};
  const keep = prev.outputs.filter((o) => !manifest.outputs.some((n) => n.file === o.file));
  writeJSON(mPath, {...manifest, outputs: [...keep, ...manifest.outputs]});
  log(`manifest: ${mPath}`);
}

// ───────────────────────────────────────── assemble
function probe(f) {
  const j = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type', '-of', 'json', f], {encoding: 'utf8'}));
  return {duration: parseFloat(j.format.duration), hasAudio: j.streams.some((s) => s.codec_type === 'audio')};
}
function cmdAssemble() {
  const dir = projectDir(positional[0]);
  const P = paths(dir);
  const edlPath = flag('edl') ? path.resolve(flag('edl')) : P.edl;
  if (!fs.existsSync(edlPath)) die(`no EDL at ${edlPath}`);
  const edl = readJSON(edlPath);
  const format = flag('format', edl.format ?? '16:9');
  const fps = edl.fps ?? 30;
  const [W, H] = FORMATS[format] ?? die(`bad format ${format}`);
  const work = path.join(path.dirname(P.edl), '.work', format.replace(':', 'x'));
  fs.mkdirSync(work, {recursive: true});
  fs.mkdirSync(P.final, {recursive: true});
  const parts = [];
  edl.clips.forEach((c, i) => {
    let src;
    if (c.type === 'motion') {
      src = path.join(P.renders, format.replace(':', 'x'), `${c.scene}.mp4`);
      if (!fs.existsSync(src)) die(`motion scene not rendered: ${path.relative(dir, src)} — run render --scenes ${c.scene} --formats ${format}`);
    } else {
      src = path.join(dir, c.src);
      if (!fs.existsSync(src)) die(`B-roll clip missing: ${c.src}`);
    }
    const info = probe(src);
    const inT = c.in ?? 0;
    const len = c.duration ?? (c.out ? c.out - inT : info.duration - inT);
    const out = path.join(work, `${String(i).padStart(3, '0')}.mp4`);
    // Normalise every clip: same size (cover-crop), fps, pixel format, stereo AAC 48k (silence if none).
    const vf = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${fps},setsar=1,format=yuv420p` +
      (c.fadeIn ? `,fade=t=in:d=${c.fadeIn}` : '') + (c.fadeOut ? `,fade=t=out:st=${Math.max(0, len - c.fadeOut)}:d=${c.fadeOut}` : '');
    const overlay = c.overlay ? path.join(P.renders, format.replace(':', 'x'), `${c.overlay.scene}.mov`) : null;
    if (overlay && !fs.existsSync(overlay)) die(`overlay not rendered with --alpha: ${path.relative(dir, overlay)}`);
    const a = ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(inT), '-t', String(len), '-i', src];
    if (!info.hasAudio) a.push('-f', 'lavfi', '-t', String(len), '-i', 'anullsrc=r=48000:cl=stereo');
    if (overlay) a.push('-itsoffset', String(c.overlay.at ?? 0), '-i', overlay);
    const audioIdx = info.hasAudio ? 0 : 1;
    const ovIdx = info.hasAudio ? 1 : 2;
    const fc = overlay
      ? `[0:v]${vf}[base];[${ovIdx}:v]scale=${W}:${H},format=yuva444p10le[ov];[base][ov]overlay=0:0:eof_action=pass:format=auto,format=yuv420p[v]`
      : `[0:v]${vf}[v]`;
    a.push('-filter_complex', `${fc};[${audioIdx}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${c.gain ?? 1}[a]`, '-map', '[v]', '-map', '[a]',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-c:a', 'aac', '-b:a', '192k', '-t', String(len), out);
    execFileSync('ffmpeg', a, {stdio: 'inherit'});
    parts.push(out);
    log(`clip ${i + 1}/${edl.clips.length}: ${c.type} ${c.scene ?? c.src} (${len.toFixed(2)}s)`);
  });
  const listFile = path.join(work, 'concat.txt');
  fs.writeFileSync(listFile, parts.map((p) => `file '${p}'`).join('\n'));
  const name = `${(P.pj.name ?? 'project')}_${format.replace(':', 'x')}.mp4`;
  const finalOut = path.join(P.final, name);
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', '-movflags', '+faststart', finalOut], {stdio: 'inherit'});
  const info = probe(finalOut);
  log(`✔ assembled ${path.relative(dir, finalOut)} (${info.duration.toFixed(2)}s)`);
}

// ───────────────────────────────────────── main
const COMMANDS = {init: cmdInit, analyze: cmdAnalyze, validate: cmdValidate, sheet: () => cmdSheet(), preview: cmdPreview, approve: cmdApprove,
  render: cmdRender, assemble: cmdAssemble, sfx: () => cmdSfx()};
if (!COMMANDS[cmd]) {
  console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').replace(/^#!.*\n/, '').split('*/')[0].replace('/**', '').replace(/^ \* ?/gm, ''));
  process.exit(cmd ? 1 : 0);
}
Promise.resolve(COMMANDS[cmd]()).catch((e) => die(e.stack ?? e.message));
