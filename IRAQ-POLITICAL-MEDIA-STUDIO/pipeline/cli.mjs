#!/usr/bin/env node
/**
 * ipms: IRAQ-POLITICAL-MEDIA-STUDIO command line. Run from anywhere: `node pipeline/cli.mjs <command>` or `npm run ipms -- <command>`.
 * Local only: no command calls a paid API or spends credits.
 */
import fs from 'node:fs';
import path from 'node:path';
import {parseArgs, projectDir, projectFiles, readJSON, writeJSON, exists, log, warn, fail, StudioError, STUDIO, PROJECTS_DIR, slugify, today, fileSha, run} from './lib/util.mjs';
import {validateReel, resolveReel, loadReel, loadFactcheck, readText, SCENE_TYPES} from './lib/schema.mjs';
import {factcheckReport, setClaim} from './lib/factcheck.mjs';
import {approve, approvalStatus, requiredStages, STAGES} from './lib/approvals.mjs';
import {brandIssues, categoryOf, exportMetadata, loadBrand, loadCategories} from './lib/brand.mjs';
import {buildCaptions, toSrt} from './lib/captions.mjs';
import {layout} from '../shared/timeline.mjs';
import * as FF from './lib/ffmpeg.mjs';
import * as CAL from './lib/calendar.mjs';
import * as LIB from './lib/library.mjs';
import * as SK from './lib/skills.mjs';
import {isCustom, virtualReel, validateCustom, customLayout} from './lib/custom.mjs';
import {bridgeMotionGraphics} from './lib/bridges/motion-graphics.mjs';
import {bridgeDirector} from './lib/bridges/director.mjs';
import {collageBriefs, ingestClip} from './lib/bridges/collage.mjs';

const HELP = `ipms: Iraq Political Media Studio

Projects
  new <slug> --category <c> [--format <f>] [--template <id>] [--title "…"] [--author "…"] [--calendar <entry-id>]
  list                                                             project library with gate status
  status <slug>                                                    gates, timeline, B-roll slots, outputs
  validate <slug> [--final]                                        schema, Arabic copy lint, data refs, claims, assets
  factcheck <slug> [--set <cN> --status verified --by "…" --source <sN> --text "…"]
  approve <slug> --stage script|factcheck|storyboard|legal --by "<person>" [--note "…"]   (legal: investigations)

Production
  preview <slug> [--guides] [--scenes a,b] [--scale 0.5]           stills per scene + contact sheet (previews/)
  render <slug> [--final] [--scale 0.5] [--scene <id>]             Remotion -> renders/reel.mp4 (draft or gated final)
  assemble <slug> [--draft]                                        FFmpeg: edit/edl.studio.json -> edit/final/master.mp4 (draft masters are never exportable)
  export <slug> --preset <id>|all [--allow-synthetic]              platform files + SRT + cover -> exports/
  export <slug> --review [--preset <id>|all]                       DRAFT-watermarked platform files for review -> exports/review/
  captions <slug>                                                  exports/<slug>.ar.srt

Planning & library
  calendar list|plan|assign|add|status|link|balance|new-project …
  brand                                                            production identity + placeholder check
  library add <file> --kind … --licence … [--credit …] | search [q] | use <asset-id> <slug> | projects
  templates                                                        list reel and scene templates

Skills (read-only integration)
  skills                                                           where each skill lives (paths, branches, snapshots)
  skills mount <name> [--ref <git-ref>]                            read-only git-archive snapshot into .cache/skills/
  skills env                                                       env vars to run the skills' own CLIs on studio projects
  bridge mg <slug>                                                 reel.json -> motion-graphics storyboard.json + EDL
  bridge director <slug>                                           -> director style.json, config (collage BLOCKED), script
  collage brief <slug>                                             Gate-1 packet for collage-broll-explainers (no generation)
  collage ingest <slug> --scene <id> --clip <file> --provenance <p> --note "…" [--credit …]
`;

const BOOLS = ['final', 'guides', 'allow-synthetic', 'json', 'force', 'keep', 'draft', 'rotation', 'review'];

function printIssues({errors = [], warnings = []}) {
  for (const w of warnings) warn(w);
  for (const e of errors) console.error('\x1b[1;31m  ✗\x1b[0m', e);
}

function prepared(dir, {final = false} = {}) {
  const F = projectFiles(dir);
  const raw = loadReel(dir);
  const fc = loadFactcheck(dir);
  const v = validateReel(raw, dir, {mode: final ? 'final' : 'draft', factcheck: fc});
  if (v.errors.length) { printIssues(v); fail(`${v.errors.length} validation error(s): fix reel.json`); }
  const reel = resolveReel(raw, dir);
  // Draft renders: drop missing B-roll sources so the PENDING slate shows instead of a crash.
  if (!final) for (const s of reel.scenes) if (s.type === 'broll' && s.props?.src && !exists(path.join(dir, s.props.src))) delete s.props.src;
  const timing = exists(F.voTiming) ? readJSON(F.voTiming) : null;
  const captions = buildCaptions(reel, {timing});
  return {F, reel, fc, v, captions};
}

