# IRAQ-POLITICAL-MEDIA-STUDIO

A production workspace for **XTQ Reports (@xtqreports)**, an Arabic-language Instagram account on Iraqi politics: brand system, Arabic typography,
editorial calendar, script and fact-check gates, Remotion reel templates (1080×1920, 30 fps), collage B-roll
integration, FFmpeg assembly and export presets for Instagram Reels, TikTok and YouTube Shorts.

**Local only.** No command calls a paid API or spends credits (MaxFusion, Higgsfield or any other).
The repository ships no generated media. Renders and exports are build outputs and are gitignored.

```
IRAQ-POLITICAL-MEDIA-STUDIO/
├── README.md                     this file
├── studio.config.json            canvas, master spec, credit policy (paidGeneration: false), gates, skill locations
├── brand/                        1 · identity & design system
│   ├── tokens.json               colours, roles, type scale, spacing, safe area, motion, locale (single source of truth)
│   ├── brand.json                XTQ Reports · @xtqreports · wordmark · categories/formats · verdicts · CTAs · export metadata
│   └── guidelines.md             how to use it (neutrality rule, layout, motion, imagery)
├── typography/README.md          2 · Arabic fonts (OFL, bundled), RTL rules, digits, punctuation, captions
├── editorial/                    3 + 4 · planning and editorial workflow
│   ├── categories.json           news 40% · analysis 30% · opinion 15% · investigation 15%, formats, gates, cadence
│   ├── desks.json                subject desks (parliament, elections, economy, governance, region) + primary sources
│   ├── style-guide.md            Arabic house style (simplified MSA, dialect only in interactive lines)
│   ├── style-lexicon.json        banned terms, dialect markers, months, attribution phrases (enforced by validate)
│   ├── calendar.json             editorial calendar: 20 open slots from 2026-12-19 matching the target mix
│   └── workflows/                scriptwriting-and-factcheck.md · ethics-and-legal.md
├── engine/                       6 · Remotion + React engine, Arabic-first, 1080×1920 @ 30
│   └── src/{brand,components,scenes,lib}   11 scene templates · BrandFrame · Captions · KineticArabic · ArabicText
├── shared/                       timeline + Arabic helpers shared by engine and pipeline (one source of timing)
├── templates/                    reusable production templates
│   ├── reels/                    explainer-60s · data-story-40s · fact-check-45s · breaking-20s · quote-reaction-30s · opinion-45s · investigation-90s
│   └── scenes/                   one editable JSON snippet per scene type
├── pipeline/                     5 + 7 + 8 · `ipms` CLI
│   ├── cli.mjs
│   └── lib/                      schema · style · brand · custom · factcheck · approvals · captions · render · ffmpeg · calendar · library · skills
│       └── bridges/              motion-graphics · director · collage   (read-only integration with the skills)
├── export-presets/presets.json   10 · instagram-reels · tiktok · youtube-shorts · review-proxy
├── library/                      9 · asset catalogue (licence + credit + sha256) and assets/ folders
├── projects/                     one folder per reel (example-budget-explainer = synthetic demo;
│                                 xtq-jurf-reel = imported custom Remotion composition, see below)
└── tests/                        node:test suites · render check · verify.sh
```

## Quick start

```bash
cd IRAQ-POLITICAL-MEDIA-STUDIO
npm install                       # Remotion 4.0.550, React 19, @fontsource Arabic fonts, d3-geo, world-atlas
bash tests/verify.sh              # typecheck + all tests + render check (≈1 min)
npm run ipms -- help              # or: node pipeline/cli.mjs help
npm run studio                    # Remotion Studio on the example project (IPMS_PROJECT=projects/<slug> for another)
```

Requirements: Node ≥ 18, FFmpeg/ffprobe, a Chromium headless shell (the cloud image has one at
`/opt/pw-browsers/chromium_headless_shell`; set `IPMS_BROWSER` elsewhere).

## The production pipeline (5)

