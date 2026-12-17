# Arabic typography & RTL

## Typefaces (all SIL Open Font License, installed from npm as `@fontsource/*`, bundled locally: no CDN at render time)

| role | family | why |
|---|---|---|
| `display` | **Cairo** 700/800/900 | Geometric, very legible at headline sizes on phones; good Latin and digit companion |
| `headline` | **Noto Kufi Arabic** 600/700 | Sturdy Kufi for section titles, labels, lower thirds |
| `body` | **IBM Plex Sans Arabic** 400/500/700 | Neutral text face for captions, sources, documents |
| `quote` | **Noto Naskh Arabic** 500/700 | Naskh for quotations and documents: reads as "text", not a slogan |

Fallbacks: `DejaVu Sans` / `FreeSerif` (system fonts with Arabic coverage) so a missing package degrades rather than
breaks. The loader is `engine/src/brand/fonts.ts`: it registers every face and blocks rendering (`delayRender`)
until they are loaded, so no frame is ever rendered with a fallback font by accident.

## Rules

1. **Direction.** Every text container sets `dir="rtl"` and `lang="ar"` (`<ArabicText>` does it). Mixed Latin
   runs (e.g. `IMF`, `OPEC+`) are wrapped automatically in `<bdi>` by `ArabicText` so punctuation does not jump.
2. **Never break Arabic letter joining.** Do not animate per letter, do not apply `letter-spacing` to Arabic
   (it breaks the joins; the components force `letter-spacing: 0`). Animate **per word** (`KineticArabic`).
   Use *kashida*/tatweel (ـ) only in display titles, never in body text.
3. **Line height** 1.35 to 1.6 (tokens). Arabic diacritics and descenders clip at Latin line heights.
4. **Digits.** `meta.digits` = `arab` (١٢٣، default) or `latn` (123). Formatting goes through
   `engine/src/lib/arabic.ts → formatNumber()` (Intl `ar-IQ`, Arabic decimal separator `٫`, thousands `٬`, percent `٪`).
   Years in sources stay in the same digit system as the rest of the reel.
5. **Punctuation.** Arabic comma `،`, semicolon `؛`, question mark `؟`. `ipms validate` warns when a Latin `,` or `?`
   sits next to Arabic letters.
6. **Mirroring.** Arrows, progress bars, timelines, bar-chart baselines and "slide-in" directions mirror in RTL.
   Charts keep numbers readable: bars grow from the right; the time axis on line charts runs right → left only
   if `meta.timeAxis = "rtl"` (default `ltr`, because Iraqi press and official statistics mostly print chronological
   axes left → right; pick one per account and keep it).
7. **Length.** About 12 words per screen beat, about 26 characters per headline line. `ipms validate` warns above
   that.
8. **Captions (subtitles).** Burned-in captions use `caption` style: Cairo 700, 52 px, cream text on a 72 %
   ink scrim, maximum 2 lines, kept above the bottom safe area.

## Verifying Arabic shaping

`npm run test:render` renders one still of the typography specimen (`TypeSpecimen` composition) to a temporary
folder so you can check joining, diacritics and digits visually. It is a test frame, not production media, and is
deleted after the check unless `--keep` is passed.
