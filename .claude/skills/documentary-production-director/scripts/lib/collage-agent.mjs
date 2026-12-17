// Director side of the agent-mediated collage-broll-explainers integration.
// The real skill's operations are MaxFusion MCP tool calls made by the agent. Node cannot make them, so enforcement works by
// PREFLIGHT: the agent must run `collage preflight` and get exit 0 before each paid MaxFusion call. The director also refuses to
// ingest (and therefore to assemble) any clip whose gate / ledger trail is incomplete.
import fs from 'node:fs';
import path from 'node:path';
import {readJSON, writeJSON, sha256File, now, die, exists} from './util.mjs';
import * as cost from './cost.mjs';
import * as A from './adapters.mjs';
import * as C from './collage-contract.mjs';

const r2 = (n) => Math.round(n * 100) / 100;

export async function agentAction(act, p, h) {
  const {flag, log, SKILL, requireProtection} = h;
  const lock = C.loadUpstreamLock(SKILL);
  const dir = path.join(p.prod, 'collage');
  const gatesFile = path.join(dir, 'gates.json');
  const gates = () => (exists(gatesFile) ? readJSON(gatesFile) : {scenes: {}});
  const scene = flag('scene');
  const plan = exists(p.f.plan) ? readJSON(p.f.plan) : null;
  const cfg = () => A.loadCollageConfig(SKILL, readJSON(p.cfgFile));
  const sceneObj = () => { if (!scene) die('--scene <id> required'); const s = plan?.scenes.find((x) => x.id === scene); if (!s?.collage) die(`${scene} is not a collage/both scene in the plan`); return s; };
  const ledgerId = (op) => `collage-${scene}-${op}`;
  const modelState = () => {
    const sub = cfg().model?.approvedSubstitution; const ms = lock.modelStatus;
    if (sub) return {ok: true, model: sub.to, substituted: true, note: `user-approved substitution of retired ${ms.lockedUpstream} → ${sub.to} (${sub.at})`};
    return {ok: false, model: ms.lockedUpstream, reason: `upstream locks video_model "${ms.lockedUpstream}", but the MaxFusion connector reported on ${ms.checkedAt}: ${ms.connectorSays}. Re-check with maxfusion_list_video_models; if still retired, the USER must decide: \`collage model <slug> --approve-substitution --to ${ms.substitute} --note "<user's words>"\`. Never switch models silently.`};
  };
  const requireEnabled = () => { const st = A.adapterState(cfg()); if (!st.usable || cfg().adapter !== 'skill-agent') die(`collage adapter is ${st.state}: ${st.why}`); };

  switch (act) {
    // ───────── what the real skill's Gate 1 needs for each scene (no metaphor is invented here)
    case 'packet': {
      if (!plan) die('run analyze first');
      const out = plan.scenes.filter((s) => s.collage).map((s) => {
        const brief = {sceneId: s.id, route: s.route, narrationLine: s.text, sceneSeconds: r2(s.duration), upstreamClipSeconds: lock.delivery.seconds,
          fit: s.duration > lock.delivery.seconds + 0.5 ? `scene is ${r2(s.duration)}s; the clip is ${lock.delivery.seconds}s, so the completed final frame is held for ${r2(s.duration - lock.delivery.seconds)}s` : s.duration < lock.delivery.seconds - 0.25 ? `WARNING scene is ${r2(s.duration)}s: the 5s assembly would be truncated (lengthen the scene or choose another route)` : 'fits',
          styleMustHarmonise: {palette: h.styleExport.palette, note: 'collage keeps its own colour semantics; pick a field colour that sits with this palette'},
          upstreamRules: ['one line = one metaphor', '3-6 key objects', 'no text/letters/numerals/logos in the frame', 'Gate 1 = propose metaphors ONLY, then wait for the user'],
          overlayWillBeAdded: s.route === 'both'};
        fs.mkdirSync(path.join(dir, 'items', s.id), {recursive: true}); writeJSON(path.join(dir, 'items', s.id, 'gate1-input.json'), brief);
        return brief;
      });
      console.log(JSON.stringify(out, null, 2)); log(`${out.length} collage scene(s) → production/collage/items/<scene>/gate1-input.json. Next: collage-broll-explainers Gate 1 (propose only), then wait for the user.`); return;
    }
    // ───────── record agent-reported maxfusion_quote_operations as ledger requests
    case 'quote': {
      sceneObj(); const img = +flag('image-credits'); const vid = +flag('video-credits'); if (!(img >= 0) || !(vid >= 0) || flag('image-credits') == null || flag('video-credits') == null) die('collage quote needs --scene --image-credits <n> --video-credits <n> (values from maxfusion_quote_operations; a quote spends nothing)');
      const model = flag('model', modelState().model);
      const q = {scene, quotedAt: now(), source: 'agent-reported result of maxfusion_quote_operations (unverifiable by node)', model, rows: [{op: 'image', tool: 'maxfusion_generate_image', credits: img}, {op: 'video', tool: 'maxfusion_generate_video', credits: vid, model}], total: img + vid};
      fs.mkdirSync(path.join(dir, 'quotes'), {recursive: true}); writeJSON(path.join(dir, 'quotes', `${scene}.json`), q);
      for (const [op, credits, tool] of [['image', img, 'maxfusion_generate_image'], ['video', vid, 'maxfusion_generate_video']]) {
        cost.request(p.f.cost, {id: ledgerId(op), tool, description: `collage ${op} for ${scene}${op === 'video' ? ` (${model}, 720p, 5s)` : ' (9:16 still)'}`, scene, estimate: credits, unit: 'credits', paid: true});
      }
      log(`${scene}: quoted ${img}+${vid}=${img + vid} credits → ledger items ${ledgerId('image')}, ${ledgerId('video')} (PENDING: nothing may run until the user approves each with cost approve)`); return;
    }
    // ───────── the two user gates that the upstream skill mandates
    case 'gate': {
      sceneObj(); const n = +flag('gate'); if (![1, 2].includes(n)) die('--gate 1|2 (Gate 3, video, is the paid-video ledger approval)');
      const g = gates(); const e = (g.scenes[scene] ??= {});
      if (flag('revoke', false)) { delete e[`gate${n}`]; if (n === 1) delete e.gate2; writeJSON(gatesFile, g); log(`${scene}: gate ${n} revoked`); return; }
      const note = flag('note'); if (!note) die('--note "<the user\'s approval, in their words>" required: run only after the user has actually approved');
      if (n === 1) { const m = flag('metaphor'); if (!m) die('gate 1 needs --metaphor "<the approved visual proposition>"'); e.gate1 = {approvedAt: now(), metaphor: m, note}; delete e.gate2; }
      else {
        if (!e.gate1) die(`${scene}: Gate 2 needs Gate 1 approved first`);
        const still = flag('still'); if (!still || !exists(still)) die('gate 2 needs --still <path to the confirmed still>');
        e.gate2 = {approvedAt: now(), still: {path: path.resolve(still), sha256: sha256File(still)}, imageJobId: flag('image-job') ?? null, note};
      }
      writeJSON(gatesFile, g); log(`${scene}: gate ${n} recorded`); return;
    }
    // ───────── must exit 0 before ANY paid MaxFusion call for collage
    case 'preflight': {
      sceneObj(); const op = flag('op'); if (!['image', 'video'].includes(op)) die(op === 'speech' ? 'speech is not used: the director supplies the documentary narration/VO' : '--op image|video');
      requireProtection(); requireEnabled();
      const e = gates().scenes[scene] ?? {};
      if (!e.gate1) die(`BLOCKED: ${scene}: Gate 1 (metaphor) not approved by the user`);
      if (op === 'video') {
        if (!e.gate2) die(`BLOCKED: ${scene}: Gate 2 (confirmed still) not approved by the user`);
        if (!exists(e.gate2.still.path) || sha256File(e.gate2.still.path) !== e.gate2.still.sha256) die(`BLOCKED: ${scene}: the approved still changed or is missing; re-run Gate 2`);
      }
      const g = cost.gate(p.f.cost, ledgerId(op)); if (!g.ok) die(`BLOCKED: ${g.reason}. Get a quote (collage quote), show it to the user, then cost approve.`);
      const ms = op === 'video' ? modelState() : null; if (ms && !ms.ok) die(`BLOCKED: ${ms.reason}`);
      console.log(JSON.stringify({ok: true, scene, op, ledgerItem: ledgerId(op), maxCredits: g.item.estimate, tool: lock.operations[op].tool, args: lock.operations[op].args, ...(ms ? {video_model: ms.model, substituted: ms.substituted, note: ms.note} : {}), reminder: 'pass project_id / project_group_id of the batch; record job + asset ids; then run collage ingest'}, null, 2)); return;
    }
    case 'model': {
      const ms = lock.modelStatus;
      if (flag('approve-substitution', false)) {
        const to = flag('to'); const note = flag('note'); if (to !== ms.substitute || !note) die(`--approve-substitution --to ${ms.substitute} --note "<user's explicit approval>"`);
        h.saveProjectCollage(p, {model: {approvedSubstitution: {from: ms.lockedUpstream, to, at: now(), note}}}); log(`video model substitution recorded: ${ms.lockedUpstream} → ${to}. Still no spend: each paid op needs its own ledger approval.`); return;
      }
      console.log(JSON.stringify({lockedUpstream: ms.lockedUpstream, connectorSays: ms.connectorSays, checkedAt: ms.checkedAt, substitute: ms.substitute, substituteSupports: ms.substituteSupports, quote720p5s: ms.quote720p5s, state: modelState()}, null, 2)); return;
    }
    // ───────── take a clip the agent generated (or, for synthetic projects only, a labelled fixture) into the project
    case 'ingest': {
      const s = sceneObj(); const clip = flag('clip'); if (!clip || !exists(clip)) die('--clip <file> required');
      const fixture = flag('fixture', false);
      if (fixture && p.pj.synthetic !== true) die('--fixture is only allowed in projects marked "synthetic": true in project.json');
      const e = gates().scenes[scene] ?? {}; let model = null; const credits = {};
      if (!fixture) {
        requireProtection(); requireEnabled();
        if (!e.gate1 || !e.gate2) die(`${scene}: refusing to ingest — Gate ${!e.gate1 ? 1 : 2} was never approved. A clip generated without the gates is not accepted.`);
        for (const op of ['image', 'video']) { const g = cost.gate(p.f.cost, ledgerId(op)); if (!g.ok) die(`${scene}: refusing to ingest — ${g.reason}`); credits[op] = g.item; }
        model = flag('model'); if (!model) die('--model <video model id actually used> required');
        const ms = modelState(); if (model !== lock.modelStatus.lockedUpstream && !(ms.ok && ms.model === model)) die(`${scene}: model "${model}" was not approved (${ms.reason ?? 'substitution mismatch'})`);
      }
      const info = C.probeClip(clip); const chk = C.checkDelivery(info, lock.delivery);
      if (chk.errors.length) die(`${scene}: clip does not match the skill's delivery spec: ${chk.errors.join('; ')}`);
      const base = path.join(p.dir, 'broll', 'collage', scene); fs.mkdirSync(base, {recursive: true});
      const orig = path.join(base, 'final-5s.mp4'); fs.rmSync(orig, {force: true}); fs.copyFileSync(clip, orig); fs.chmodSync(orig, 0o444);
      const silent = path.join(base, 'final-5s-noaudio.mp4'); if (exists(silent)) fs.chmodSync(silent, 0o644); C.stripAudio(orig, silent);
      C.contactSheet(silent, path.join(base, 'contact-sheet.jpg'));
      const after = C.probeClip(silent); if (after.audioStreams) die(`${scene}: audio strip failed`);
      const res = exists(p.f.results) ? readJSON(p.f.results) : {};
      res[scene] = {clip: path.relative(p.dir, silent), original: path.relative(p.dir, orig), duration: r2(after.seconds), adapter: fixture ? 'fixture' : 'collage-broll-explainers(agent+MaxFusion)', source: 'collage-broll-explainers',
        fixture, mock: false, sha256: sha256File(silent), originalSha256: sha256File(orig), spec: {size: `${after.width}x${after.height}`, fps: r2(after.fps), codec: after.codec, audioStreams: 0, droppedAudio: info.audio}, model,
        upstreamCommit: lock.reviewed.commit, ids: {imageJob: flag('image-job') ?? e.gate2?.imageJobId ?? null, videoJob: flag('video-job') ?? null, videoId: flag('video-id') ?? null, project: flag('maxfusion-project') ?? null}, metaphor: fixture ? null : (e.gate1?.metaphor ?? null), ingestedAt: now()};
      writeJSON(p.f.results, res);
      fs.writeFileSync(path.join(base, 'gate3-qa.md'), `# ${scene} — automatic QA (ffprobe)\n\n- size ${info.width}x${info.height}, ${r2(info.fps)} fps, ${r2(info.seconds)}s, ${info.codec}\n- audio streams on delivery: ${info.audioStreams}${info.audioStreams ? ' → stripped with the skill\'s own step' : ''}\n- final file has audio streams: ${after.audioStreams}\n- ${fixture ? '**FIXTURE** (synthetic test project): not a generation for this documentary' : 'real generation'}\n\nVisual QA (assembly progression, first-frame purity, no fake lettering, end-frame match) is still the agent's/user's job per the skill's Video QA section.\n`);
      if (!fixture) for (const op of ['image', 'video']) { const amt = flag(`${op}-credits`); cost.spend(p.f.cost, ledgerId(op), amt != null ? +amt : credits[op].estimate ?? 0, `ingest ${scene}`); }
      chk.warnings.forEach((w) => log(`  ! ${w}`)); log(`${scene}: ingested ${path.relative(p.dir, silent)}${fixture ? ' (FIXTURE)' : ''} ${after.width}x${after.height} ${r2(after.fps)}fps ${r2(after.seconds)}s silent`); return;
    }
    default: die(`unknown collage action "${act}"`);
  }
}