```
calendar entry ─▶ new project ─▶ script.md ─▶ factcheck.json ─▶ reel.json ─▶ preview ─▶ approvals ─▶ render --final ─▶ assemble ─▶ export
                                  [[c1]]       verified+sourced   scenes        stills    script ✓        Remotion       FFmpeg      Reels / TikTok
                                                                                          factcheck ✓     master         mix+LUFS    / Shorts + SRT
                                                                                          storyboard ✓                               + cover
```

```bash
ipms calendar list                                         # open slots (category fixed by the rotation)
ipms calendar assign <entry-id> --title "ماذا يعني النصاب؟" --desk parliament --owner "Editor"
ipms calendar new-project <entry-id>                       # project from the category/format template, linked
ipms calendar plan --from 2027-01-16 --weeks 4             # add the next 4-week rotation of open slots
ipms calendar balance [--rotation]                         # actual vs target 40/30/15/15
# write script.md (mark every fact [[cN]]), log sources in factcheck.json, fill reel.json
ipms factcheck <slug> --set c1 --status verified --by "Checker name" --source s1
ipms validate <slug>                                       # schema, Arabic copy lint, data refs, claims, assets
ipms approve <slug> --stage script --by "Editor"
ipms approve <slug> --stage factcheck --by "Checker"       # refused while any claim fails
ipms preview <slug> --guides                               # previews/contact-sheet.jpg with safe-area overlay
ipms approve <slug> --stage storyboard --by "Editor"       # refused until final validation passes and a preview exists
ipms approve <slug> --stage legal --by "Lawyer"            # investigations only, mandatory
ipms render <slug> --final                                 # refused while any approval is missing or STALE
ipms assemble <slug>                                       # edit/edl.studio.json → edit/final/master.mp4 (-14 LUFS)
ipms export <slug> --preset all                            # exports/<slug>_<preset>.mp4 + cover + .ar.srt + manifest
```

Approvals are hash-locked: editing `script.md`, `factcheck.json`, `data/` or `reel.json` afterwards makes the
matching approval **stale**, and the final render refuses until someone re-approves.

### Project folder

```
projects/<slug>/
├── project.json        manifest (shared with the skills; their keys are merged, never clobbered)
├── script.md           narration with [[claim]] markers
├── factcheck.json      claims (status, sources, checker) + source register + right-of-reply log
├── reel.json           editable scene configuration (the storyboard)
├── data/               JSON behind every number (scenes pull them with "dataRef": "data/x.json#key")
├── sources/            copies of primary sources
├── assets/ broll/ audio/{vo,music,sfx}/
├── collage/            briefs.json · gate1-packet.md · ledger.json (provenance of every B-roll clip)
├── approvals.json      hash-locked approvals
├── previews/ renders/ edit/final/ exports/   (gitignored outputs)
```

## Scene configuration (6)

`reel.json` = `meta` + `scenes[]`. Every scene: `id`, `type`, `duration` (s), `props`, optional `claim`, `vo`,
`transition` (`fade|slide|wipe|push|cut`, 0.35 s default), `sfx[]`, `background`, `previewAt`.
`meta`: `title`, `category` (news/analysis/opinion/investigation), `format` (factcheck/explainer/breaking, optional),
`author` (required for opinion), `tone` (`grave` disables playful
motion), `digits` (`arab` ١٢٣ | `latn`), `voiceover`, `captions`, `synthetic`.

