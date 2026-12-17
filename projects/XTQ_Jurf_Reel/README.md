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
- The map is an abstract editorial illustration, not a geographic or operational map.
- Scene 5 represents administrative reassignment, not verified troop routes or physical movements.
- Fonts are bundled in `public/fonts` and loaded by `src/fonts.ts` before rendering:
  - EYEN Ammon Bold: titles, dates, big numbers (commercial font by eyen design, "All rights reserved": confirm you hold a license before publishing)
  - Cairo SemiBold/Bold/Black: body text, labels, Latin UI (SIL OFL)
  - Aref Ruqaa Bold: kickers and the closing question (SIL OFL)
  - Great Vibes: "Reports" in the wordmark only; it has no Arabic glyphs (SIL OFL)
  - OFL license texts are in `public/fonts/licenses`.
- The project does not download footage, use paid APIs, or generate external media.
- The timeline totals exactly 900 frames.
