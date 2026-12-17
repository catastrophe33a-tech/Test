---
name: motion-graphics
description: Professional motion graphics production for documentary, political analysis, educational and editorial videos. Turns a narration script into a storyboard and locally rendered scenes — kinetic typography, animated charts and statistics, geopolitical maps, editorial paper-cutout collage, cinematic titles and section cards, timelines, diagrams, arrows, highlights, camera moves, SFX and voiceover sync — in 16:9, 9:16 and 1:1 up to 1080p, using Remotion, SVG, CSS and FFmpeg. Use when the user asks for motion graphics, animated text/titles, explainer graphics, data animations, map animations, lower thirds, or motion scenes to cut between B-roll clips (works alongside collage-broll-explainers). Renders locally, so it never spends generation credits.
---

# Motion Graphics

A data-driven production system: **every scene is JSON** (text, numbers, timing, colours, transitions,
camera, SFX) rendered by a reusable Remotion engine. Text stays editable, animation stays configurable,
and the same storyboard renders in 16:9, 9:16 and 1:1.

```
.claude/skills/motion-graphics/
├── SKILL.md                    ← this file
├── engine/                     ← Remotion app (React/SVG/CSS), node_modules not committed
│   └── src/{components,scenes,lib}/   reusable animation components + 13 scene templates
├── scripts/
│   ├── mg.mjs                  ← CLI: init · analyze · validate · sheet · preview · approve · render · assemble · sfx
│   ├── env-check.sh            ← inspect the environment first
│   ├── setup.sh                ← install engine deps (npm, local)
│   ├── make-sfx.sh             ← synthesise an SFX kit with FFmpeg (no downloads)
│   └── verify.sh               ← end-to-end functional test on synthetic data
├── templates/                  ← storyboard template + one JSON snippet per scene type
├── reference/                  ← storyboard-schema.md · motion-design.md · integration.md
└── examples/sample-project/    ← complete synthetic project (all 13 scene types)
```

`MG=.claude/skills/motion-graphics/scripts/mg.mjs` below; run commands from the repository root.

---

## Credit policy (non-negotiable)

1. **Everything in this skill renders locally.** Typography, charts, maps, diagrams, timelines, collage
   layouts, transitions and SFX are made with Remotion/SVG/CSS/FFmpeg. Never call a paid image, video,
   voice or music generation API (Higgsfield, Maxfusion or any other) for them.
2. **Never consume credits without explicit approval.** If a scene genuinely needs generated media (e.g. a
   photoreal image no local asset can provide), stop, say what you would generate, with which tool and the
   estimated cost, and wait for an explicit yes for that specific item. Approval does not carry over to other
   items. Prefer assets the user supplies or that collage-broll-explainers already produced.
3. Do not generate paid media during installation, testing or previews. `verify.sh` uses synthetic data only.

---

## Step 0 — Inspect the environment (always first)

```bash
bash .claude/skills/motion-graphics/scripts/env-check.sh   # node, ffmpeg encoders, browser, CPU/RAM, fonts, RTL, collage skill
bash .claude/skills/motion-graphics/scripts/setup.sh       # npm install in engine/ (idempotent) + typecheck
```

Choose the pipeline from the report:

| Situation | Use |
|---|---|
| Node ≥18 + a Chromium/headless shell (normal) | Remotion engine for everything (default) |
| No browser and no network to fetch one | FFmpeg-only: `drawtext`/`overlay` for simple titles + lower thirds; tell the user what is degraded |
| Memory < 3 GB | `--scale 0.5` previews, `--concurrency 1` renders |
| No `prores_ks` encoder | overlays as WebM VP9 alpha (re-encode the ProRes step), or render on a solid background |
| Arabic/Hebrew script | set `meta.direction: "rtl"`; check `env-check` lists an Arabic-capable font |

The engine automatically uses `/opt/pw-browsers/chromium_headless_shell` when present (override with
`MG_BROWSER=/path/to/chrome`), so no browser download is needed in cloud sessions.

---

## Shared project folder (compatible with collage-broll-explainers)

Projects live in `video-projects/<slug>/` at the repo root (override: `MG_PROJECTS_DIR`). Both skills
use the same folder; this skill only ever writes inside `motion/`, `audio/sfx/`, `edit/` and merges its
own key into `project.json`.

```
video-projects/<slug>/
├── project.json        shared manifest: title, formats, fps, paths, per-skill settings (merged, never clobbered)
├── script.md           narration script (source of truth for VO)
├── assets/             images, cutouts/, textures/, logos/ — shared by both skills
├── audio/              vo/, music/, sfx/ (sfx kit synthesised locally)
├── broll/              B-roll / collage clips (collage-broll-explainers output goes here)
├── data/               CSV/JSON behind every chart (keep sources here)
├── motion/             storyboard.json · storyboard.md · previews/ · renders/<format>/ · APPROVED.json
└── edit/               edl.json (B-roll + motion interleave) · final/
```