| type | use | key props |
|---|---|---|
| `hook` | opening question | `kicker`, `text` (`*emphasis*`), `sub` |
| `headline` | word-by-word statement | `text` or `words[{text,at,emphasis}]`, `style` rise/fade/mask/stomp |
| `stat` | one number, counting up | `value`/`dataRef`, `prefix`, `suffix`, `decimals`, `label`, `caption`, `delta`, `source` |
| `bars` | comparison, grows right → left | `data[{label,value,highlight,color}]`/`dataRef`, `title`, `unit`, `source` |
| `timeline` | sequence | `events[{date,label,highlight}]`, `title`, `source` |
| `quote` | statement (Naskh) | `text`, `speaker`, `role`, `date`, `source` |
| `document` | highlighted excerpt on paper | `header`, `paragraphs[]`, `highlight{text,at}`, `source` |
| `map` | Iraq + neighbours (Natural Earth) | `title`, `pins[{label,lon,lat,at,labelSide}]`, `highlight[]`, `note` |
| `verdict` | fact-check stamp | `claim`, `verdict` (true/false/misleading/unproven/context), `explanation`, `source` |
| `broll` | clip slot (collage, footage) | `src`, `fit`, `brief`, `overlay{kicker,text}`, `credit`, `illustrative` |
| `cta` | end card | `text`, `sub`, `handle` |