function gateCheck(dir, reel, script, fc) {
  const problems = [];
  const fr = factcheckReport({script, reel, log: fc});
  if (!fr.ok) problems.push(...fr.errors.map((e) => `factcheck: ${e}`));
  const st = approvalStatus(dir);
  if (!reel.meta?.synthetic) for (const b of brandIssues()) problems.push(`brand: ${b}`);
  for (const s of requiredStages(reel)) if (st[s] !== 'current') problems.push(`approval "${s}" is ${st[s]}: run \`ipms approve <slug> --stage ${s} --by "<name>"\` after review`);
  return problems;
}

// ───────────────────────────── commands
const C = {};

/** reel.json, or the virtual reel of a custom-composition project (copy read from its scene file). */
const reelOf = (dir) => (isCustom(dir) ? virtualReel(dir) : loadReel(dir));
const layoutOf = (dir, reel) => (isCustom(dir) ? customLayout(reel) : layout(reel.scenes, reel.meta.fps ?? 30));
const validateAny = (dir, opts) => (isCustom(dir) ? validateCustom(dir, opts) : validateReel(loadReel(dir), dir, opts));
function refuseCustom(dir, what) {
  if (!isCustom(dir)) return;
  const pj = readJSON(path.join(dir, 'project.json'));
  fail(`${path.basename(dir)} is a custom-composition project (${pj.composition}): \`ipms ${what}\` is not wired for it yet (use \`ipms preview\` / \`ipms render\`; gates validate/factcheck/approve/status apply).`);
}

C.templates = () => {
  for (const f of fs.readdirSync(path.join(STUDIO, 'templates', 'reels')).sort()) {
    const t = readJSON(path.join(STUDIO, 'templates', 'reels', f));
    const tl = layout(t.scenes, 30);
    console.log(`${t._template.id.padEnd(20)} ${tl.seconds.toFixed(1).padStart(5)}s  ${t.scenes.length} scenes  ${t._template.description}`);
  }
  console.log(`\nscene snippets (templates/scenes): ${Object.keys(SCENE_TYPES).join(', ')}`);
};

C.new = ({pos, flags}) => {
  const slug = pos[0] ?? fail('new <slug> --template <id>');
  if (slug !== slugify(slug)) fail(`slug must be lowercase latin a-z0-9- (got "${slug}", try "${slugify(slug)}")`);
  const dir = path.join(PROJECTS_DIR(), slug);
  if (exists(dir)) fail(`project exists: ${dir}`);
  let entry = null;
  if (flags.calendar) entry = CAL.loadCalendar().entries.find((e) => e.id === flags.calendar) ?? fail(`no calendar entry ${flags.calendar}`);
  const CATS = loadCategories();
  const category = flags.category ?? entry?.category ?? null;
  const format = flags.format ?? entry?.format ?? null;
  if (category && !CATS.categories[category]) fail(`--category must be one of ${Object.keys(CATS.categories).join(', ')}`);
  if (format && !CATS.formats[format]) fail(`--format must be one of ${Object.keys(CATS.formats).join(', ')}`);
  if (format && category && !CATS.formats[format].allowedIn.includes(category)) fail(`format ${format} is not allowed in category ${category} (allowed: ${CATS.formats[format].allowedIn.join(', ')})`);
  const tplId = flags.template ?? entry?.template ?? (format ? CATS.formats[format]?.template : category ? CATS.categories[category].defaultTemplate : null) ?? fail('--category (or --template) required (see `ipms templates`)');
  const tplPath = path.join(STUDIO, 'templates', 'reels', `${tplId}.json`);
  if (!exists(tplPath)) fail(`unknown template ${tplId}`);
  const tpl = readJSON(tplPath);
  delete tpl._template;
  const title = flags.title ?? entry?.title ?? 'TODO';
  tpl.meta = {...tpl.meta, title, slug, ...(category ? {category} : {}), ...(format ? {format} : category ? {format: undefined} : {})};
  if (tpl.meta.format === undefined) delete tpl.meta.format;
  if (flags.author) tpl.meta.author = flags.author;
  if (tpl.meta.category === 'opinion' && !tpl.meta.author) tpl.meta.author = 'TODO';
  for (const d of ['data', 'sources', 'assets/cutouts', 'broll', 'audio/vo', 'audio/music', 'audio/sfx', 'edit', 'collage']) {
    fs.mkdirSync(path.join(dir, d), {recursive: true});
    fs.writeFileSync(path.join(dir, d, '.gitkeep'), '');
  }
  writeJSON(path.join(dir, 'reel.json'), tpl);
  writeJSON(path.join(dir, 'project.json'), {name: slug, title, studio: 'IRAQ-POLITICAL-MEDIA-STUDIO', template: tplId, formats: ['9:16'], fps: 30, script: 'script.md', synthetic: false,
    calendarEntry: entry?.id ?? null, created: today(), paths: {assets: 'assets', broll: 'broll', audio: 'audio', data: 'data', motion: 'motion', edit: 'edit'}});
  const sections = tpl.scenes.map((s) => `## ${s.id}\nTODO: narration for this beat${s.claim ? ` [[${[].concat(s.claim).join(']] [[')}]]` : ''}\n`).join('\n');
  fs.writeFileSync(path.join(dir, 'script.md'), `# ${title}\n\n${sections}`);
  const claims = [...new Set(tpl.scenes.flatMap((s) => (s.claim ? [].concat(s.claim) : [])))];
  writeJSON(path.join(dir, 'factcheck.json'), {claims: Object.fromEntries(claims.map((c) => [c, {text: 'TODO', status: 'unverified', sources: []}])), sources: {}, replies: []});
  if (entry) CAL.linkProject(entry.id, slug);
  log(`created ${dir} from ${tplId}`);
  console.log(dir);
};

