# TALAQA: مشهد البداية

تجربة لأول مشهد من الريل التعريفي. كل شي مرسوم ومحسوب بالكود (Three.js)، بلا مواد من iStock وبلا رصيد.

```sh
npm install
npm run render -- --font deco        # الفيديو: out/talaqa-deco.mp4
npm run still -- --t 0.6,2.3,4.7     # صور تجربة
```

الرندر يحتاج Playwright (ويا Chromium) وffmpeg.

| شتريد تغيّر | وين |
|---|---|
| الفونت | `--font deco` أو `stripes` أو `cutout` |
| الطلقة | `--bullet slim` (نحاسية طويلة) أو `stout` (قصيرة براس فضي) |
| السلو موشن والتوقيت | `src/timing.js` |
| حركة الكاميرا | `camKeys` بـ `src/main.js` |
| الألوان والورقة والقلم | `src/textures.js` |
| الصوت | `scripts/sfx.mjs` |

الفونتات الثلاثة من `fonts/restricted/`، يعني بلا رخصة، للتجربة بس. قبل النشر لازم موافقة على فونت نهائي.