Every frame carries the **BrandFrame** (XTQ REPORTS wordmark, category chip and optional format chip top-right, right-to-left progress bar), burned-in
Arabic **captions** (from `audio/vo/timing.json` when present, otherwise estimated from each scene's `vo`), film grain,
and a "مثال تجريبي" watermark when the project is synthetic. Map scenes show "الحدود تقريبية" and do not draw
disputed internal boundaries.

## Integrated skills (read-only)

The three skills were inspected where they actually are. **None is on this branch:**

| skill | where (2026-12-17) | interface | how the studio uses it |
|---|---|---|---|
| `motion-graphics` | `.claude/skills/` on `origin/claude/zen-cannon-x5tos0` @ 78e6159 | CLI `scripts/mg.mjs` (init/analyze/validate/sheet/preview/approve/render/assemble), `storyboard.json`, `MG_PROJECTS_DIR` | `ipms bridge mg <slug>` writes its `motion/storyboard.json` (RTL, 9:16, brand theme) and `edit/edl.json`, so the same reel can be rendered by its engine |
| `documentary-production-director` | `.claude/skills/` on `origin/claude/zen-cannon-x5tos0` @ 78e6159 | CLI `scripts/director.mjs`, `production/style.json`, `<!-- scene: … -->` directives, cost ledger, collage gates, `MG_SKILL_DIR` | `ipms bridge director <slug>` writes `production/style.json` from brand tokens, `director.config.json` (9:16, **collage adapter none, fallback block**) and `script.director.md` with one directive per studio scene |
| `collage-broll-explainers` | `.claude/skills/` on `origin/claude/optimistic-bell-ompzkq` @ 4a5627f | **no CLI**: agent workflow on MaxFusion MCP, 3 user gates, paid; 9:16 · 5 s · 720p · silent | `ipms collage brief` writes Gate-1 inputs (no metaphor invented, nothing generated); `ipms collage ingest` conforms a finished clip and records provenance |

```bash
ipms skills                                   # live search: env vars, .claude/skills, ~/.claude/skills, every branch/tag
ipms skills mount motion-graphics             # read-only snapshot via `git archive` → .cache/skills/ (gitignored)
eval "$(ipms skills env)"                     # MG_PROJECTS_DIR, MG_SKILL_DIR, DIRECTOR_SKILL_DIR, COLLAGE_SKILL_DIR
ipms bridge director <slug>
node "$MG_SKILL_DIR/scripts/mg.mjs" validate <slug>
node "$DIRECTOR_SKILL_DIR/scripts/director.mjs" analyze <slug>
```

The mount never checks out, switches or edits a branch: it extracts the skill's files from the commit with
`git archive` and marks them read-only. The tests assert that `git status`, `HEAD` and the branch are unchanged,
and that the snapshot's `SKILL.md` hash equals the one in git. If the skills are later merged into this branch or
installed in `~/.claude/skills`, the locator uses those paths first.

To render with the motion-graphics engine you need its own `npm install` (`scripts/setup.sh`) in a writable copy.
The studio engine is the default renderer and already bundles the Arabic fonts.

## Collage B-roll (7)

1. `ipms collage brief <slug>` → `collage/gate1-packet.md`: for each `broll` scene, the VO line, editorial intent,
   palette and constraints (no real people, flags or party symbols; serious tone).
2. Run the **collage-broll-explainers** skill with the user. Its Gate 1 (metaphors), Gate 2 (stills) and
   Gate 3 (video) are the user's decisions. **Every paid step needs the user's explicit approval of that step and
   its quoted cost.** Track it in the director's cost ledger (`cost request/approve`, `collage preflight`). The
   studio does none of this on its own.
3. `ipms collage ingest <slug> --scene s04-broll --clip <file> --provenance collage-broll-explainers --note "<job ids, approval>"`:
   conforms the 720×1280 clip to 1080×1920 @ 30 (contain + paper-colour pad, never crops), holds the last frame
   when the scene runs longer than 5 s, wires it into `reel.json`, records sha256 and provenance in `collage/ledger.json`
   and marks it "صورة توضيحية" on screen.

Own or licensed footage uses the same command with `--provenance own-footage|licensed`, or goes through the library.

## Editing & FFmpeg assembly (8)

`ipms render` produces the picture with transitions, captions, brand frame, VO and SFX. `ipms assemble` reads
`edit/edl.studio.json` (created on first run) and:

- conforms every clip to 1080×1920, 30 fps, yuv420p, AAC 48 kHz stereo (contain or cover, trims, fades)
- concatenates them (add intro bumpers, extra footage, a sponsor card…)
- mixes a music bed **ducked under the voice** (sidechain compression), optional separate VO and SFX hits
- normalises to −14 LUFS / −1.5 dBTP (EBU R128) → `edit/final/master.mp4` + `master.json` (sha256, LUFS)

```jsonc
{"width": 1080, "height": 1920, "fps": 30,
 "clips": [{"src": "renders/reel.mp4"}, {"src": "broll/outro.mp4", "in": 0, "duration": 2, "fadeOut": 0.3}],
 "audio": {"music": "audio/music/bed.wav", "musicGain": 0.22, "duck": "picture"},
 "loudness": {"I": -14, "TP": -1.5, "LRA": 11}}
```

### Custom-composition projects

A project can also bring its own Remotion composition instead of a `reel.json`, for example
`projects/xtq-jurf-reel` (imported 2026-12-17, see its `IMPORT.md`). It keeps its own editable scene file
(`src/scenes.ts`) and visuals, takes identity from `brand/` (palette, bundled fonts, `BrandFrame` with wordmark,
category chip and RTL progress bar, safe area), and is registered in `engine/src/Root.tsx` as `JurfReel`.
It shares the studio's single Remotion/React install (no nested `package.json`). The gates cover it through
`pipeline/lib/custom.mjs`, which reads the scene file as a virtual reel: `ipms list/status/validate/factcheck/approve`
work as for any reel, with approvals hash-locked to the scene and composition files. `ipms preview` and `ipms render`
(draft, or `--final` behind the same gates) render the composition by id; `assemble` and `export` work the same
way (no SRT without VO). Any project can also get `ipms export <slug> --review`: platform-spec files from the current
render with a burned-in DRAFT watermark in `exports/review/`, never publishable; a master assembled from a draft render
is refused by the real export. `tests/jurf-reel.test.mjs` covers timeline, identity, house style, fact-check and gates.

## Export presets (10)

| preset | video | audio | max | notes |
|---|---|---|---|---|
| `instagram-reels` | 1080×1920 30 fps H.264 High CRF 18 ≤ 8 Mb/s | AAC 192k 48 kHz, −14 LUFS | 180 s | cover JPG (keep title in centre 3:4) |
| `tiktok` | 1080×1920 30 fps H.264 High CRF 19 ≤ 6 Mb/s | AAC 192k 48 kHz, −14 LUFS | 600 s | cover JPG |
| `youtube-shorts` | 1080×1920 30 fps H.264 High CRF 17 ≤ 12 Mb/s, GOP 15 | AAC 256k 48 kHz, −14 LUFS | 180 s | |
| `review-proxy` | 540×960 CRF 28 | AAC 96k | | "DRAFT" burn-in for editor review |

`export` refuses synthetic projects (unless `--allow-synthetic` for tests), masters not built from a gated final
render, and masters changed after assembly. It refuses real projects while `ipms brand` reports any placeholder or handle mismatch, and
writes `artist`/`publisher` "XTQ Reports" and `comment` "@xtqreports" into the file metadata (synthetic exports get
neutral "SYNTHETIC TEST" metadata). Each
export is appended to `exports/manifest.json` with sha256, LUFS, approvals and source hashes. Platform specs change:
re-check them periodically and edit `presets.json`.

## Asset & project library (9)

See `library/README.md`. `ipms library add|search|use|projects`. Licence and credit are mandatory, `unknown` is
refused, and `use` copies the asset into a project and writes `credits.json`.

## Tests

```bash
bash tests/verify.sh          # everything (typecheck, all tests, render check)
bash tests/verify.sh --quick  # no Remotion render
npm test                      # node:test suites only
npm run test:render -- --keep # keep the render-check stills to inspect Arabic shaping
```

| suite | covers |
|---|---|
| `shared.test.mjs` | timeline maths, Arabic-Indic digits, bidi runs, emphasis, Arabic lint, caption timing |
| `gates.test.mjs` | engine ↔ schema registry sync, validation rules, dataRefs, fact-check gate, hash-locked approvals, captions/SRT |
| `cli.test.mjs` | every template → project → draft OK / final blocked, calendar plan/assign/new-project, library licences, gate refusals, export refusals |
| `ffmpeg.test.mjs` | conform, EDL assembly with ducking + loudness, presets, cover, collage ingest (synthetic lavfi fixtures) |
| `jurf-reel.test.mjs` | imported Jurf composition: 900-frame contiguous timeline, studio identity, registered in Root, style lint, fact-check log |
| `production.test.mjs` | XTQ Reports brand complete and @xtqreports everywhere (incl. file metadata), 40/30/15/15 mix, legal gate, investigation sourcing, opinion author, house-style lint, example untouched |
| `bridges.test.mjs` | storyboard/director mapping; **live**: skills found in git refs, read-only mounts, repo untouched, bridged project passes `mg validate` and `director analyze/validate` |
| `render/render-check.mjs` | Remotion: type specimen, every scene of the example, 2 s video; duration = pipeline timeline |

Test fixtures (colour bars, sine tones) are generated by FFmpeg in temp folders and deleted.

## Production configuration (approved 2026-12-17)

| | |
|---|---|
| Account | **XTQ Reports**, handle **@xtqreports** (Instagram, TikTok, YouTube); no separate Arabic name |
| Logo | programmatic wordmark (`engine/src/components/Logo.tsx`), no image file |
| Palette / fonts | `brand/tokens.json` (ink, paper, accent red, signal gold, tigris teal) · Cairo, Noto Kufi, IBM Plex Sans Arabic, Noto Naskh |
| Categories | خبر 40% · تحليل 30% · رأي 15% · تحقيق 15% (`editorial/categories.json`); formats تدقيق · شرح · عاجل |
| Gates | script + factcheck + storyboard for all; **legal** added for investigations |
| Language | simplified MSA; Iraqi dialect only in hooks and interactive headlines/questions |
| Paid generation | disabled (`studio.config.json → credits.paidGeneration: false`) |

`ipms brand` prints the identity and checks it for placeholders. Still to do by people: legal review of
`editorial/workflows/ethics-and-legal.md` (not legal advice), posting times from the account's own insights, and the
titles of the open calendar slots. `projects/example-budget-explainer` stays **synthetic** (invented numbers, DEMO
wordmark, watermark, export refused).

## Licences

Fonts: Cairo, Noto Kufi Arabic, Noto Naskh Arabic, IBM Plex Sans Arabic (SIL OFL 1.1, via @fontsource).
Map geometry: Natural Earth via `world-atlas` (public domain). Remotion is free for individuals and companies of
up to 3 people; larger organisations need a Remotion company licence.