function statusOf(dir) {
  const F = projectFiles(dir);
  const reel = reelOf(dir);
  const all = approvalStatus(dir);
  const st = Object.fromEntries(requiredStages(reel).map((k) => [k, all[k]]));
  const fr = factcheckReport({script: readText(F.script), reel, log: loadFactcheck(dir)});
  const pending = reel.scenes.filter((s) => s.type === 'broll' && !(s.props?.src && exists(path.join(dir, s.props.src)))).length;
  return {seconds: +layoutOf(dir, reel).seconds.toFixed(1), approvals: st, factcheck: fr.ok ? 'ok' : `${fr.errors.length} issue(s)`, pendingBroll: pending,
    master: exists(path.join(F.final, 'master.mp4')), exports: exists(F.exports) ? fs.readdirSync(F.exports).filter((f) => f.endsWith('.mp4')).length : 0};
}

C.list = () => {
  const rows = LIB.projectIndex(statusOf);
  if (!rows.length) return console.log('(no projects)');
  for (const r of rows) console.log(`${r.slug.padEnd(30)} ${String(r.seconds).padStart(5)}s  ${(r.category ?? '-').padEnd(13)} ${(r.template ?? '').padEnd(18)} fc:${r.factcheck.padEnd(11)} ${Object.entries(r.approvals).map(([k, v]) => `${k}:${v}`).join(' ')}  broll-pending:${r.pendingBroll}${r.synthetic ? '  [SYNTHETIC]' : ''}`);
};

C.status = ({pos, flags}) => {
  const dir = projectDir(pos[0]);
  const reel = reelOf(dir);
  const tl = layoutOf(dir, reel);
  const s = statusOf(dir);
  if (flags.json) return console.log(JSON.stringify({...s, timeline: tl}, null, 2));
  const cf = categoryOf(reel.meta);
  console.log(`${reel.meta.title}  (${path.basename(dir)})  ${tl.seconds.toFixed(2)}s, ${tl.total} frames @ ${tl.fps} fps${reel.meta.synthetic ? '  [SYNTHETIC]' : ''}${reel.meta.custom ? `  [custom composition ${reel.meta.composition}]` : ''}`);
  console.log(`category: ${cf.category ?? '—'}${cf.format ? ` / format: ${cf.format}` : ''}${cf.legacy ? ` (legacy label "${reel.meta.label}")` : ''}${reel.meta.author ? `   author: ${reel.meta.author}` : ''}`);
  console.log(`approvals: ${Object.entries(s.approvals).map(([k, v]) => `${k}=${v}`).join('  ')}   factcheck: ${s.factcheck}`);
  for (const x of tl.scenes) {
    const sc = reel.scenes.find((y) => y.id === x.id);
    const extra = sc.type === 'broll' ? (sc.props?.src && exists(path.join(dir, sc.props.src)) ? ` ← ${sc.props.src}` : ' ← PENDING') : sc.claim ? ` [${[].concat(sc.claim).join(',')}]` : '';
    console.log(`  ${x.start.toFixed(2).padStart(6)}–${x.end.toFixed(2).padEnd(6)} ${x.id.padEnd(18)} ${x.type}${extra}`);
  }
  console.log(`master: ${s.master ? 'edit/final/master.mp4' : '—'}   exports: ${s.exports}`);
};

C.validate = ({pos, flags}) => {
  const dir = projectDir(pos[0]);
  const reel = reelOf(dir);
  const fc = loadFactcheck(dir);
  const v = validateAny(dir, {mode: flags.final ? 'final' : 'draft', factcheck: fc});
  printIssues(v);
  const fr = factcheckReport({script: readText(projectFiles(dir).script), reel, log: fc});
  if (flags.final && !fr.ok) for (const e of fr.errors) console.error('\x1b[1;31m  ✗\x1b[0m factcheck:', e);
  const nErr = v.errors.length + (flags.final ? fr.errors.length : 0);
  console.log(`${nErr ? '✗' : '✓'} ${path.basename(dir)}: ${nErr} error(s), ${v.warnings.length} warning(s), ${v.timeline?.seconds.toFixed(2)}s`);
  if (nErr) process.exitCode = 1;
};

C.factcheck = ({pos, flags}) => {
  const dir = projectDir(pos[0]);
  const F = projectFiles(dir);
  if (flags.set) {
    const c = setClaim(F.factcheck, flags.set, {status: flags.status, by: flags.by, source: flags.source, text: flags.text, note: flags.note});
    log(`${flags.set}: ${c.status}${c.checkedBy ? ` (by ${c.checkedBy})` : ''}`);
  }
  const r = factcheckReport({script: readText(F.script), reel: reelOf(dir), log: loadFactcheck(dir)});
  for (const row of r.rows) console.log(`  ${row.id.padEnd(5)} ${row.status.padEnd(11)} script:${row.inScript ? 'y' : '-'} scenes:${(row.scenes.join(',') || '-').padEnd(24)} sources:${row.sources.join(',') || '-'}  ${row.checkedBy}`);
  printIssues(r);
  console.log(r.ok ? '✓ fact-check gate passes' : `✗ fact-check gate: ${r.errors.length} issue(s)`);
  if (!r.ok) process.exitCode = 1;
};

