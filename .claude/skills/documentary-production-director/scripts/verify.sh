#!/usr/bin/env bash
# Synthetic end-to-end verification of documentary-production-director. No network, no paid APIs, no real media.
# Usage: verify.sh [--quick] [--keep]     --quick skips the 1080p render/assemble stage.
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; SKILL="$(cd "$HERE/.." && pwd)"; ROOT="$(git -C "$SKILL" rev-parse --show-toplevel 2>/dev/null || pwd)"
MGSKILL="$ROOT/.claude/skills/motion-graphics"
D="node $HERE/director.mjs"
QUICK=0; KEEP=0; for a in "$@"; do [[ $a == --quick ]] && QUICK=1; [[ $a == --keep ]] && KEEP=1; done
export MG_PROJECTS_DIR="$(mktemp -d -t dpd-verify-XXXX)"
T="$MG_PROJECTS_DIR"; P="$T/synthetic-copper"; LOG="$T/last.log"
PASS=0; FAIL=0
pass(){ printf '  \033[32mPASS\033[0m %s\n' "$*"; PASS=$((PASS+1)); }
fail(){ printf '  \033[31mFAIL\033[0m %s\n' "$*"; FAIL=$((FAIL+1)); [[ -f $LOG ]] && tail -8 "$LOG"; }
step(){ printf '\n\033[1m▶ %s\033[0m\n' "$*"; }
ok(){ local d="$1"; shift; if "$@" >"$LOG" 2>&1; then pass "$d"; else fail "$d"; fi; }          # must succeed
refuse(){ local d="$1"; shift; if "$@" >"$LOG" 2>&1; then fail "$d (was accepted)"; else pass "$d"; fi; }  # must fail
js(){ node -e "$1" >"$LOG" 2>&1; }
treehash(){ (cd "$1" && git ls-files -z | xargs -0 sha256sum | sha256sum | cut -c1-16); }

BEFORE_MG="$(treehash "$MGSKILL")"; BEFORE_STATUS="$(git -C "$ROOT" status --porcelain -- .claude/skills/motion-graphics | wc -l)"

step "environment & skill files"
ok "motion-graphics engine installed" test -d "$MGSKILL/engine/node_modules/remotion"
for f in SKILL.md scripts/director.mjs adapters/collage/adapter.config.json adapters/mock/mock-adapter.mjs reference/adapter-interface.md reference/verification-status.md templates/style.template.json examples/synthetic-documentary/script.md; do
  [[ -f "$SKILL/$f" ]] && pass "$f" || fail "missing $f"; done
head -5 "$SKILL/SKILL.md" | grep -q '^name: documentary-production-director$' && pass "SKILL.md frontmatter" || fail "frontmatter"
for f in "$HERE"/lib/*.mjs "$HERE/director.mjs" "$SKILL"/adapters/*/*.mjs; do node --check "$f" 2>"$LOG" || fail "syntax $f"; done; pass "all modules parse"

step "phase 2 discovery: collage skill is not assumed"
ok "discover runs" bash -c "$D discover > $T/discover.json"
js "const d=require('$T/discover.json');if(!d.motionGraphics||!d.motionGraphics.git)process.exit(1);if(d.collage.found.length)console.error('collage found: '+JSON.stringify(d.collage.found));console.log(d.collage.found.length)" && pass "discovery report (motion-graphics located with Git ref; collage found=$(cat $LOG | tail -1))" || fail "discovery"
COLLAGE_FOUND=$(node -e "console.log(require('$T/discover.json').collage.found.length)")

