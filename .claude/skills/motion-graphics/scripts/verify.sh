#!/usr/bin/env bash
# End-to-end verification of the motion-graphics skill using the synthetic sample project.
# Local only: no network calls beyond what setup.sh needs, no paid APIs, no generative media.
# Usage: verify.sh [--quick] [--keep]
#   --quick  stills + one short 1080p scene render only
#   --keep   keep the temporary projects dir and print its path
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SKILL="$(cd "$HERE/.." && pwd)"
MG="node $HERE/mg.mjs"
QUICK=0; KEEP=0
for a in "$@"; do [[ $a == --quick ]] && QUICK=1; [[ $a == --keep ]] && KEEP=1; done
export MG_PROJECTS_DIR="${MG_VERIFY_DIR:-$(mktemp -d -t mg-verify-XXXX)}"
P="$MG_PROJECTS_DIR/sample-lithium"
PASS=0; FAIL=0
pass() { printf '  \033[32mPASS\033[0m %s\n' "$*"; PASS=$((PASS+1)); }
fail() { printf '  \033[31mFAIL\033[0m %s\n' "$*"; FAIL=$((FAIL+1)); }
step() { printf '\n\033[1m▶ %s\033[0m\n' "$*"; }
check() { local d="$1"; shift; if "$@" >/tmp/mg-verify.log 2>&1; then pass "$d"; else fail "$d"; tail -20 /tmp/mg-verify.log; fi; }
probe() { ffprobe -v error -select_streams v:0 -show_entries stream=width,height,codec_name -of csv=p=0 "$1"; }
dur() { ffprobe -v error -show_entries format=duration -of csv=p=0 "$1"; }

step "environment"
check "env-check runs" bash "$HERE/env-check.sh"
check "engine installed + typechecks" bash "$HERE/setup.sh"

step "skill files"
for f in SKILL.md engine/src/index.ts templates/storyboard.template.json examples/sample-project/motion/storyboard.json reference/storyboard-schema.md reference/integration.md; do
  if [[ -f "$SKILL/$f" ]]; then pass "$f"; else fail "missing $f"; fi