C.approve = ({pos, flags}) => {
  const dir = projectDir(pos[0]);
  const stage = flags.stage ?? fail(`--stage ${Object.keys(STAGES).join('|')}`);
  if (stage === 'factcheck') {
    const r = factcheckReport({script: readText(projectFiles(dir).script), reel: reelOf(dir), log: loadFactcheck(dir)});
    if (!r.ok) { printIssues(r); fail('cannot approve factcheck while the gate fails'); }
  }
  if (stage === 'legal') {
    if (reelOf(dir).meta?.category !== 'investigation') warn('legal sign-off recorded on a non-investigation reel (optional there)');
    const r = factcheckReport({script: readText(projectFiles(dir).script), reel: reelOf(dir), log: loadFactcheck(dir)});
    if (!r.ok) { printIssues(r); fail('cannot give legal sign-off while the fact-check gate fails'); }
  }
  if (stage === 'storyboard') {
    const v = validateAny(dir, {mode: 'final', factcheck: loadFactcheck(dir)});
    if (v.errors.length) { printIssues(v); fail('cannot approve storyboard while final validation fails'); }
    if (!exists(path.join(dir, 'previews', 'contact-sheet.jpg'))) fail('run `ipms preview` and review it before approving the storyboard');
  }
  const a = approve(dir, stage, {by: flags.by, note: flags.note});
  log(`approved ${stage} by ${a.by} (hash ${a.hash.slice(0, 12)})`);
};

/** Preview stills + contact sheet for a custom composition (its own scene frames; same output as reel previews). */
async function previewCustom(dir, flags) {
  const F = projectFiles(dir);
  const v = validateCustom(dir, {mode: 'draft', factcheck: loadFactcheck(dir)});
  if (v.errors.length) { printIssues(v); fail(`${v.errors.length} validation error(s): fix the scene file`); }
  const reel = virtualReel(dir);
  const {renderStills} = await import('./lib/render.mjs');
  const only = flags.scenes ? String(flags.scenes).split(',') : null;
  fs.rmSync(F.previews, {recursive: true, force: true});
  const frames = reel.scenes.filter((s) => !only || only.includes(s.id)).map((s, i) => ({frame: s.from + Math.round(s.frames * 0.6), out: path.join(F.previews, `${String(i + 1).padStart(2, '0')}.jpg`), id: s.id}));
  await renderStills(dir, {}, frames, {id: reel.meta.composition, scale: Number(flags.scale ?? 0.5)});
  writeJSON(path.join(F.previews, 'index.json'), frames.map((f) => ({id: f.id, frame: f.frame, file: path.basename(f.out)})));
  const cols = Math.min(3, frames.length);
  run(FF.FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-framerate', '1', '-i', path.join(F.previews, '%02d.jpg'),
    '-vf', `scale=360:-1,tile=${cols}x${Math.ceil(frames.length / cols)}:padding=8:color=0x0E1A24`, '-frames:v', '1', '-q:v', '3', path.join(F.previews, 'contact-sheet.jpg')]);
  log(`preview: ${frames.length} stills + previews/contact-sheet.jpg (${reel.meta.composition})`);
  console.log(path.join(F.previews, 'contact-sheet.jpg'));
}

/** Draft or gated final render of a custom composition. */
async function renderCustom(dir, flags) {
  const F = projectFiles(dir);
  const final = !!flags.final;
  const fc = loadFactcheck(dir);
  const v = validateCustom(dir, {mode: final ? 'final' : 'draft', factcheck: fc});
  if (v.errors.length) { printIssues(v); fail(`${v.errors.length} validation error(s)${final ? ': final render blocked' : ''}`); }
  const reel = virtualReel(dir);
  if (final) {
    const problems = gateCheck(dir, reel, '', fc);
    if (problems.length) { for (const p of problems) console.error('\x1b[1;31m  ✗\x1b[0m', p); fail('final render blocked by open gates'); }
  }
  const {renderVideo} = await import('./lib/render.mjs');
  const name = final ? 'reel.mp4' : 'reel.draft.mp4';
  const out = path.join(F.renders, name);
  const r = await renderVideo(dir, {}, out, {id: reel.meta.composition, scale: Number(flags.scale ?? (final ? 1 : 0.5))});
  const sceneFile = path.join(dir, readJSON(F.project).sceneFile ?? 'src/scenes.ts');
  writeJSON(path.join(F.renders, `${path.parse(name).name}.json`), {file: name, final, composition: reel.meta.composition, frames: r.frames, fps: r.fps, sha256: fileSha(out), sceneSha256: fileSha(sceneFile), approvals: approvalStatus(dir), at: new Date().toISOString()});
  log(`rendered ${path.relative(dir, out)} (${r.frames} frames)`);
  console.log(out);
}

