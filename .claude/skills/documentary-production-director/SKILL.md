---
name: documentary-production-director
description: Orchestrates a whole documentary video pipeline — script analysis, scene-by-scene production plan, allocation of each scene to Motion Graphics, Collage B-roll or both, one shared visual identity, voiceover-synchronised timing, a unified edit decision list, FFmpeg assembly with VO mix and loudness — on top of the motion-graphics skill and an optional collage-broll-explainers adapter. Use when the user wants an end-to-end documentary/explainer production plan or assembly rather than a single graphic, asks to combine motion graphics with collage B-roll, or wants approval gates before paid generation and final rendering. Never modifies the other skills; the collage adapter stays disabled until its real skill location is verified.
---

# Documentary Production Director

A producer-level layer. It does **not** re-implement graphics or collage; it plans, routes, times, gates
and assembles, and delegates rendering to the **motion-graphics** skill (via its CLI) and to a **collage
adapter** (disabled by default).

```
.claude/skills/documentary-production-director/
├── SKILL.md
├── scripts/director.mjs        CLI (run `node director.mjs help`)
├── scripts/lib/                plan · protect · cost · adapters · util · collage-contract · collage-agent
├── scripts/verify.sh           synthetic end-to-end verification
├── adapters/collage/           upstream.lock.json (reviewed real contract) · agent-adapter · DISABLED default config · bindings plumbing
├── adapters/mock/              free MOCK adapter that tests the interface with watermarked placeholders
├── templates/style.template.json
├── reference/                  pipeline.md · adapter-interface.md · collage-integration.md · verification-status.md
└── examples/synthetic-documentary/   fully synthetic project
```
`D="node .claude/skills/documentary-production-director/scripts/director.mjs"` — run from the repo root.

## Hard rules

1. **Never modify, move, rename or delete another skill or its backups** (`motion-graphics`,
   `collage-broll-explainers`, any `*.skill` / `*.bak` / backup folder / Git ref). The director only reads them.
   `protect snapshot` records SHA-256 of every file, the Git remote/branch/commit and any backups it finds;
   `protect verify` is checked before approval and before every render. Drift stops the pipeline.
2. **No paid API calls, ever, from the director.** It contains no client for any generation service. Anything
   that could consume credits must be a ledger item the user approved (`cost …`) and pass `cost gate`.
   Never approve on the user's behalf; `--note` must quote their approval.
3. **Two human gates:** `approve plan` (after reading plan.md) and `approve render` (after the preview).
   Both are hash-locked; editing the plan, style, storyboard or EDL afterwards makes them stale.
4. **Do not assume the collage skill exists, where it lives, or what it can do.** Locate and verify it first
   (below). Never invent its commands, paths, APIs or capabilities. Until then, collage scenes are
   *pending* and the final cannot be rendered without explicit `--allow-placeholders`.
5. Local-first: charts, maps, type, transitions, SFX, mixing are all rendered locally.

## Phase 0 — inspect (always first)

```bash
$D discover                      # motion-graphics path + Git ref; searches EVERY branch/tag/worktree/user dir for the collage skill
$D discover --repo <path>        # also search another checked-out repository (must be attached/cloned by you)
```
Report to the user: where each skill lives (repo, **branch**, commit), whether backups exist, what was not
found. Skills may be in different branches or repositories — never assume. If the collage skill is on another
branch/repo, ask the user to attach it, then `collage verify`.

## Workflow

```bash
$D init <slug> --title "…" --format 16:9        # shared project folder (motion-graphics layout + production/)
$D protect snapshot <slug>                       # SHA-256 + Git refs of upstream skills → production/protection/lock.json
$D protect backup <slug>                         # optional read-only tarball of each upstream skill (additive)
```
1. **Identity** — edit `production/style.json` (palette, fonts, texture, pacing). It feeds the motion theme
   (`storyboard.theme`) and a neutral `style.export.json` for any B-roll adapter. `analyze` flags off-palette colours.
2. **Script + voiceover** — `script.md` (`# title`, `## chapters`). Optional VO timing at
   `audio/vo/timing.json` (`{"words":[{"word","start","end"}]}` or `{"segments":[…]}`; Whisper-style). ASR
   differences are tolerated by LCS alignment (<80 % match = error). Without a file, timing is *estimated*.
3. `$D analyze <slug>` → `production/plan.json`, `plan.md`, `timing.json`. Per scene: **route**
   (`motion` | `collage` | `both`), motion type, reason, VO start/end, duration.
   - figures/years/places/quotes/causal → motion (stat, charts, timeline, map, quote, diagram); short punchy → kinetic;
     narrative scene-setting → collage; data over long narration (≥28 words) → **both** (collage + data overlay on a scrim).
   - Cards (title/chapter) sit in the VO pauses; if a pause is too short the plan reports an error — ask for a longer pause.
   - Override anything with a directive above the paragraph:
     `<!-- scene: {"route":"motion","type":"bar-chart","props":{"dataRef":"data/x.json"},"sfx":[{"atWord":"41%","src":"impact"}]} -->`.
     `dataRef` pulls numbers from `data/*.json` so every figure traces to a source. Never invent data; `TODO` props are errors.