Rules:
- **Never modify the collage-broll-explainers skill** (`.claude/skills/collage-broll-explainers/` or
  `~/.claude/skills/...`). Read its SKILL.md if present to learn where it writes, and point
  `project.json → paths` at those folders instead of moving its files.
- `mg.mjs init <slug>` on an existing project only creates missing folders/files.
- Asset paths in storyboards are **project-relative** (`assets/cutouts/x.png`); the project folder is
  the Remotion public dir.

Details and EDL format: `reference/integration.md`.

---

## Workflow

### 1. Analyse the supplied script
Save the script to `video-projects/<slug>/script.md` (`## ` headings = chapters), then:
```bash
node $MG init <slug> --title "..." --format 16:9      # creates/merges the shared folder, SFX kit
node $MG analyze <slug> [--wpm 150]                   # → motion/storyboard.draft.json + edit/edl.draft.json
```
`analyze` estimates VO timing per paragraph and flags candidates: figures → stat/bar-chart, values over
years → line-chart, ≥3 dates → timeline, countries/regions → map, quotations → quote, causal language →
diagram, short punchy lines → kinetic, long narrative → **B-roll slot** (for collage-broll-explainers).
It is a draft: read the script yourself and fix it.

### 2. Identify sections requiring motion graphics
Motion graphics earn their place when the viewer must **see** something the footage cannot show:
numbers, comparisons, change over time, geography, structure, sequence, a quote or document. Narrative,
emotion and place usually stay B-roll. Target roughly one graphic every 10–25 s in long-form; denser for
9:16 shorts. Never invent data: every number needs a source in `data/` and a `source` prop on screen. If
the user provides no data, ask, or label the scene clearly as illustrative.

### 3. Create the scene-by-scene storyboard
Edit `motion/storyboard.json` (schema: `reference/storyboard-schema.md`; copy snippets from
`templates/scenes/*.json`). Each scene: `id`, `type`, `duration` (s), `props`, optional `transition`,
`camera`, `sfx`, `vo`, `notes`, `overrides` (per format).
```bash
node $MG validate <slug>     # schema, unknown types, missing assets, VO longer than scene, TODOs, long titles
node $MG sheet <slug>        # motion/storyboard.md — the table you show the user
```

### 4. Define animation timing and transitions
- Scene duration ≥ its VO line (validate warns at 150 wpm) + ~0.5 s hold.
- Lock words to the voiceover with `kinetic.props.words[].at` (seconds from scene start). With real VO
  timestamps (e.g. a transcript JSON the user supplies), copy word start times minus the scene start.
- Put SFX on the frame the motion lands: `sfx: [{at, src, gain}]`; kit: `whoosh`, `swoosh-down`, `pop`,
  `click`, `tick`, `impact`, `riser`, `type`, `paper` (or any project-relative file).
- Transitions (`fade`, `slide`, `push`, `wipe`, `flash`, `paper`, `none`) overlap scenes by their
  duration; keep 0.3–0.6 s. Easing defaults and timing rules: `reference/motion-design.md`.

### 5. Generate a preview
```bash
node $MG preview <slug> --formats 16:9,9:16,1:1   # one hero still per scene + contact sheet per format (~10 s)
node $MG preview <slug> --video                   # + half-resolution MP4 of the full sequence
```
Look at every contact sheet yourself (Read the JPG) before showing it: check text overflow, overlaps,
safe areas, contrast, and that 9:16/1:1 still read. Fix with `overrides` (scene) or per-layer format keys
(collage) and re-preview. Then send the user `motion/previews/<fmt>/contact-sheet.jpg`, `preview.mp4`
and `motion/storyboard.md`.

### 6. Wait for user approval
**Stop here.** Ask the user to approve the storyboard and preview, or request changes. Do not render final
scenes on your own initiative. When they approve:
```bash
node $MG approve <slug> --note "approved by user: <what they said>"
```
Approval is hash-locked to `storyboard.json`: any later edit makes `render` refuse until re-previewed and
re-approved.

### 7. Render the approved scenes
```bash
node $MG render <slug> --formats 16:9            # every scene as its own clip → motion/renders/16x9/<id>.mp4
node $MG render <slug> --full                    # whole sequence with transitions → motion/renders/16x9/full.mp4
node $MG render <slug> --scenes s15-lower-third --alpha   # ProRes 4444 .mov with alpha, for overlays on B-roll
```
H.264 CRF 18, yuv420p, AAC 48 kHz, 30 fps, 1920×1080 / 1080×1920 / 1080×1080. `--scale 0.5` for
drafts, `--concurrency N` to tune (defaults to CPU count).