C.preview = async ({pos, flags}) => {
  const dir = projectDir(pos[0]);
  if (isCustom(dir)) return previewCustom(dir, flags);
  const {F, reel, captions} = prepared(dir);
  const {renderStills} = await import('./lib/render.mjs');
  const fps = reel.meta.fps ?? 30;
  const tl = layout(reel.scenes, fps);
  const only = flags.scenes ? String(flags.scenes).split(',') : null;
  fs.rmSync(F.previews, {recursive: true, force: true});
  const frames = tl.scenes.filter((x) => !only || only.includes(x.id)).map((x, i) => {
    const sc = reel.scenes.find((y) => y.id === x.id);
    const at = sc.previewAt ?? Math.min(sc.duration * 0.7, sc.duration - 0.3);
    return {frame: x.from + Math.round(at * fps), out: path.join(F.previews, `${String(i + 1).padStart(2, '0')}.jpg`), id: x.id};
  });
  await renderStills(dir, {reel, captions, guides: !!flags.guides}, frames, {scale: Number(flags.scale ?? 0.5)});
  writeJSON(path.join(F.previews, 'index.json'), frames.map((f) => ({id: f.id, frame: f.frame, file: path.basename(f.out)})));
  const cols = Math.min(4, frames.length);
  run(FF.FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-framerate', '1', '-i', path.join(F.previews, '%02d.jpg'),
    '-vf', `scale=360:-1,tile=${cols}x${Math.ceil(frames.length / cols)}:padding=8:color=0x0E1A24`, '-frames:v', '1', '-q:v', '3', path.join(F.previews, 'contact-sheet.jpg')]);
  log(`preview: ${frames.length} stills + previews/contact-sheet.jpg`);
  console.log(path.join(F.previews, 'contact-sheet.jpg'));
};

C.render = async ({pos, flags}) => {
  const dir = projectDir(pos[0]);
  if (isCustom(dir)) return renderCustom(dir, flags);
  const final = !!flags.final;
  const {F, reel, captions} = prepared(dir, {final});
  if (final) {
    const problems = gateCheck(dir, loadReel(dir), readText(F.script), loadFactcheck(dir));
    if (problems.length) { for (const p of problems) console.error('\x1b[1;31m  ✗\x1b[0m', p); fail('final render blocked by open gates'); }
  }
  const {renderVideo} = await import('./lib/render.mjs');
  const name = flags.scene ? `scene-${flags.scene}.mp4` : final ? 'reel.mp4' : 'reel.draft.mp4';
  const out = path.join(F.renders, name);
  const r = await renderVideo(dir, {reel, captions, sceneId: flags.scene}, out, {scale: Number(flags.scale ?? (final ? 1 : 0.5))});
  writeJSON(path.join(F.renders, `${path.parse(name).name}.json`), {file: name, final, frames: r.frames, fps: r.fps, sha256: fileSha(out), reelSha256: fileSha(F.reel), approvals: approvalStatus(dir), at: new Date().toISOString()});
  log(`rendered ${path.relative(dir, out)} (${r.frames} frames)`);
  console.log(out);
};

C.assemble = ({pos, flags}) => {
  const dir = projectDir(pos[0]);
  const F = projectFiles(dir);
  const reel = reelOf(dir);
  let edl;
  if (exists(F.edl)) edl = readJSON(F.edl);
  else {
    const src = exists(path.join(F.renders, 'reel.mp4')) ? 'renders/reel.mp4' : flags.draft ? 'renders/reel.draft.mp4' : fail('no renders/reel.mp4: run `ipms render --final` (or pass --draft to assemble the draft)');
    const musicDir = path.join(dir, 'audio', 'music');
    const music = exists(musicDir) ? fs.readdirSync(musicDir).find((f) => /\.(wav|mp3|m4a|aac|flac)$/i.test(f)) : undefined;
    edl = {width: 1080, height: 1920, fps: reel.meta.fps ?? 30, clips: [{src}], audio: music ? {music: `audio/music/${music}`, musicGain: 0.22, duck: true} : {}, loudness: {I: -14, TP: -1.5, LRA: 11}};
    writeJSON(F.edl, edl);
    log(`wrote default ${path.relative(dir, F.edl)} (edit it to add bumpers, footage or music)`);
  }
  // VO is already inside the Remotion render when meta.voiceover is set: duck the music bed under the picture's own audio.
  if (reel.meta.voiceover && !edl.audio?.voiceover && edl.audio?.music && edl.audio.duck !== false) edl.audio.duck = 'picture';
  const out = path.join(F.final, 'master.mp4');
  const res = FF.assembleEdl(edl, dir, out, {workDir: path.join(dir, 'edit', 'work')});
  const lufs = FF.measureLoudness(out);
  // A master built from a draft render is never exportable to the platforms (export checks this flag).
  const fromDraft = edl.clips.some((c) => /reel\.draft\.mp4$/.test(c.src));
  if (fromDraft) warn('master assembled from the DRAFT render: platform export will refuse it (`ipms export --review` for watermarked review files)');
  writeJSON(path.join(F.final, 'master.json'), {file: 'edit/final/master.mp4', sha256: fileSha(out), duration: res.duration, lufs, edlSha256: fileSha(F.edl), fromDraft, at: new Date().toISOString()});
  log(`master: ${res.duration.toFixed(2)}s, ${lufs} LUFS`);
  console.log(out);
};

C.captions = ({pos}) => {
  const dir = projectDir(pos[0]);
  const {F, reel, captions} = prepared(dir);
  const out = path.join(F.exports, `${path.basename(dir)}.ar.srt`);
  fs.mkdirSync(F.exports, {recursive: true});
  fs.writeFileSync(out, toSrt(captions));
  log(`${captions.length} captions → ${path.relative(dir, out)}`);
  console.log(out);
  return {reel};
};

