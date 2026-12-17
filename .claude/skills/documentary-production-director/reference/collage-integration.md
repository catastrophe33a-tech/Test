# Real collage-broll-explainers integration (agent-mediated)

Reviewed on 2026-12-17 from the upstream repository, **not assumed**:

| | |
|---|---|
| Repository | https://github.com/MegaTroll222/VOX-COLLAGE-BROLL (English adaptation, Claude Code + MaxFusion MCP, of `gbro-collage-broll` by pyang5166; MIT, both notices kept upstream) |
| Branch / commit | `main` @ `2e9b8a93a2834e4d670700ab9e4827a8baf3b668` |
| `SKILL.md` SHA-256 | `5272b49c6581b1677b9f65d3eb2aa912825c1247395074bce7ff6ee845ac0124` |
| Files upstream | `SKILL.md`, `README.md`, `LICENSE`, `examples/*.mp4|gif` — **no scripts, no CLI** |
| Frontmatter name | `collage-broll-explainers` |

Record: `adapters/collage/upstream.lock.json`. The skill is **not vendored** here and never modified. A different
`SKILL.md` hash ⇒ contract state `drift` ⇒ the adapter refuses to enable until a person re-reviews it.

## What it really is
Instructions for the agent: MaxFusion MCP tool calls (`maxfusion_generate_image`, `maxfusion_upload_asset`,
`maxfusion_generate_video`, `maxfusion_get_job`, `maxfusion_create_project`) plus local ffmpeg, behind **three
user gates**. Node cannot call MCP tools, so the director does not "run" it; it plans, **gates, preflights, ingests, conforms**.

## Operation map

| Upstream step | Paid | Who does it | Director support |
|---|---|---|---|
| Gate 1 — propose metaphors only, wait | no | agent + user | `collage packet` (inputs per scene), `collage gate --gate 1 --metaphor … --note …` |
| Still (`maxfusion_generate_image`, 9_16, high) | **yes** (quote 2026-12-17: 15 credits) | agent | `collage quote` → ledger item `collage-<scene>-image`; **`collage preflight --op image` must exit 0 first** |
| Gate 2 — confirm still, wait | no | agent + user | `collage gate --gate 2 --still <png>` (sha256 recorded; a changed still invalidates it) |
| Prepare first/last frames (ffmpeg) | no | local | `prepareFrames()` in `collage-contract.mjs` (the skill's exact commands) |
| Upload frames (`maxfusion_upload_asset`) | unknown, treated as paid-unknown | agent | not auto-run; quote it if in doubt |
| Video (`maxfusion_generate_video`, 5 s, 9_16, 720p, first+last frame refs) | **yes** (quote: 30 credits) | agent | ledger item `collage-<scene>-video`; **`preflight --op video`** (needs Gates 1+2, approved ledger item, approved model) |
| Strip audio (`-map 0:v:0 -c:v copy -an`), contact sheet | no | local | done by `collage ingest` with the skill's own commands |
| Voiceover stage (`maxfusion_generate_speech`) | yes | — | **not used**: the director owns narration/VO for the whole film; `preflight --op speech` is refused |

Delivery: **MP4 H.264, 720×1280 (9:16), 5 s, silent** (observed upstream examples: 24 fps; voiced examples carry AAC 44.1 kHz).

## Retired model (needs the user)
Upstream locks `video_model: gemini-omni-flash` ("never offer another"). On 2026-12-17 the MaxFusion connector
answered *"Gemini Omni Flash has been retired. Use Gemini Omni Flash 1.2 instead"* (`gemini-omni-1.2-flash`: 9:16, 3–15 s, 720p, frames mode;
quote 6 credits/s at 720p). The director therefore **blocks** `preflight --op video` until the user decides:
`collage model <slug> --approve-substitution --to gemini-omni-1.2-flash --note "<user's words>"`. Re-check with `maxfusion_list_video_models` first.

## Compatibility with motion-graphics assembly (verified)
* `mg assemble` scales every B-roll clip with *increase + crop*: a 9:16 collage clip would be **sliced to a thin band** in 16:9. The director therefore **conforms** each collage clip itself:
  contain (never crop), pad with the clip's own paper colour (edge-sampled, feathered inner edges — no visible seam), match project fps, add a silent track, hold the completed final frame if the scene is longer than 5 s, report truncation if shorter.
* `both` scenes in 16:9/1:1: clip is aligned **right** (`collage.overlayAlign`, default `right`) so left-aligned motion overlay text sits in the free field; 9:16 fills the frame.
* One clip = one ~5 s line. Pure-collage scenes longer than ~7.5 s get a `validate`/`packet` warning (frozen final frame); split them or use `both`.

## Runbook (what the agent does, in order — stop at every "WAIT")
1. `collage verify <slug> --path <upstream clone>` → `reviewed`; `collage enable <slug> --confirm` (spends nothing); `protect snapshot <slug>`.
2. `maxfusion_get_me` (connector + balance) and `maxfusion_list_video_models` (model still retired?). Read-only.
3. `analyze` / `build` / `collage packet <slug>`. Run the skill's **Gate 1** per scene. **WAIT** for the user. Record `collage gate --gate 1`.
4. `maxfusion_quote_operations` (free) → `collage quote …`. Show prices. **WAIT**; user approves → `cost budget`, `cost approve --id collage-<scene>-image|video`.
5. `collage preflight --op image` (exit 0) → `maxfusion_generate_image` → show stills → **WAIT** for Gate 2 → `collage gate --gate 2 --still …`.
6. Model decision if needed (`collage model …`), then `collage preflight --op video` (exit 0) → upload frames → `maxfusion_generate_video` with the printed args → download.
7. `collage ingest <slug> --scene s --clip … --model <id used> --image-job … --video-job … --image-credits N --video-credits N` (records spend).
8. Visual QA per the skill; `preview` → user approval → `approve plan` / `approve render` → `render` (conforms + assembles).