4. `$D validate <slug>` · edit script/directives/plan → re-`analyze` (`--force` overwrites hand edits).
5. **Collage** (only if an adapter is usable — see below): `collage estimate` → user approves paid items →
   `collage generate`. Free/mock items need no approval.
6. `$D preview <slug>` → builds `motion/storyboard.json`, `production/edl.json`, collage briefs; renders stills +
   contact sheet via motion-graphics; writes `production/preview/summary.md`. **Show the user and stop.**
7. `$D approve plan <slug> --note "<user's words>"` then `$D approve render <slug> --note "<user's words>"`.
8. `$D render <slug> [--formats 16:9,9:16,1:1]` → motion-graphics renders (opaque + alpha overlays) → `assemble`.
   `$D assemble <slug>` = FFmpeg concat of the EDL, VO bed (+ optional music ducking), SFX, EBU R128 loudness (-16 LUFS),
   48 kHz AAC → `edit/final/<name>_<fmt>_director[_MOCK-COLLAGE|_PLACEHOLDERS].mp4` + `production/delivery/manifest.json`
   (output SHA-256, sync drift, plan/storyboard/EDL hashes, upstream commits, adapter state, cost ledger, unverified items).

`$D status <slug>` shows protection, plan, preview, approvals (current/STALE), adapter state, ledger.

## Unified EDL

`production/edl.json` (director) → per format `edit/edl.director.<fmt>.json` (consumed by motion-graphics `assemble`):
clips with `start/end/duration` on the VO timeline, `route`, `source`, `motionScene`, `overlayScene`, collage
`status` (`pending` | `ready` | `ready(MOCK)`), blocked reasons. Frame-quantised so durations add up exactly (drift < 1 frame).
Fallbacks for pending collage (config `collage.fallback` in `production/director.config.json`): `block` (default) ·
`placeholder` (labelled slate, needs `--allow-placeholders`) · `motion-collage` (use motion-graphics' own paper-cutout
scene from the directive's `collage.layers`; this is NOT the collage skill).

## Collage adapter

The real skill was located upstream and reviewed (`reference/collage-integration.md`, `adapters/collage/upstream.lock.json`):
`MegaTroll222/VOX-COLLAGE-BROLL` `main`@`2e9b8a9`. It has **no CLI** — it is a MaxFusion-MCP, three-gate agent skill.
So the adapter (`skill-agent`) is **agent-mediated**: the director plans, gates, preflights, ingests and conforms; *you* make the MaxFusion calls.

States: `disabled` (default) → `enabled` (location verified + upstream contract `reviewed` + `--confirm`). `mock` stays available for interface tests.
```bash
$D collage discover [--repo <clone>]                 # read-only search
$D collage verify <slug> --path <clone>              # name, SKILL.md sha256, required markers, git ref → reviewed | drift | incompatible
$D collage enable <slug> --confirm                   # spends nothing; refused on drift/incompatible
$D collage packet <slug>                             # Gate-1 inputs per scene (no metaphor invented)
$D collage quote <slug> --scene s05 --image-credits N --video-credits N   # copy from maxfusion_quote_operations (free)
$D collage gate <slug> --scene s05 --gate 1 --metaphor "…" --note "<user's approval>"   # only AFTER the user approved
$D collage preflight <slug> --scene s05 --op image|video   # MUST exit 0 before EVERY paid MaxFusion call
$D collage model <slug> [--approve-substitution --to gemini-omni-1.2-flash --note "…"]
$D collage ingest <slug> --scene s05 --clip f.mp4 --model <id> --image-job … --video-job … --image-credits N --video-credits N
```
**Paid generation stays disabled until the user approves it:** each op needs its own ledger approval, Gate 1/2 records, the
model decision (upstream's locked model is reported retired), and a passing `preflight`. `ingest` refuses clips without that trail.
**Never run `cost approve`, `collage gate` or `collage model --approve-substitution` on your own: only after the user said so in this conversation.**
Generic `argv` bindings (`skill` adapter) remain for CLI-style skills; the real skill does not use them.

## Cost ledger (production/cost-log.json)

Append-only, hash-chained. `cost request|approve|decline|budget|spend|gate|status|verify`. Default budget 0:
approving a paid item above the budget is refused until the user raises it (`cost budget --limit N --note "…"`).
Items are hash-bound: changing description/estimate after approval invalidates it.

## Verification

`bash scripts/verify.sh` (full, ~6 min) / `--quick` (no final render). Synthetic project, no network, no paid
media. It prints which Collage tests are **UNVERIFIED** (everything that needs the real skill); see
`reference/verification-status.md`.