/**
 * Review exports: platform specs from the current render (final or draft) with a burned-in DRAFT watermark, in
 * exports/review/. For checking framing, text and encoding per platform; never for publishing (no gates required
 * beyond draft validation, so the watermark is mandatory and the files are kept apart from real exports).
 */
function exportReview(dir, reel, flags) {
  const F = projectFiles(dir);
  const v = validateAny(dir, {mode: 'draft', factcheck: loadFactcheck(dir)});
  if (v.errors.length) { printIssues(v); fail('review export needs a project that passes draft validation'); }
  const src = ['reel.mp4', 'reel.draft.mp4'].map((f) => path.join(F.renders, f)).find(exists) ?? fail('no render: run `ipms render <slug>` first');
  const slug = path.basename(dir);
  const outDir = path.join(F.exports, 'review');
  const work = path.join(dir, 'edit', 'work', 'review-master.mp4');
  FF.conformClip(src, work, {fit: 'contain'});
  const presets = FF.loadPresets();
  const ids = flags.preset === 'all' || !flags.preset ? ['instagram-reels', 'tiktok', 'youtube-shorts'] : String(flags.preset).split(',');
  const manifestPath = path.join(outDir, 'manifest.json');
  const manifest = exists(manifestPath) ? readJSON(manifestPath) : {_readme: 'REVIEW files: DRAFT watermark, not for publication.', history: []};
  const meta = {...exportMetadata({synthetic: !!reel.meta.synthetic, title: reel.meta.title}), title: `DRAFT - NOT FOR PUBLICATION: ${reel.meta.title}`};
  for (const id of ids) {
    const p = presets[id] ?? fail(`unknown preset ${id}`);
    const out = path.join(outDir, `${slug}_${id}_REVIEW.mp4`);
    const r = FF.exportPreset(p, work, out, {burnText: 'DRAFT - NOT FOR PUBLICATION', metadata: meta});
    const cover = p.cover ? FF.coverFrame(out, Math.min(layoutOf(dir, reel).scenes[0].end * 0.6, r.duration - 0.1), path.join(outDir, `${slug}_${id}_REVIEW_cover.jpg`)) : null;
    manifest.history.push({review: true, preset: id, file: path.basename(out), source: path.relative(dir, src), sha256: r.sha256, width: r.width, height: r.height, fps: +r.fps.toFixed(3), duration: +r.duration.toFixed(3), vcodec: r.vcodec, acodec: r.acodec, cover: cover && path.basename(cover), approvals: approvalStatus(dir), at: new Date().toISOString()});
    log(`REVIEW ${p.label}: ${path.relative(dir, out)} ${r.width}x${r.height} ${r.duration.toFixed(2)}s`);
  }
  writeJSON(manifestPath, manifest);
  warn('review files carry a DRAFT watermark and are not for publication');
}

C.export = ({pos, flags}) => {
  const dir = projectDir(pos[0]);
  const F = projectFiles(dir);
  const custom = isCustom(dir);
  const reel = reelOf(dir);
  const pj = exists(F.project) ? readJSON(F.project) : {};
  const brand = loadBrand();
  if ((reel.meta.synthetic || pj.synthetic) && !flags['allow-synthetic']) fail('SYNTHETIC project: export refused (it contains invented data). Use --allow-synthetic only for pipeline tests.');
  if (flags.review) return exportReview(dir, reel, flags);
  const master = path.join(F.final, 'master.mp4');
  if (!exists(master)) fail('no edit/final/master.mp4: run `ipms assemble` first');
  const mj = exists(path.join(F.final, 'master.json')) ? readJSON(path.join(F.final, 'master.json')) : null;
  if (mj && mj.sha256 !== fileSha(master)) fail('master.mp4 changed after assembly: re-run `ipms assemble`');
  if (mj?.fromDraft && !flags['allow-synthetic']) fail('master was assembled from a DRAFT render: platform export refused (`ipms render --final`, then `ipms assemble`; or `ipms export --review` for watermarked review files)');
  const rj = exists(path.join(F.renders, 'reel.json')) ? readJSON(path.join(F.renders, 'reel.json')) : null;
  if (!rj?.final && !flags['allow-synthetic']) fail('master is not built from a gated final render (`ipms render --final`)');
  if (custom) { const sf = path.join(dir, pj.sceneFile ?? 'src/scenes.ts'); if (rj && rj.sceneSha256 !== fileSha(sf)) fail(`${path.relative(dir, sf)} changed after the final render: re-render before export`); }
  else if (rj && rj.reelSha256 !== fileSha(F.reel)) warn('reel.json changed after the final render: re-render before publishing');
  const synthetic = !!(reel.meta.synthetic || pj.synthetic);
  if (!synthetic) { const bi = brandIssues(brand); if (bi.length) { for (const b of bi) console.error('\x1b[1;31m  ✗\x1b[0m brand:', b); fail('export refused: production brand has placeholders or inconsistent handles'); } }
  const meta = exportMetadata({synthetic, title: reel.meta.title});
  const presets = FF.loadPresets();
  const ids = flags.preset === 'all' ? ['instagram-reels', 'tiktok', 'youtube-shorts'] : String(flags.preset ?? fail(`--preset ${Object.keys(presets).join('|')}|all`)).split(',');
  const slug = path.basename(dir);
  const manifestPath = path.join(F.exports, 'manifest.json');
  const manifest = exists(manifestPath) ? readJSON(manifestPath) : {history: []};
  // Captions (SRT) come from the voice-over; custom compositions without VO carry their copy on screen.
  const srt = custom ? null : path.join(F.exports, `${slug}.ar.srt`);
  fs.mkdirSync(F.exports, {recursive: true});
  if (srt) fs.writeFileSync(srt, toSrt(buildCaptions(resolveReel(reel, dir), {timing: exists(F.voTiming) ? readJSON(F.voTiming) : null})));
  for (const id of ids) {
    const p = presets[id] ?? fail(`unknown preset ${id}`);
    const out = path.join(F.exports, `${slug}_${id}.mp4`);
    const r = FF.exportPreset(p, master, out, {metadata: meta});
    let cover = null;
    if (p.cover) {
      const tl = layoutOf(dir, reel);
      cover = FF.coverFrame(out, Math.min(tl.scenes[0].end * 0.6, r.duration - 0.1), path.join(F.exports, `${slug}_${id}_cover.jpg`));
    }
    const entry = {preset: id, file: path.basename(out), sha256: r.sha256, width: r.width, height: r.height, fps: +r.fps.toFixed(3), duration: +r.duration.toFixed(3), lufs: FF.measureLoudness(out),
      cover: cover && path.basename(cover), captions: srt && path.basename(srt),
      account: synthetic ? null : {displayName: brand.account.displayName, handle: brand.account.handle, platform: brand.account.platforms[{'instagram-reels': 'instagram', tiktok: 'tiktok', 'youtube-shorts': 'youtube'}[id]]?.handle ?? brand.account.handle}, metadata: meta, masterSha256: mj?.sha256 ?? null, approvals: approvalStatus(dir), synthetic: !!(reel.meta.synthetic || pj.synthetic), at: new Date().toISOString()};
    manifest.history.push(entry);
    log(`${p.label}: ${entry.file} ${entry.width}x${entry.height} ${entry.duration}s ${entry.lufs} LUFS`);
  }
  writeJSON(manifestPath, manifest);
};