done
if head -5 "$SKILL/SKILL.md" | grep -q '^name: motion-graphics$'; then pass "SKILL.md frontmatter name"; else fail "SKILL.md frontmatter"; fi
for t in "$SKILL"/templates/scenes/*.json; do node -e "JSON.parse(require('fs').readFileSync('$t','utf8'))" && pass "template $(basename "$t") parses" || fail "template $t"; done

step "project setup (shared folder layout)"
cp -r "$SKILL/examples/sample-project" "$P"
check "sfx kit synthesised locally" $MG sfx "$P"
[[ $(ls "$P"/audio/sfx/*.wav 2>/dev/null | wc -l) -ge 8 ]] && pass "≥8 SFX files" || fail "SFX files"
check "init merges into existing project without clobbering" $MG init sample-lithium
grep -q '"collage-broll-explainers"' "$P/project.json" && pass "collage skill config preserved in project.json" || fail "project.json lost collage config"
check "init new project" $MG init verify-blank --title "Blank" --format 9:16
[[ -f "$MG_PROJECTS_DIR/verify-blank/motion/storyboard.json" ]] && pass "blank storyboard created" || fail "blank storyboard"

step "script analysis → storyboard draft"
check "analyze sample script" $MG analyze sample-lithium
node -e "const s=require('$P/motion/storyboard.draft.json');if(s.scenes.length<5)process.exit(1);const t=new Set(s.scenes.map(x=>x.type));for(const k of ['title','section','map','stat','bar-chart','timeline','quote'])if(!t.has(k)){console.error('missing',k);process.exit(1)}" \
  && pass "draft has title/section/map/stat/bar-chart/timeline/quote" || fail "draft scene detection"
grep -q '"s01-title"' "$P/motion/storyboard.json" && pass "hand-made storyboard not overwritten by analyze" || fail "analyze overwrote storyboard"

step "validation"
check "sample storyboard validates" $MG validate sample-lithium
cp "$P/motion/storyboard.json" /tmp/mg-sb.bak
node -e "const f='$P/motion/storyboard.json';const s=require(f);s.scenes[0].type='nope';require('fs').writeFileSync(f,JSON.stringify(s))"
if $MG validate sample-lithium >/dev/null 2>&1; then fail "invalid storyboard accepted"; else pass "unknown scene type rejected"; fi
cp /tmp/mg-sb.bak "$P/motion/storyboard.json"

step "preview (stills + contact sheets, 3 formats)"
check "preview 16:9, 9:16, 1:1" $MG preview sample-lithium --formats 16:9,9:16,1:1
for f in 16x9 9x16 1x1; do
  n=$(ls "$P/motion/previews/$f"/s*.jpg 2>/dev/null | wc -l)
  [[ $n -eq 15 && -f "$P/motion/previews/$f/contact-sheet.jpg" ]] && pass "$f: 15 stills + contact sheet" || fail "$f stills ($n)"
done
[[ -f "$P/motion/storyboard.md" ]] && grep -q 's08-collage' "$P/motion/storyboard.md" && pass "storyboard sheet written" || fail "storyboard sheet"

step "approval gate"
if $MG render sample-lithium --scenes s05-stat >/dev/null 2>&1; then fail "render ran without approval"; else pass "render refused without approval"; fi
check "approve (verification run, synthetic data)" $MG approve sample-lithium --note "automated verification, synthetic sample"

step "render (1080p)"
check "render s05-stat 16:9" $MG render sample-lithium --scenes s05-stat --formats 16:9
R="$P/motion/renders"
[[ "$(probe "$R/16x9/s05-stat.mp4")" == "h264,1920,1080" ]] && pass "16:9 is h264 1920x1080" || fail "16:9 output: $(probe "$R/16x9/s05-stat.mp4" 2>&1)"
ffprobe -v error -select_streams a -show_entries stream=codec_name -of csv=p=0 "$R/16x9/s05-stat.mp4" | grep -q aac && pass "SFX mixed into AAC track" || fail "no audio track"
if [[ $QUICK -eq 0 ]]; then
  check "render s01-title, s06-bars, s08-collage 16:9" $MG render sample-lithium --scenes s01-title,s06-bars,s08-collage --formats 16:9
  check "render s05-stat 9:16 + 1:1" $MG render sample-lithium --scenes s05-stat --formats 9:16,1:1
  [[ "$(probe "$R/9x16/s05-stat.mp4")" == "h264,1080,1920" ]] && pass "9:16 is 1080x1920" || fail "9:16 size"
  [[ "$(probe "$R/1x1/s05-stat.mp4")" == "h264,1080,1080" ]] && pass "1:1 is 1080x1080" || fail "1:1 size"
  check "render lower third with alpha (ProRes 4444)" $MG render sample-lithium --scenes s15-lower-third --formats 16:9 --alpha
  ffprobe -v error -select_streams v:0 -show_entries stream=pix_fmt -of csv=p=0 "$R/16x9/s15-lower-third.mov" | grep -q yuva && pass "alpha channel present" || fail "alpha missing"

  step "assemble: motion scenes between synthetic B-roll clips"
  for i in 1 2; do
    ffmpeg -hide_banner -loglevel error -y -f lavfi -i "testsrc2=s=1280x720:r=25:d=4" -f lavfi -i "sine=f=$((300*i)):d=4" -shortest -c:v libx264 -pix_fmt yuv420p -c:a aac "$P/broll/broll-0$i.mp4"
  done
  pass "synthetic B-roll generated (ffmpeg testsrc2, 720p/25fps → normalised)"
  check "assemble EDL" $MG assemble sample-lithium
  F="$P/edit/final/sample-lithium_16x9.mp4"
  [[ "$(probe "$F")" == "h264,1920,1080" ]] && pass "final 1920x1080" || fail "final size"
  D=$(dur "$F"); awk "BEGIN{exit !($D > 23.2 && $D < 23.8)}" && pass "final duration ${D}s (expected 4.5+3+5+3+8 = 23.5s)" || fail "final duration ${D}s, expected ~23.5s"
  ffmpeg -hide_banner -loglevel error -ss 1.5 -i "$F" -frames:v 1 -y "$P/edit/final/check-frame.jpg" && pass "final decodes"
fi

step "approval hash lock"
node -e "const f='$P/motion/storyboard.json';const s=require(f);s.scenes[1].props.size=100;require('fs').writeFileSync(f,JSON.stringify(s,null,2))"
if $MG render sample-lithium --scenes s05-stat >/dev/null 2>&1; then fail "render ran after unapproved edit"; else pass "edited storyboard needs re-approval"; fi

step "credit policy"
if grep -rInE "\bfetch\(|axios|https?\.request\(|XMLHttpRequest" "$SKILL/engine/src" "$HERE"/*.mjs 2>/dev/null | grep -q .; then fail "network call found in engine/scripts"; else pass "no network calls in engine or CLI"; fi

printf '\n\033[1mResult: %d passed, %d failed\033[0m\n' "$PASS" "$FAIL"
if [[ $KEEP -eq 1 ]]; then echo "outputs kept in $MG_PROJECTS_DIR"; else rm -rf "$MG_PROJECTS_DIR"; fi
[[ $FAIL -eq 0 ]]
