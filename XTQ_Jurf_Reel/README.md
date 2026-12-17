# XTQ Reports — Jurf al-Sakhar Reel

A 30-second, 9:16 Remotion project (1080×1920, 30fps, 900 frames), with kinetic Arabic typography and no voice-over.

## Run
```bash
npm install
npm run start
```

## Render
```bash
npm run build
```
Output: `out/xtq-jurf-reel.mp4`

## Edit the story
All scene copy, start frames, durations, accents and visual types are in `src/scenes.ts`.
The video composition is in `src/Video.tsx`.

## Notes
- Each scene sits on a collage B-roll layer (collage-broll-explainers style): a color-field slab plus a supplied image as a paper cut-out that assembles in. Images live in `public/broll/`; per-scene settings are the `broll` field in `src/scenes.ts`.
- The decision-scene document is a 1920 Polish order used as texture only: it is blurred so its text is unreadable and the "V" logo is cropped out. Do not present it as an Iraqi document.
- Confirm you have the rights to publish every image in `public/broll/` before release.
- Scene 5 represents administrative reassignment, not verified troop routes or physical movements.
- Font stack: Cairo, Tajawal, IBM Plex Sans Arabic. Install/place the preferred font locally in your environment for consistent rendering.
- The project does not download footage, use paid APIs, or generate external media; the B-roll images are supplied by the user.
- The timeline totals exactly 900 frames.