C.calendar = ({pos, flags}) => {
  const sub = pos[0] ?? 'list';
  const show = (e) => console.log(`${e.date} ${e.time}  ${e.id.padEnd(26)} ${e.status.padEnd(10)} ${(e.category ?? '').padEnd(13)} ${(e.format ?? '').padEnd(9)} ${e.template.padEnd(18)} ${e.title ?? '(open slot: topic from the newsroom)'}${e.project ? `  → ${e.project}` : ''}`);
  if (sub === 'list') { for (const e of CAL.loadCalendar().entries) if (!flags.status || e.status === flags.status) show(e); }
  else if (sub === 'plan') { const c = CAL.planSlots(flags.from ?? today(), Number(flags.weeks ?? 4)); c.forEach(show); log(`${c.length} open slot(s) added`); }
  else if (sub === 'assign') show(CAL.assign(pos[1], {title: flags.title, angle: flags.angle, desk: flags.desk, owner: flags.owner}));
  else if (sub === 'add') console.log(JSON.stringify(CAL.addEntry({date: flags.date, time: flags.time, category: flags.category, format: flags.format, desk: flags.desk, title: flags.title, angle: flags.angle, template: flags.template, owner: flags.owner}), null, 2));
  else if (sub === 'status') console.log(JSON.stringify(CAL.setStatus(pos[1], pos[2] ?? flags.status), null, 2));
  else if (sub === 'link') console.log(JSON.stringify(CAL.linkProject(pos[1], pos[2]), null, 2));
  else if (sub === 'balance') for (const b of flags.rotation ? CAL.rotationMix() : CAL.balance({from: flags.from, to: flags.to})) console.log(`${b.category.padEnd(14)} ${b.ar.padEnd(6)} ${String(b.count).padStart(3)}  ${(b.share * 100).toFixed(0).padStart(3)}%  (target ${(b.target * 100).toFixed(0)}%)${Math.abs(b.share - b.target) > 0.05 ? '  ← off target' : ''}`);
  else if (sub === 'new-project') {
    const e = CAL.loadCalendar().entries.find((x) => x.id === pos[1]) ?? fail(`no calendar entry ${pos[1]}`);
    if (!e.title) fail(`slot ${e.id} has no topic yet: \`ipms calendar assign ${e.id} --title "…"\``);
    return C.new({pos: [flags.slug ?? slugify(e.id)], flags: {calendar: e.id, author: flags.author}});
  } else fail(`calendar ${sub}? (list|plan|assign|add|status|link|balance|new-project)`);
};

C.brand = () => {
  const b = loadBrand();
  const C2 = loadCategories();
  console.log(`${b.account.displayName}  ${b.account.handle}  (status: ${b.status})`);
  console.log(`platforms: ${Object.entries(b.account.platforms).map(([k, v]) => `${k} ${v.handle}`).join(' · ')}`);
  console.log(`logo: ${b.logo.type} "${b.logo.wordmark.primary} ${b.logo.wordmark.secondary}"`);
  console.log(`categories: ${Object.entries(C2.categories).map(([k, v]) => `${v.ar} ${k} ${Math.round(v.share * 100)}%${v.gates.includes('legal') ? ' +legal' : ''}`).join(' · ')}`);
  console.log(`formats: ${Object.entries(C2.formats).map(([k, v]) => `${v.ar} ${k}`).join(' · ')}`);
  const issues = brandIssues(b);
  console.log(issues.length ? `✗ ${issues.length} brand issue(s):\n  ${issues.join('\n  ')}` : '✓ production brand complete, no placeholders, handle consistent');
  if (issues.length) process.exitCode = 1;
};

