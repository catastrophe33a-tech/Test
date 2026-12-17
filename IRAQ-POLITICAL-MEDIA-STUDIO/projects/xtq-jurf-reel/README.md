# XTQ Reports — Jurf al-Sakhar Reel (`xtq-jurf-reel`)

A 30-second, 9:16 Remotion composition (1080×1920, 30 fps, 900 frames), with kinetic Arabic typography and no
voice-over. Imported 2026-12-17 (see `IMPORT.md`) as a **custom-composition project**: its own scenes and visuals,
with the studio's XTQ Reports identity (palette, bundled fonts, wordmark, category chip خبر, RTL progress bar, safe area).

## Edit the story
- All scene copy, start frames, durations, accents and visual types: **`src/scenes.ts`** (`SCENES`).
  Keep the scenes contiguous; the timeline totals exactly 900 frames (checked by `npm test`).
- `VIDEO.category` (news/analysis/opinion/investigation) and `VIDEO.digits` (`arab` | `latn`) are in the same file.
- Visuals and layout: `src/Video.tsx`.

## Preview and render
```bash
npm run studio                                  # from the studio root; pick the "JurfReel" composition
npx remotion studio projects/xtq-jurf-reel/src/index.ts   # this composition alone
ipms preview xtq-jurf-reel [--scale 1]          # one still per scene + previews/contact-sheet.jpg
ipms render xtq-jurf-reel [--scale 1]           # draft: renders/reel.draft.mp4 (not for publishing)
ipms render xtq-jurf-reel --final               # gated: validation --final, fact-check, approvals, brand
```

## Before publishing
- Fact-check: every claim in `factcheck.json` is **unverified**; see the notes per claim and `SOURCES.md`.
- House style: done (Iraqi month names, ≤ 12 words and short manual lines per screen; see `IMPORT.md`).
  Use `\n` in `scenes.ts` for line breaks.
- Studio gates apply (copy is read straight from `src/scenes.ts`; claims map to scenes via `factcheck.json -> claims.<id>.scene`):
  ```bash
  ipms status xtq-jurf-reel
  ipms validate xtq-jurf-reel [--final]
  ipms factcheck xtq-jurf-reel --set c3 --status verified --by "<checker>" --source s3
  ipms approve xtq-jurf-reel --stage script|factcheck|storyboard --by "<name>"
  ```
  Approvals are hash-locked to `src/scenes.ts`, `src/Video.tsx`, `factcheck.json` and `SOURCES.md`.
- Platform export (after the final render): `ipms assemble xtq-jurf-reel && ipms export xtq-jurf-reel --preset all`.
  No SRT: the reel has no voice-over; its copy is on screen. A master assembled from the draft is always refused.
- Review files now: `ipms export xtq-jurf-reel --review` → `exports/review/*_REVIEW.mp4` at each platform's spec with a
  burned-in "DRAFT - NOT FOR PUBLICATION" watermark and a DRAFT title tag. Never publish these.

## Notes (from the original project)
- The map is an abstract editorial illustration, not a geographic or operational map.
- Scene 5 represents administrative reassignment, not verified troop routes or physical movements.
- The project does not download footage, use paid APIs, or generate external media.