step "project, protection lock"
ok "copy synthetic project" cp -r "$SKILL/examples/synthetic-documentary" "$P"
ok "init (shared folder, merges project.json)" $D init synthetic-copper
js "const p=require('$P/project.json');if(!p.skills['motion-graphics']||!p.skills['documentary-production-director']||p.title.indexOf('Copper')<0)process.exit(1)" && pass "project.json merged, original title kept" || fail "project.json merge"
ok "protect snapshot" $D protect snapshot synthetic-copper
js "const l=require('$P/production/protection/lock.json').skills['motion-graphics'];if(!/^[0-9a-f]{64}$/.test(l.treeSha256)||!l.git||!l.git.lastCommitTouchingSkill||l.files.length<50)process.exit(1);console.log(l.git.branch+'@'+l.git.lastCommitTouchingSkill.slice(0,10))" && pass "lock holds SHA-256 tree + Git ref ($(tail -1 $LOG))" || fail "lock content"
ok "protect verify" $D protect verify synthetic-copper
ok "protect backup (read-only tarball)" $D protect backup synthetic-copper
ls "$P"/production/protection/backups/*.tar.gz >/dev/null 2>&1 && [[ ! -w $(ls "$P"/production/protection/backups/*.tar.gz | head -1) || $EUID -eq 0 ]] && pass "backup + .sha256 written" || fail "backup"
# tamper detection on a COPY (the real skill is never touched)
mkdir -p "$T/tamper/skills"; tar -C "$MGSKILL/.." --exclude=node_modules -cf - motion-graphics | tar -C "$T/tamper/skills" -xf -
echo "backup-bytes" > "$T/tamper/skills/motion-graphics.bak"
cat > "$T/tamper.mjs" <<JS
import * as pr from '$HERE/lib/protect.mjs';
const dir='$T/tamper/skills/motion-graphics';
const lock=pr.writeLock('$T/tamper/lock.json',[pr.snapshotSkill('motion-graphics',dir)]);
const loc=()=>dir;
if(pr.verifyLock(lock,loc).length) { console.log('baseline should be clean'); process.exit(1); }
import fs from 'node:fs'; fs.appendFileSync(dir+'/SKILL.md','\n tampered');
const a=pr.verifyLock(lock,loc); if(!a.some(x=>x.includes('content changed'))) { console.log('content drift missed'); process.exit(1); }
fs.writeFileSync('$T/tamper/skills/motion-graphics.bak','changed');
const b=pr.verifyLock(lock,loc); if(!b.some(x=>x.includes('backup modified'))) { console.log('backup drift missed', b); process.exit(1); }
console.log('ok');
JS
ok "tamper test on a copy: content drift + backup modification both detected" node "$T/tamper.mjs"

step "script analysis, allocation, identity, timing"
ok "synthetic VO + timing (tone, not speech)" $D synth-vo synthetic-copper
ok "analyze" $D analyze synthetic-copper
js "const p=require('$P/production/plan.json');const r=x=>p.scenes.filter(s=>s.route===x).length;
if(p.scenes.length!==11||r('motion')!==9||r('collage')!==1||r('both')!==1){console.log('routes',r('motion'),r('collage'),r('both'));process.exit(1)}
const kinds=p.scenes.map(s=>s.motion&&s.motion.type);
for(const k of ['title','kinetic','section','map','stat','bar-chart','line-chart','quote']) if(!kinds.includes(k)){console.log('missing',k);process.exit(1)}
if(p.timing.alignRatio<0.99)process.exit(1)" && pass "11 scenes: 9 motion / 1 collage / 1 both; all motion types allocated" || fail "allocation"
js "const p=require('$P/production/plan.json');let t=0;for(const s of p.scenes){if(Math.abs(s.start-t)>1e-6)process.exit(1);t=s.end;const f=s.duration*30;if(Math.abs(f-Math.round(f))>0.01){console.log('not frame aligned',s.id,f);process.exit(1)}}if(Math.abs(t-p.timing.total)>1e-6)process.exit(1)" && pass "timeline contiguous and frame-quantised" || fail "timeline"
js "const p=require('$P/production/plan.json'),w=require('$P/production/timing.json').words;for(const s of p.scenes.filter(s=>s.wordRange)){const a=w[s.wordRange[0]].start,b=w[s.wordRange[1]].end;if(s.start>a+1e-6||s.end<b-1e-6){console.log('VO outside scene',s.id);process.exit(1)}}" && pass "every spoken line falls inside its scene (VO sync)" || fail "VO sync"
ok "validate (plan has no errors)" $D validate synthetic-copper
ok "build" $D build synthetic-copper
js "const sb=require('$P/motion/storyboard.json'),st=require('$P/production/style.json'),k=sb.scenes.find(s=>s.type==='kinetic');const at=k.props.words.map(w=>w.at);
if(sb.theme.accent!==st.colors.accent||sb.theme.bg!==st.colors.bg||sb.theme.fontDisplay!==st.fonts.display)process.exit(1);
if(!at.every((v,i)=>i===0||v>at[i-1]))process.exit(1);
const stat=sb.scenes.find(s=>s.type==='stat');if(!stat.sfx[0].at||stat.sfx[0].at<1||stat.background.indexOf('rgba')!==0)process.exit(1)" && pass "style → theme; kinetic words timed to VO; SFX anchored to word; overlay scrim" || fail "storyboard content"
cat > "$T/unit.mjs" <<JS
import * as P from '$HERE/lib/plan.mjs';
const script=['every','wire','in','every','wall','began','as','rock','somewhere','else'];
const timing=script.map((w,i)=>({w,start:i*.4,end:i*.4+.3}));
// ASR drops 2 words and mishears 1
const asr=timing.filter((_,i)=>i!==3&&i!==6).map(t=>t.w==='rock'?{...t,w:'rocks'}:t);
const a=P.alignWords(script,asr); if(a.ratio<0.6||a.times.length!==10||a.times.some(t=>!(t.end>=t.start))) {console.log('align',a);process.exit(1)}
// pause too short for a card must be an error
const sc=[{id:'a',wordRange:null,text:'Card'},{id:'b',wordRange:[0,1],text:'x y'}];
const tl=P.timeline(sc,[{start:0.4,end:0.7},{start:0.8,end:1.1}],30,{});
if(!tl.issues.some(i=>i.level==='error')) {console.log('short pause not flagged',tl);process.exit(1)}
const style={colors:{accent:'#d9822b'},allowedColors:[]};
const iss=P.styleCheck(style,[{id:'z',motion:{props:{color:'#123456',font:'Comic Sans'}}}]);
if(iss.length<2){console.log('style check',iss);process.exit(1)}
console.log('ok');
JS
ok "unit: ASR-tolerant alignment, short-VO-pause error, off-palette/font detection" node "$T/unit.mjs"
REQ=$(grep -c . "$P/production/collage/briefs/s05.json" 2>/dev/null || echo 0); [[ -f "$P/production/collage/briefs/s05.json" && -f "$P/production/collage/briefs/s06.json" && -f "$P/production/style.export.json" ]] && pass "neutral collage briefs + style export written" || fail "briefs"

step "collage adapter: disabled by default, no invented capabilities"
ok "status reports disabled" bash -c "$D collage status synthetic-copper | grep -q '\"state\": \"disabled\"'"
refuse "enable refused (location unverified, bindings missing)" $D collage enable synthetic-copper --confirm
refuse "generate refused while disabled" $D collage generate synthetic-copper
js "const e=require('$P/production/edl.json');if(!e.clips.filter(c=>c.status==='blocked-collage-pending').length===2)process.exit(1);const b=e.clips.filter(c=>c.status==='blocked-collage-pending');if(b.length!==2)process.exit(1)" && pass "collage scenes are 'blocked-collage-pending' in the EDL" || fail "EDL pending"
js "const c=require('$SKILL/adapters/collage/adapter.config.json');if(c.enabled||c.adapter!=='none'||c.location.verified||Object.entries(c.bindings).some(([k,v])=>!k.startsWith('_')&&v!==null))process.exit(1)" && pass "shipped adapter config is disabled with null bindings (nothing invented)" || fail "adapter config"

step "approval gates before anything is rendered"
refuse "approve render refused before plan approval" $D approve render synthetic-copper --note t
refuse "approve plan refused without --note" $D approve plan synthetic-copper
refuse "render refused without approvals" $D render synthetic-copper
refuse "assemble refused without approvals" $D assemble synthetic-copper
ok "mock adapter selected explicitly" $D collage use-mock synthetic-copper
refuse "mock generate refused until estimate/ledger item exists" $D collage generate synthetic-copper
ok "mock estimate (free ledger items)" $D collage estimate synthetic-copper
ok "mock generate" $D collage generate synthetic-copper
[[ -f "$P/broll/s05.mock.mp4" && -f "$P/broll/s06.mock.mp4" ]] && pass "mock clips written (watermarked placeholders)" || fail "mock clips"
refuse "approve render refused: no preview yet" bash -c "$D approve plan synthetic-copper --note t && $D approve render synthetic-copper --note t"
ok "preview (real motion-graphics stills + contact sheet)" $D preview synthetic-copper
N=$(ls "$P"/motion/previews/16x9/s*.jpg | wc -l); [[ $N -eq 10 && -f "$P/motion/previews/16x9/contact-sheet.jpg" && -f "$P/production/preview/summary.md" ]] && pass "10 motion stills + contact sheet + summary" || fail "preview outputs ($N)"
ok "approve plan" $D approve plan synthetic-copper --note "verification run (synthetic): plan"
ok "approve render" $D approve render synthetic-copper --note "verification run (synthetic): render"
cp "$P/production/plan.json" "$T/plan.keep"
node -e "const f='$P/production/plan.json',p=require(f);p.scenes[0].motion.props.subtitle='edited after approval';require('fs').writeFileSync(f,JSON.stringify(p,null,2))"
refuse "render refused after plan edit (approval stale)" $D render synthetic-copper
cp "$T/plan.keep" "$P/production/plan.json"
refuse "approvals also stale after style edit" bash -c "echo ' ' >> $P/production/style.json && $D approve render synthetic-copper --note t; r=\$?; sed -i '\$ d' $P/production/style.json; exit \$r"
ok "approval current again after restoring files" $D status synthetic-copper

step "cost ledger"
C="$D cost"
ok "request paid item" $C request synthetic-copper --id t-paid --tool "hypothetical-paid-tool" --desc "test only" --scene s05 --estimate 5 --paid true
refuse "gate blocks pending paid item" $C gate synthetic-copper --id t-paid
refuse "approve refused above budget 0" $C approve synthetic-copper --id t-paid --note "t"
refuse "approve refused without note" $C approve synthetic-copper --id t-paid
ok "user raises budget" $C budget synthetic-copper --limit 10 --note "test: budget"
ok "approve within budget" $C approve synthetic-copper --id t-paid --note "test: approved"
ok "gate passes after approval" $C gate synthetic-copper --id t-paid
ok "changed item re-requested" $C request synthetic-copper --id t-paid --tool "hypothetical-paid-tool" --desc "test only CHANGED" --scene s05 --estimate 50 --paid true
refuse "gate blocks item edited after approval" $C gate synthetic-copper --id t-paid
ok "unknown-cost item counts as paid" bash -c "$C request synthetic-copper --id t-unk --tool x --desc y && ! $C gate synthetic-copper --id t-unk"
ok "ledger chain intact" $C verify synthetic-copper
cp "$P/production/cost-log.json" "$T/cost.keep"; sed -i '0,/"estimate": 5/s//"estimate": 6/' "$P/production/cost-log.json"
refuse "tampered ledger detected" $C verify synthetic-copper
cp "$T/cost.keep" "$P/production/cost-log.json"

step "adapter plumbing with a TEST DOUBLE (not the real collage skill)"
DBL="$T/fake-skills/collage-broll-explainers"; mkdir -p "$DBL"
printf -- '---\nname: collage-broll-explainers\ndescription: TEST DOUBLE created by verify.sh\n---\nnot the real skill\n' > "$DBL/SKILL.md"
cat > "$DBL/fake-cli.mjs" <<'JS'
import {spawnSync} from 'node:child_process'; import fs from 'node:fs';
const [op,brief,out]=process.argv.slice(2);
if(op==='probe') process.exit(0);
const b=JSON.parse(fs.readFileSync(brief,'utf8'));
if(op==='estimate'){console.log(JSON.stringify({paid:true,estimate:3,unit:'credits',details:'test double'}));process.exit(0)}
if(op==='generate'){const r=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','color=c=gray:s=1280x720:r=30:d='+b.duration,'-f','lavfi','-i','anullsrc=r=48000:cl=stereo','-t',String(b.duration),'-shortest','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',out]);process.exit(r.status)}
process.exit(2)
JS
DP="$T/synthetic-copper-double"; cp -r "$SKILL/examples/synthetic-documentary" "$DP"
$D init synthetic-copper-double >/dev/null 2>&1; $D synth-vo synthetic-copper-double >/dev/null 2>&1; $D analyze synthetic-copper-double >/dev/null 2>&1
ok "verify location of the double (name check, sha256, no commands inferred)" $D collage verify synthetic-copper-double --path "$DBL"
refuse "enable still refused: bindings not supplied" $D collage enable synthetic-copper-double --confirm
node -e "const f='$DP/production/director.config.json',c=require(f);const j=x=>({argv:['node','$DBL/fake-cli.mjs',...x]});c.collage.bindings={probe:{...j(['probe']),paid:false},estimateCost:{...j(['estimate','{briefFile}']),paid:'unknown'},generate:{...j(['generate','{briefFile}','{out}']),paid:true},collect:{...j(['collect','{briefFile}']),paid:false}};require('fs').writeFileSync(f,JSON.stringify(c,null,2))"
refuse "enable refused without --confirm" $D collage enable synthetic-copper-double
ok "enable with verified location + bindings + --confirm" $D collage enable synthetic-copper-double --confirm
ok "estimate creates PAID ledger items" $D collage estimate synthetic-copper-double
refuse "generate blocked: paid item not approved" $D collage generate synthetic-copper-double
ok "user approves ONE item (budget first)" bash -c "$D cost budget synthetic-copper-double --limit 3 --note 'test' && $D cost approve synthetic-copper-double --id collage-s05 --note 'test approval'"
refuse "second paid item still blocked (budget/approval)" $D cost approve synthetic-copper-double --id collage-s06 --note 'test'
ok "generate approved scene only" $D collage generate synthetic-copper-double --scenes s05
[[ -f "$DP/broll/s05.collage.mp4" ]] && pass "double's clip produced only for approved scene" || fail "double clip"
[[ ! -f "$DP/broll/s06.collage.mp4" ]] && pass "unapproved scene NOT generated" || fail "unapproved scene generated"
js "const s=require('$DP/production/cost-log.json').entries.filter(e=>e.type==='spend');if(s.length!==1||s[0].amount!==3)process.exit(1)" && pass "spend recorded in ledger" || fail "spend entry"

if [[ $QUICK -eq 0 ]]; then
  step "final render + FFmpeg assembly (1080p, synthetic VO, MOCK collage)"
  ok "render (approval → motion-graphics renders → assemble)" $D render synthetic-copper
  F="$(ls "$P"/edit/final/*_director*.mp4 2>/dev/null | head -1)"
  [[ -n "$F" ]] && pass "final: $(basename "$F")" || fail "no final"
  echo "$F" | grep -q "MOCK-COLLAGE" && pass "final is labelled MOCK-COLLAGE" || fail "final not labelled"
  [[ "$(ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,width,height -of csv=p=0 "$F")" == "h264,1920,1080" ]] && pass "h264 1920x1080" || fail "video format"
  [[ "$(ffprobe -v error -select_streams a:0 -show_entries stream=codec_name,sample_rate -of csv=p=0 "$F")" == "aac,48000" ]] && pass "AAC 48 kHz (VO + SFX mixed)" || fail "audio format"
  js "const m=require('$P/production/delivery/manifest.json'),o=m.outputs[0],p=require('$P/production/plan.json');if(Math.abs(o.seconds-p.timing.total)>0.1){console.log('drift',o.seconds,p.timing.total);process.exit(1)}console.log(o.driftSeconds)" && pass "sync: final vs VO timeline drift $(tail -1 $LOG)s (< 0.1 s)" || fail "sync drift"
  js "const m=require('$P/production/delivery/manifest.json');if(!/^[0-9a-f]{64}$/.test(m.outputs[0].sha256)||!m.upstream['motion-graphics'].commit||m.outputs[0].mockCollage.length!==2||!m.unverified.length||!m.hashes.plan)process.exit(1)" && pass "manifest: output SHA-256, upstream commit refs, mock flags, unverified list" || fail "manifest"
  LU=$(ffmpeg -hide_banner -nostats -i "$F" -af ebur128 -f null - 2>&1 | grep "I:" | tail -1 | awk '{print $2}'); awk "BEGIN{exit !($LU > -18 && $LU < -14)}" && pass "loudness ${LU} LUFS (target -16)" || fail "loudness $LU"
  ffmpeg -hide_banner -loglevel error -y -ss 40 -i "$F" -frames:v 1 "$T/frame.jpg" && pass "final decodes" || fail "decode"
  [[ -f "$P/motion/renders/16x9/s06-stat.mov" ]] && ffprobe -v error -select_streams v:0 -show_entries stream=pix_fmt -of csv=p=0 "$P/motion/renders/16x9/s06-stat.mov" | grep -q yuva && pass "'both' scene overlay rendered with alpha" || fail "overlay alpha"
  step "placeholders mode and fallbacks"
  PP="$T/placeholder"; cp -r "$SKILL/examples/synthetic-documentary" "$PP"; $D init placeholder >/dev/null 2>&1; $D synth-vo placeholder >/dev/null 2>&1; $D analyze placeholder >/dev/null 2>&1
  $D protect snapshot placeholder >/dev/null 2>&1; $D preview placeholder >/dev/null 2>&1; $D approve plan placeholder --note "synthetic" >/dev/null 2>&1; $D approve render placeholder --note "synthetic" >/dev/null 2>&1
  refuse "render blocked while collage clips pending (no adapter)" $D render placeholder --formats 16:9
fi

step "REAL collage-broll-explainers (agent-mediated via MaxFusion MCP): contract, gates, ledger, format compatibility"
RC="${COLLAGE_SKILL_DIR:-/home/user/megatroll222/vox-collage-broll}"; REAL=0
if [[ -f "$RC/SKILL.md" ]] && grep -q '^name: collage-broll-explainers$' "$RC/SKILL.md"; then REAL=1; fi
if [[ $REAL -eq 0 ]]; then
  echo "  SKIPPED: upstream clone not found at $RC (set COLLAGE_SKILL_DIR). Everything in this section is UNVERIFIED in this run."
else
  R2="$T/synthetic-real"; cp -r "$SKILL/examples/synthetic-documentary" "$R2"
  ok "init real-contract project" $D init synthetic-real
  ok "collage verify --path (reviewed contract: SKILL.md sha256 + markers + git ref)" $D collage verify synthetic-real --path "$RC"
  js "const c=require('$R2/production/director.config.json').collage.location;if(c.contract.status!=='reviewed'||c.contract.hasScripts||!/^[0-9a-f]{64}$/.test(c.skillMdSha256)||c.commit.indexOf('2e9b8a93')!==0)process.exit(1);console.log(c.branch+'@'+c.commit.slice(0,9))" && pass "contract 'reviewed', no scripts upstream (so no CLI to bind), commit recorded ($(tail -1 $LOG))" || fail "contract content"
  # drift + incompatible detection on COPIES (the real clone is never touched)
  mkdir -p "$T/drift/collage-broll-explainers" "$T/incompat/collage-broll-explainers"
  cp "$RC/SKILL.md" "$T/drift/collage-broll-explainers/"; echo "extra upstream line" >> "$T/drift/collage-broll-explainers/SKILL.md"
  sed 's/maxfusion_generate_video/other_tool/g' "$RC/SKILL.md" > "$T/incompat/collage-broll-explainers/SKILL.md"
  cp -r "$R2" "$T/synthetic-drift"
  ok "verify a drifted copy" $D collage verify synthetic-drift --path "$T/drift/collage-broll-explainers"
  refuse "enable refused on upstream drift (needs re-review)" $D collage enable synthetic-drift --confirm
  ok "verify an incompatible copy" $D collage verify synthetic-drift --path "$T/incompat/collage-broll-explainers"
  js "if(require('$T/synthetic-drift/production/director.config.json').collage.location.contract.status!=='incompatible')process.exit(1)" && pass "missing tool marker → 'incompatible'" || fail "incompatible detection"
  refuse "enable refused without --confirm" $D collage enable synthetic-real
  ok "enable (contract reviewed + --confirm; spends nothing)" $D collage enable synthetic-real --confirm
  ok "status: enabled agent-mediated" bash -c "$D collage status synthetic-real | grep -q '\"state\": \"enabled\"'"
  ok "protect snapshot locks BOTH skills" $D protect snapshot synthetic-real
  js "const l=require('$R2/production/protection/lock.json').skills;const c=l['collage-broll-explainers'];if(!l['motion-graphics']||!c||!/^[0-9a-f]{64}$/.test(c.treeSha256)||c.git.lastCommitTouchingSkill.indexOf('2e9b8a93')!==0)process.exit(1)" && pass "lock holds SHA-256 tree + Git commit for motion-graphics and collage-broll-explainers" || fail "two-skill lock"
  ok "synthetic VO + analyze + build" bash -c "$D synth-vo synthetic-real && $D analyze synthetic-real && $D build synthetic-real"
  ok "packet: Gate-1 inputs, no invented metaphor" bash -c "$D collage packet synthetic-real >$T/packet.json && node -e \"const p=require('$T/packet.json');if(p.length!==2||p.some(x=>'metaphor' in x))process.exit(1);if(p.find(x=>x.sceneId==='s05').fit!=='fits')process.exit(1)\""
  refuse "agent-mode generate does not pretend to generate" bash -c "$D collage generate synthetic-real | grep -q 'ingested'"
  # approval chain (SIMULATED user decisions inside a scratch project; no MaxFusion call is made anywhere)
  refuse "preflight image blocked: Gate 1 not approved" $D collage preflight synthetic-real --scene s05 --op image
  refuse "speech op refused (director owns the VO)" $D collage preflight synthetic-real --scene s05 --op speech
  ok "quote recorded (values as an agent would copy from maxfusion_quote_operations)" $D collage quote synthetic-real --scene s05 --image-credits 15 --video-credits 30
  ok "gate 1 recorded" $D collage gate synthetic-real --scene s05 --gate 1 --metaphor "TEST metaphor" --note "simulated user approval (test)"
  refuse "preflight image blocked: ledger item not approved" $D collage preflight synthetic-real --scene s05 --op image
  refuse "approve refused above budget 0" $D cost approve synthetic-real --id collage-s05-image --note t
  ok "budget + approve image" bash -c "$D cost budget synthetic-real --limit 45 --note t && $D cost approve synthetic-real --id collage-s05-image --note t"
  ok "preflight image passes with exact tool args" bash -c "$D collage preflight synthetic-real --scene s05 --op image | grep -q 'maxfusion_generate_image'"
  refuse "preflight video blocked: Gate 2 not approved" $D collage preflight synthetic-real --scene s05 --op video
  ffmpeg -v error -y -f lavfi -i color=c=0xb54d1c:s=720x1280 -frames:v 1 "$T/still.png"
  ok "gate 2 (still hash recorded)" $D collage gate synthetic-real --scene s05 --gate 2 --still "$T/still.png" --note "simulated"
  ok "approve video" $D cost approve synthetic-real --id collage-s05-video --note t
  refuse "preflight video blocked: upstream model retired, no user decision" $D collage preflight synthetic-real --scene s05 --op video
  refuse "model substitution refused without a note" $D collage model synthetic-real --approve-substitution --to gemini-omni-1.2-flash
  ok "user substitution recorded" $D collage model synthetic-real --approve-substitution --to gemini-omni-1.2-flash --note "simulated user decision"
  ok "preflight video passes (substituted model reported)" bash -c "$D collage preflight synthetic-real --scene s05 --op video | grep -q gemini-omni-1.2-flash"
  echo x >> "$T/still.png"; refuse "preflight video blocked: approved still changed" $D collage preflight synthetic-real --scene s05 --op video
  ok "re-quote with a changed video price" bash -c "$D collage quote synthetic-real --scene s05 --image-credits 15 --video-credits 31"
  refuse "video approval stale after the price changed (hash-bound)" $D cost gate synthetic-real --id collage-s05-video
  ok "unchanged image quote keeps its approval" $D cost gate synthetic-real --id collage-s05-image
  # ingest
  refuse "real ingest refused without Gate approvals (s06)" $D collage ingest synthetic-real --scene s06 --clip "$RC/examples/snowball.mp4" --model gemini-omni-flash
  refuse "real ingest refused: gate/ledger stale for s05" $D collage ingest synthetic-real --scene s05 --clip "$RC/examples/candles.mp4" --model gemini-omni-1.2-flash
  ffmpeg -v error -y -f lavfi -i color=c=gray:s=1280x720:r=30:d=5 -c:v libx264 -pix_fmt yuv420p "$T/wide.mp4"
  refuse "clip violating the skill's delivery spec (16:9) rejected" $D collage ingest synthetic-real --scene s05 --clip "$T/wide.mp4" --fixture
  ok "FIXTURE ingest: real upstream example output (s05)" $D collage ingest synthetic-real --scene s05 --clip "$RC/examples/candles.mp4" --fixture
  ok "FIXTURE ingest: real upstream example output (s06)" $D collage ingest synthetic-real --scene s06 --clip "$RC/examples/snowball.mp4" --fixture
  js "const r=require('$R2/production/collage/results.json');for(const k of ['s05','s06']){const x=r[k];if(!x.fixture||x.spec.audioStreams!==0||x.spec.size!=='720x1280'||x.spec.fps!==24||x.droppedAudio&&0)process.exit(1)}console.log('ok')" && pass "ingested: fixture-flagged, 720x1280 24fps, audio stripped by the skill's own step" || fail "ingest record"
  [[ "$(sha256sum "$RC/examples/candles.mp4" | cut -d' ' -f1)" == "$(sha256sum "$R2/broll/collage/s05/final-5s.mp4" | cut -d' ' -f1)" ]] && pass "original kept byte-identical (read-only copy)" || fail "original altered"
  ok "no spend recorded anywhere" bash -c "$D cost status synthetic-real | grep -q '\"spent\": 0'"
  ok "ledger chain intact" $D cost verify synthetic-real
  # format compatibility of real-format clips with the assembler
  cat > "$T/conform.mjs" <<JS
import * as C from '$HERE/lib/collage-contract.mjs';
const clip='$R2/broll/collage/s05/final-5s-noaudio.mp4'; const bad=[];
for (const [n,W,H,al,exp] of [['16x9c',1920,1080,'center',[656,0,608,1080]],['16x9r',1920,1080,'right',[1312,0,608,1080]],['9x16',1080,1920,'center',[0,0,1080,1920]],['1x1',1080,1080,'center',[236,0,608,1080]]]) {
  const r=C.conform({clip,out:'$T/cf_'+n+'.mp4',W,H,fps:30,dur:7,align:al}); const i=C.probeClip('$T/cf_'+n+'.mp4');
  if(i.width!==W||i.height!==H||Math.abs(i.fps-30)>0.01||Math.abs(i.seconds-7)>0.1||i.audioStreams!==1) bad.push(n+' media '+JSON.stringify(i));
  if(JSON.stringify(r.placedAt)!==JSON.stringify(exp)) bad.push(n+' placement '+r.placedAt);
  if(r.heldSeconds!==2) bad.push(n+' hold');
}
const s=C.conform({clip,out:'$T/cf_short.mp4',W:1920,H:1080,fps:30,dur:3.5}); if(s.truncatedSeconds!==1.5) bad.push('truncation not reported');
if(bad.length){console.log(bad.join('\n'));process.exit(1)}
JS
  ok "conform to 16:9 / 9:16 / 1:1 keeps the whole 9:16 composition (contain, fps, silent track, hold, truncation reported)" node "$T/conform.mjs"
  # whole-composition proof: the hand/candles stay inside the placed rectangle; the pad is flat paper colour
  ffmpeg -v error -y -ss 4.5 -i "$T/cf_16x9c.mp4" -frames:v 1 "$T/cf.png"
  js "const {spawnSync}=require('child_process');const px=(x,y)=>[...spawnSync('ffmpeg',['-v','error','-i','$T/cf.png','-vf','crop=1:1:'+x+':'+y+',format=rgb24','-f','rawvideo','-']).stdout];const a=px(100,500),b=px(1820,500);if(a.some((v,i)=>Math.abs(v-b[i])>6)||a[0]<120)process.exit(1);console.log(a+' | '+b)" && pass "padding is a uniform paper colour on both sides ($(tail -1 $LOG))" || fail "padding uniformity"
  if [[ $QUICK -eq 0 ]]; then
    ok "preview" $D preview synthetic-real
    ok "approve plan + render (simulated user approvals)" bash -c "$D approve plan synthetic-real --note 'verification (synthetic)' && $D approve render synthetic-real --note 'verification (synthetic)'"
    ok "render + assemble with real-format collage clips" $D render synthetic-real --format 16:9
    FINAL="$(ls "$R2"/edit/final/*_director*FIXTURE-COLLAGE.mp4 2>/dev/null | head -1)"
    [[ -n "$FINAL" ]] && pass "final labelled FIXTURE-COLLAGE: $(basename "$FINAL")" || fail "final not labelled"
    js "const m=require('$R2/production/delivery/manifest.json');const o=m.outputs[0];if(Math.abs(o.driftSeconds)>0.1||o.fixtureCollage.length!==2||o.collageConform.length!==2||!m.upstream['collage-broll-explainers'].commit.startsWith('2e9b8a93')||m.cost.spent!==0||!m.unverified.some(x=>x.includes('REAL collage generation')))process.exit(1);console.log('drift '+o.driftSeconds)" && pass "manifest: fixtures flagged, conform recorded, both upstream commits, spend 0, 'no real generation' listed ($(tail -1 $LOG))" || fail "manifest"
    ok "final decodes, 1080p, 48k AAC" bash -c "ffprobe -v error -show_entries stream=codec_name,width,height,sample_rate -of csv=p=0 '$FINAL' | tr '\n' ' ' | grep -q 'h264,1920,1080.*aac' && ffmpeg -v error -i '$FINAL' -f null -"
    ok "protect verify after render (both skills unchanged)" $D protect verify synthetic-real
  fi
  [[ "$(git -C "$RC" status --porcelain | wc -l)" == "0" ]] && pass "upstream clone untouched (clean working tree)" || fail "upstream clone modified"
fi

step "protection and credit policy"
ok "protect verify still clean after the whole run" $D protect verify synthetic-copper
AFTER_MG="$(treehash "$MGSKILL")"; AFTER_STATUS="$(git -C "$ROOT" status --porcelain -- .claude/skills/motion-graphics | wc -l)"
[[ "$BEFORE_MG" == "$AFTER_MG" && "$BEFORE_STATUS" == "$AFTER_STATUS" ]] && pass "motion-graphics byte-identical before/after ($AFTER_MG)" || fail "motion-graphics changed!"
if grep -rInE "\bfetch\(|axios|https?\.request\(|XMLHttpRequest|net\.connect|WebSocket" "$HERE" "$SKILL/adapters" --include=*.mjs 2>/dev/null | grep -q .; then fail "network client found in director code"; else pass "no network client anywhere in director code"; fi
if grep -rInE "higgsfield|maxfusion|generate_image|generate_video" "$HERE" "$SKILL/adapters" --include=*.mjs 2>/dev/null | grep -vE "collage-agent.mjs|collage-contract.mjs|agent-adapter.mjs" | grep -q .; then fail "paid-service name outside the agent-mediated collage files"; else pass "paid-service names appear only as instruction text in the agent-mediated collage files (no client)"; fi
[[ -z "$(git -C "$ROOT" status --porcelain -- .claude/skills/collage-broll-explainers 2>/dev/null)" && ! -e "$ROOT/.claude/skills/collage-broll-explainers" ]] && pass "no collage-broll-explainers files created or touched" || fail "collage skill path touched"

printf '\n\033[1mResult: %d passed, %d failed\033[0m\n' "$PASS" "$FAIL"
cat <<MSG

UNVERIFIED in this run:
  - REAL generation: no maxfusion_generate_image / maxfusion_generate_video / upload call was made (credits are never spent here)
  - real-generated clips: tests use the upstream repo's own example MP4s (real outputs of the real skill) as FIXTURES, labelled FIXTURE-COLLAGE
  - the MaxFusion connector's behaviour at generation time (job polling, asset URLs, upload sessions); only read-only calls were made
  - the upstream video model gemini-omni-flash is reported RETIRED by the connector; substitution needs the user's explicit decision
  - $( [[ ${REAL:-0} -eq 1 ]] && echo "upstream clone was found and used" || echo "UPSTREAM CLONE NOT FOUND: the whole real-contract section was skipped" )
See reference/verification-status.md
MSG
[[ $KEEP -eq 1 ]] && echo "outputs kept in $T" || rm -rf "$T"
[[ $FAIL -eq 0 ]]