C.library = ({pos, flags}) => {
  const sub = pos[0] ?? 'search';
  if (sub === 'add') {
    const r = LIB.addAsset(pos[1], {kind: flags.kind, licence: flags.licence, credit: flags.credit, source: flags.source, description: flags.description, tags: flags.tags ? String(flags.tags).split(',') : []});
    log(r.duplicate ? `already catalogued as ${r.asset.id}` : `added ${r.asset.id} → library/${r.asset.file}`);
  } else if (sub === 'search') for (const a of LIB.searchAssets({q: pos[1], kind: flags.kind, tag: flags.tag})) console.log(`${a.id.padEnd(32)} ${a.kind.padEnd(12)} ${a.licence.padEnd(18)} ${a.credit}  ${a.description}`);
  else if (sub === 'use') log(`copied → ${LIB.useAsset(pos[1], projectDir(pos[2]), flags.to)} (credit recorded in credits.json)`);
  else if (sub === 'projects') C.list();
  else fail(`library ${sub}? (add|search|use|projects)`);
};

C.skills = ({pos, flags}) => {
  const sub = pos[0] ?? 'locate';
  if (sub === 'mount') {
    const r = SK.mount(pos[1] ?? fail('skills mount <name> [--ref <git-ref>]'), flags.ref);
    log(`${r.cached ? 'already mounted' : 'mounted read-only'}: ${r.path} (@${r.commit.slice(0, 7)})`);
    return console.log(r.path);
  }
  if (sub === 'env') {
    for (const [k, v] of Object.entries(SK.skillEnv(PROJECTS_DIR()))) console.log(`export ${k}=${JSON.stringify(v)}`);
    return;
  }
  const all = Object.keys(SK.SKILLS).map((n) => SK.locate(n));
  if (flags.json) return console.log(JSON.stringify(all, null, 2));
  for (const r of all) {
    console.log(`\n${r.name}  (${r.role})`);
    if (!r.found.length) console.log('  not found: attach the repository or set', r.env);
    for (const f of r.found) console.log(f.kind === 'git-ref' ? `  git  ${f.refs.join(', ')} @ ${f.commit.slice(0, 7)}  SKILL.md ${f.skillMdSha256?.slice(0, 12)}` : `  ${f.kind.padEnd(7)} ${f.path}  (${f.how})`);
  }
};

C.bridge = ({pos}) => {
  const [target, ref] = pos;
  const dir = projectDir(ref);
  refuseCustom(dir, `bridge ${target}`);
  if (target === 'mg' || target === 'motion-graphics') { const r = bridgeMotionGraphics(dir); log(`motion-graphics: ${r.scenes} scenes → motion/storyboard.json, ${r.brollSlots} B-roll slot(s) in edit/edl.json`); }
  else if (target === 'director') { bridgeMotionGraphics(dir); const r = bridgeDirector(dir); log(`director: ${path.relative(dir, r.style)}, ${path.relative(dir, r.config)} (collage adapter NONE, fallback BLOCK), ${path.relative(dir, r.script)}`); }
  else fail('bridge mg|director <slug>');
  const env = SK.skillEnv(PROJECTS_DIR());
  const mgDir = env.MG_SKILL_DIR, dDir = env.DIRECTOR_SKILL_DIR;
  console.log(`\nnext (read-only use of the skills):\n  export MG_PROJECTS_DIR=${JSON.stringify(PROJECTS_DIR())}`);
  if (mgDir) console.log(`  node ${mgDir}/scripts/mg.mjs validate ${path.basename(dir)}`); else console.log('  motion-graphics not available locally: `ipms skills mount motion-graphics`');
  if (target === 'director') console.log(dDir ? `  node ${dDir}/scripts/director.mjs analyze ${path.basename(dir)}` : '  director not available locally: `ipms skills mount documentary-production-director`');
};

C.collage = ({pos, flags}) => {
  const [sub, ref] = pos;
  const dir = projectDir(ref);
  refuseCustom(dir, `collage ${sub}`);
  if (sub === 'brief') { const r = collageBriefs(dir); log(`${r.briefs.length} B-roll slot(s) → collage/briefs.json, collage/gate1-packet.md (paid generation: ${r.paidGeneration})`); }
  else if (sub === 'ingest') { const r = ingestClip(dir, {scene: flags.scene, clip: flags.clip, provenance: flags.provenance, note: flags.note, credit: flags.credit, fit: flags.fit}); log(`${r.scene} ← ${r.file}${r.held > 0.05 ? ` (held last frame ${r.held.toFixed(2)}s)` : ''}`); }
  else fail('collage brief|ingest <slug> …');
};

C.help = () => console.log(HELP);

// ───────────────────────────── main
const [cmd, ...rest] = process.argv.slice(2);
const args = parseArgs(rest, BOOLS);
try {
  const fn = C[cmd ?? 'help'] ?? fail(`unknown command "${cmd}"\n${HELP}`);
  await fn(args);
} catch (e) {
  if (e instanceof StudioError) { console.error('\x1b[1;31m[ipms] ERROR:\x1b[0m', e.message); process.exit(1); }
  throw e;
}
