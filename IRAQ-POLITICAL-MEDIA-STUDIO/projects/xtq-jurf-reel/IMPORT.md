# Import record: XTQ_Jurf_Reel_Project.zip (2026-12-17)

The upload was a standalone Remotion project (10 text files, no media). It was merged into the studio as a
**custom-composition project**: its own scene file and composition are kept; identity, fonts and dependencies
come from the studio.

| original file | sha256 (upload) | in the studio |
|---|---|---|
| `src/scenes.ts` | `6f64ab9aa71fff0970d59a873efa184595876f8c96c587baed90f43e168fb106` | kept. Scene list and timings **unchanged**; the `VIDEO` header now reads brand.json/tokens.json, plus `category` and `digits`; copy edited for house style (below) |
| `src/Video.tsx` | `6bd63fb63fc9566d03c2c95080f80d0eb1d7eeb3968bc14666cf5ed1130d9e3b` | adapted (see below); same components and visuals |
| `src/Root.tsx` | `fec74dce08a62a09da95e25ef86ab3975298904db1731545ffb52db1afaabbbc` | kept, plus an exported `JurfReelComposition` that the studio registers |
| `src/index.ts` | `f9bc4e836a064aca9c58a681e1dc779b62a4d82894450e8e15d5cdd05840e36e` | unchanged (standalone entry) |
| `SOURCES.md` | `a11e3d3e58dae1919c8cdc05c35b648d4b7af93b3922a2f02e08772b25515025` | unchanged |
| `.gitignore` | `e41e47a1d749ffd139d9fc2cd7ae2f40454d162c8378778c7e326586869363d7` | unchanged |
| `README.md` | `86bf6f56bf9932986d2a19637bb6ff92cbc22a99f1425d40a2e5351e47f025d9` | rewritten for studio use (original notes kept) |
| `tsconfig.json` | `d87d6d78fcf0864c38ad2d3f41444692ca05dea57d19519a4a2bd896c0e8c8a7` | replaced by one that extends `engine/tsconfig.json` (same strict, react-jsx, bundler settings) |
| `package.json` | `2158adcbf2303dfb17edf6f1eb5507bb82580bcce2350d477bc616d6e421d19b` | **not imported**: React 18 / Remotion ^4.0.300 / `@remotion/google-fonts`. The studio pins Remotion 4.0.550 and React 19; a second `node_modules` with React 18 would load two Reacts. `@remotion/google-fonts` was unused (fonts are bundled via @fontsource) |
| `remotion.config.ts` | `398228d655a8588a45de902a54cc892e72f5d18036014989bd39e3e022bb545b` | **not imported**: the studio's root `remotion.config.ts` applies (render settings live in the pipeline) |

## Identity unified with XTQ Reports

| imported | studio |
|---|---|
| background `#0B0F19`, red `#EF4444`, gold `#F59E0B`, muted `#9CA3AF`, white `#FFFFFF` | tokens `ink #0E1A24`, `accent #C8102E`, `signal #E8B23A`, `muted #8D98A3`, `text #F7F3EC`; other greys derived from the palette |
| fonts: CSS stack Cairo/Tajawal/IBM Plex (system-installed), Latin text in Arial | bundled Cairo (titles) and IBM Plex Sans Arabic (body, Latin labels); fonts load before the first frame |
| own wordmark top-left at y=72 (Arial) | studio `BrandFrame`: XTQ REPORTS wordmark + **خبر** chip, top-right |
| progress bar left→right at the bottom (y=1833) | studio RTL progress bar under the wordmark |
| footer "XTQ REPORTS · 04s" at the bottom | removed (duplicate branding, sat in the platform UI zone) |
| safe area top 190 / bottom 260 / sides 84 | studio safe area top 220 / bottom 420 / left 72 / right 150 |
| Latin digits on screen | Arabic-Indic digits at render time (`VIDEO.digits: 'arab'`; set `'latn'` to go back). Copy unchanged |

## Copy edits for the house style (2026-12-17)

Applied after import so the copy passes `editorial/style-guide.md` (`ipms validate` now shows no style warnings).
Facts were not changed, except c2, which was generalised as `SOURCES.md` itself asks.

| scene | field | imported | now | why |
|---|---|---|---|---|
| 2014 | date | أكتوبر 2014 | 2014 | SOURCES.md: keep the 2014 date and operation name general until verified |
| 2014 | body | ضمن عملية عاشوراء، ثم بقيت المنطقة مغلقة أمنياً. | ثم بقيت المنطقة مغلقة / أمنياً منذ ذلك الحين. | same; operation name removed |
| 2026 | date | نوفمبر 2026 | تشرين الثاني 2026 | Iraqi month names |
| 2026 | body | الحكومة أعلنت مهلة لخروج كتائب حزب الله، بعد تحقيق بشأن شبهات مرتبطة بتهريب النفط. (14 words) | مهلة حكومية لخروج كتائب / حزب الله، بعد تحقيق / في شبهات تهريب نفط. (12) | ≤ 12 words per screen; still framed as suspicion |
| decision | date | 15–17 ديسمبر 2026 | 15–17 كانون الأول 2026 | Iraqi month names |
| decision | body | إلغاء قيادة عمليات الجزيرة والألوية 45 و46 و47، مع توجيه الفرقة المدرعة التاسعة باتجاه المنطقة. (15) | قيادة عمليات الجزيرة / والألوية 45 و46 و47، / وتوجيه الفرقة المدرعة / التاسعة للمنطقة. (12) | ≤ 12 words; "إلغاء" is already the title; "توجيه" (order) kept, no movement implied |
| implementation | body | القرار نصّ على التحاق منتسبي الألوية بتشكيلات أخرى في هيئة الحشد الشعبي خلال مهلة محددة. (15) | نصّ القرار على التحاق / المنتسبين بتشكيلات أخرى / في الحشد الشعبي خلال مهلة. (12) | ≤ 12 words; keeps "per the decision" (not proof of departure) |

`/` marks a manual line break (`\n` in `scenes.ts`, rendered with `white-space: pre-line` in `Video.tsx`), each line
≤ 26 characters for 9:16. `factcheck.json` claim texts were updated to match.