### 8. Export and organise final assets
```bash
node $MG assemble <slug> [--format 16:9]   # edit/edl.json → edit/final/<slug>_16x9.mp4
```
The EDL interleaves `broll` clips and `motion` scenes in any order, can overlay alpha renders on B-roll,
normalises resolution/fps/audio, and concatenates with FFmpeg. `motion/renders/manifest.json` lists every
output (format, scene, size, duration). Deliver: final MP4(s), per-scene clips (for the editor's NLE),
alpha overlays, `storyboard.md`, and the `data/` sources.

---

## Scene catalogue

| type | use for | key props |
|---|---|---|
| `title` | cinematic opener | `kicker`, `title` (\n = line), `subtitle`, `letterbox`, `serif` |
| `section` | chapter card | `number`, `label`, `title` |
| `kinetic` | kinetic typography | `words[{text,at,emphasis}]` or `text` (+`wps`; `*word*` = emphasis), `style`: rise·pop·slide·mask·typewriter·blur·stomp |
| `stat` | one big number | `value`, `prefix`, `suffix`, `decimals`, `label`, `delta`, `caption`, `source` |
| `bar-chart` | comparison | `data[{label,value,highlight}]`, `unit`, `sort`, `title`, `source` |
| `line-chart` | change over time | `series[{name,points[[x,y]]}]`, `annotations[{x,label}]`, `yMin/yMax/yTicks/xTicks` |
| `map` | geopolitics, location | `from`/`to` (`{center:[lon,lat],zoom}` or `{focus:[countries]}`), `highlight[]`, `pins[]`, `arrows[]`, `dimOthers` |
| `collage` | editorial paper cut-outs | `layers[{src|color+text, x,y,w,aspect,rotate,depth,at,enter,tear,mono,halftone,tape}]`, `headline`, `parallax` |
| `timeline` | sequence of events | `events[{date,label,highlight}]`, `start`, `per` |
| `diagram` | structure, cause → effect | `nodes[{id,label,sub,x,y,accent}]`, `edges[{from,to,label,dashed}]` |
| `quote` | pull quote | `text`, `highlight[]`, `attribution` |
| `document` | highlighted document excerpt | `header`, `paragraphs[]`, `highlights[{text,at}]`, `zoom` |
| `lower-third` | name/role over B-roll | `name`, `role` (render with `--alpha`) |

Every scene also accepts `camera` (`from`/`to` `{x,y,scale,rotate}`, `ease`, `drift`), `background`
(`theme`·`paper`·`transparent`·any colour) and `overrides: {"9:16": {...props}}`. Themes:
`editorial-dark` (default), `paper-light`, `explainer-blue`; override any colour/font in `storyboard.theme`.

Maps use bundled Natural Earth geometry (`world-atlas`, public domain) — no tile servers, no API keys.
Country names follow Natural Earth (`United States of America`, `Dem. Rep. Congo`…); common aliases (USA,
UK, DRC, UAE…) work. When depicting disputed borders, say on screen that boundaries are approximate/illustrative.

---

## Reusable components (engine/src/components)

`KineticWords`, `MaskLine`, `Highlight`, `Appear` (Text.tsx) · `DrawArrow`, `DrawCircle` (Arrow.tsx) ·
`Cutout` torn-paper layer (Cutout.tsx) · `Camera`, `useParallax` (Camera.tsx) · `Backdrop`, `PaperTexture`,
`FinishingLayer` grain + vignette (Backdrop.tsx) · `SfxTrack` · custom `flash` and `paper` transitions.
Helpers: `tween(t, start, dur, from, to, ease)` in seconds, named eases in `lib/easing.ts`, `useLayout()`
gives `u` (1 design px on a 1080 short side) so sizes hold across aspect ratios.

To add a scene type: write `engine/src/scenes/MyScene.tsx` (`React.FC<{props, duration}>`, use `useT()`
and `useLayout()`), register it in `scenes/registry.tsx`, add `templates/scenes/my-scene.json`, document
its props in `reference/storyboard-schema.md`, run `npx tsc --noEmit` in `engine/` and `verify.sh --quick`.

---

## Verification

```bash
bash .claude/skills/motion-graphics/scripts/verify.sh          # full: ~3–4 min on 4 CPUs
bash .claude/skills/motion-graphics/scripts/verify.sh --quick  # stills + one 1080p scene
```
Copies the synthetic sample to a temp folder and checks: env, typecheck, templates, init/merge, script
analysis, validation (including rejection), 45 preview stills across 3 formats, approval gate, 1080p
renders in all formats, SFX audio track, alpha overlay, EDL assembly with synthetic B-roll, hash lock, and
the absence of network calls. No paid APIs, no generated media.

## Troubleshooting

- *"engine not installed"* → `scripts/setup.sh`.
- Browser launch fails → `MG_BROWSER=/path/to/chrome-headless-shell`; check `env-check.sh`.
- Text overflows in 9:16 → shorter copy via `overrides["9:16"]`, smaller `size`, or split the scene.
- Map frames the wrong area → use explicit `to: {center, zoom}`; `focus` fits mainland polygons only.
- Images not found → paths are relative to the project folder; `validate` lists missing files.
- Remotion licence: free for individuals and companies of up to 3 people; larger companies need a
  Remotion company licence — mention this to the user if they are a business.
