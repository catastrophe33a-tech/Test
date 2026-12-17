# Sample project — "The Lithium Triangle" (synthetic)

**All numbers, quotes, documents and illustrations here are synthetic**, invented to exercise the skill.
Geography is real (Natural Earth, public domain). Do not reuse the figures as facts.

It uses all 13 scene types, every transition, camera moves, parallax collage, SFX cues and
per-format overrides, so it doubles as a reference storyboard.

Try it:
```bash
cp -r .claude/skills/motion-graphics/examples/sample-project video-projects/sample-lithium
MG=.claude/skills/motion-graphics/scripts/mg.mjs
node $MG sfx sample-lithium
node $MG preview sample-lithium --formats 16:9,9:16,1:1
# show previews, get approval, then:
node $MG approve sample-lithium --note "approved by <name>"
node $MG render sample-lithium --formats 16:9
```
`edit/edl.json` interleaves motion scenes with `broll/broll-0N.mp4` (synthetic clips that `verify.sh`
creates with FFmpeg's test source) and overlays the alpha lower third.

`motion/previews/<format>/contact-sheet.jpg` are committed so you can see the expected output without rendering.
