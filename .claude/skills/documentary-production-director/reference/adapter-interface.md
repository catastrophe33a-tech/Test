# Collage B-roll adapter interface

The director talks to a B-roll provider only through this contract, so the collage-broll-explainers skill (or any
other) can be plugged in without changing the director. **The real skill's commands are not known to the
director and must never be guessed.**

## Module contract (`adapters/<name>/…-adapter.mjs`, default export)

```js
export default function create(cfg, ctx) → {
  id, meta: {verified, mock},
  probe()               → {available, reasons[]}
  estimateCost(brief)   → {paid: true|false|'unknown', estimate: number|null, unit, details}
  generate(brief)       → {clip, duration}   // MUST pass ctx.costGate(itemId) unless paid === false
  collect(brief)        → {clip, duration} | null   // existing output, never generates
}
// ctx: {projectDir, style, styleFile, costGate(id) → {ok, reason, item}, log}
```

## Brief (production/collage/briefs/<scene>.json) — neutral, adapter-agnostic

`sceneId, route ('collage'|'both'), duration, fps, format, size [w,h], narration, keywords[], mood, assets[], layers[]?,
style {palette, fonts, texture, pacing, collage}, overlayWillBeAdded`

## Bindings (skill adapter) — filled by a person from the real skill's SKILL.md

```jsonc
"bindings": {
  "probe":        {"argv": ["<program>", "<args>"], "paid": false},
  "estimateCost": {"argv": [...], "paid": "unknown"},   // stdout JSON {paid, estimate, unit, details}
  "generate":     {"argv": [..., "{out}"], "paid": true},
  "collect":      {"argv": [...]}                       // stdout JSON {clip, duration}
}
```
Placeholders: `{briefFile} {out} {project} {sceneId} {duration} {format} {styleFile}`. No shell. `paid` anything but
`false` ⇒ ledger approval required before `generate`.

## Enabling (all must hold)
1. `collage verify --path` succeeded (SKILL.md frontmatter name matches; sha256/commit/branch recorded).
2. All four bindings present.
3. `collage enable --confirm`.
Until then the state is `disabled`; collage scenes are `pending` in the EDL and the final render is blocked
(or labelled placeholders with `--allow-placeholders`).

## Mock adapter
`collage use-mock` — free, local, watermarked "MOCK COLLAGE - INTERFACE TEST ONLY" clips. Tests planning → brief →
clip → EDL → assembly. Finals are renamed `_MOCK-COLLAGE` and flagged in the manifest. It says nothing about the
real skill.

## Adapter kinds
| `adapter` | Meaning |
|---|---|
| `none` (default) | disabled; collage scenes are `blocked-collage-pending` |
| `mock` | free watermarked interface test; finals suffixed `_MOCK-COLLAGE` |
| `skill-agent` | **the real collage-broll-explainers** (agent-mediated, MaxFusion MCP). `generate` never generates: it returns an ingested clip or throws `AGENT ACTION REQUIRED`. Needs a *reviewed* upstream contract. See `collage-integration.md` |
| `skill` | generic argv bindings for CLI-style skills (verified only against a test double) |

Ingested clips live in `broll/collage/<scene>/` (`final-5s.mp4` read-only original, `final-5s-noaudio.mp4`, `contact-sheet.jpg`, `gate3-qa.md`), registered in `production/collage/results.json` with sha256, upstream commit, model, ids, `fixture` flag.
