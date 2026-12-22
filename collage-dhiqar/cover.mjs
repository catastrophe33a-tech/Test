#!/usr/bin/env node
// Cover for the reel: one 1080x1920 picture in the reel's paper-collage look. Sources and credits: FACTS.md
//   node cover.mjs [out.png]     default: renders/dhiqar-cover.png
// Everything that matters sits inside y 240-1680, the 3:4 part that profile grids show.
import {createRequire} from 'node:module';
import {execSync} from 'node:child_process';
import {mkdirSync, readFileSync} from 'node:fs';
import {CSS, PALETTE, torn} from './collage-kit.mjs';

const W = 1080, H = 1920, {red: RED, ink: INK, cream: CREAM, dark: DARK} = PALETTE;
const out = process.argv[2] || new URL('./renders/dhiqar-cover.png', import.meta.url).pathname;
const data = (f) => `data:image/png;base64,${readFileSync(new URL(`./assets/img/${f}`, import.meta.url)).toString('base64')}`;
const face = (fam, file, range) => `@font-face{font-family:"${fam}";src:url(assets/fonts/${file});font-weight:100 900;${range ? `unicode-range:${range};` : ''}}`;
const row = (y, inner) => `<div style="position:absolute;left:0;right:0;top:${y}px;display:flex;justify-content:center;">${inner}</div>`;

// sticker border: cream paper edge, thin ink outline, soft shadow. bw prints the picture in black and white
const sticker = (id, edge, line, bw) => `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
  <feColorMatrix in="SourceGraphic" type="saturate" values="${bw ? 0 : 1}" result="g"/><feComponentTransfer in="g" result="p">${['R', 'G', 'B'].map((c) => `<feFunc${c} type="linear" slope="${bw ? 1.42 : 1}" intercept="${bw ? (c === 'B' ? -0.12 : -0.09) : 0}"/>`).join('')}</feComponentTransfer>
  <feComponentTransfer in="SourceAlpha" result="a"><feFuncA type="linear" slope="5" intercept="-2"/></feComponentTransfer>
  <feMorphology in="a" operator="dilate" radius="${edge}" result="a1"/><feMorphology in="a" operator="dilate" radius="${edge + line}" result="a2"/>
  <feFlood flood-color="${CREAM}"/><feComposite in2="a1" operator="in" result="w"/><feFlood flood-color="${INK}"/><feComposite in2="a2" operator="in" result="l"/>
  <feGaussianBlur in="a2" stdDeviation="14"/><feOffset dx="6" dy="18" result="so"/><feFlood flood-color="#000" flood-opacity=".5"/><feComposite in2="so" operator="in" result="s"/>
  <feMerge><feMergeNode in="s"/><feMergeNode in="l"/><feMergeNode in="w"/><feMergeNode in="p"/></feMerge></filter>`;

// portrait: 740x1068 cutout, bleeding off the left edge; the target rings are centred on the head
const P = {w: 1000, x: -24, y: 292}, head = [P.x + 0.385 * P.w, P.y + 0.262 * P.w];
// burning car: 352x400 frame, cut out roughly as if with scissors, bleeding off the right edge
const F = {k: 2.72, x: 134, y: 246};
const CUT = [[22, 356], [18, 312], [40, 268], [66, 226], [100, 206], [150, 208], [184, 186], [214, 172], [236, 148], [268, 150], [302, 124], [352, 113], [352, 364], [180, 368]];
// drone from above: long straight wings, V-tail, pusher propeller. Drawn, not a specific model
const DRONE = `<path d="M0 -66 C6 -64 8.5 -56 8.5 -44 L7 -12 L99 -4 L100 1 L99 4 L7 9 L5 40 L33 55 L33 61 L4 53 L2.5 60 L-2.5 60 L-4 53 L-33 61 L-33 55 L-5 40 L-7 9 L-99 4 L-100 1 L-99 -4 L-7 -12 L-8.5 -44 C-8.5 -56 -6 -64 0 -66Z" fill="${DARK}"/><path d="M-15 63.5 L15 63.5" stroke="${DARK}" stroke-width="3.5" stroke-linecap="round"/><path d="M0 -60 C3 -58 4 -52 4 -44 L2.5 46 L-2.5 46 L-4 -44 C-4 -52 -3 -58 0 -60Z M10 -5.5 L94 -.5 L94 .8 L10 1.5Z M-10 -5.5 L-94 -.5 L-94 .8 L-10 1.5Z" fill="#8f897d"/>`;

const html = `<!doctype html><html lang="ar"><head><meta charset="UTF-8"/><base href="${new URL('./', import.meta.url).href}"/><style>
${face('CairoA', 'cairo-arabic-900-normal.woff2')}${face('CairoL', 'cairo-latin-900-normal.woff2', 'U+0000-00FF,U+2013')}${face('Rk', 'lalezar-arabic-400-normal.woff2')}${face('Oh', 'sa-ohoud.ttf')}
${CSS}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:${RED};}
.a{position:absolute;} .tag{opacity:1;font-family:"CairoL","CairoA";font-weight:900;direction:rtl;line-height:1.5;padding:4px 26px;}
.t{direction:rtl;white-space:nowrap;color:${CREAM};}
</style></head><body><svg width="0" height="0" class="a"><defs>${sticker('man', 11, 5, true)}${sticker('car', 10, 5)}${sticker('uav', 7, 4)}</defs></svg>
<div class="a" style="left:${head[0] - 1500}px;top:${head[1] - 1500}px;width:3000px;height:3000px;border-radius:50%;background:repeating-radial-gradient(circle at 50% 50%,${RED} 0 46px,#BE2A21 46px 92px);"></div>
<svg class="a" width="${W}" height="${H}" style="inset:0;overflow:visible;"><path d="M 1110 -8 Q 970 128 858 318" fill="none" stroke="${CREAM}" stroke-width="11" stroke-dasharray="2 26" stroke-linecap="round"/></svg>
<div class="a" style="left:${P.x}px;top:${P.y}px;width:${P.w}px;filter:url(#man);"><img src="${data('halfi.png')}" style="display:block;width:100%;clip-path:polygon(0 0,300px 14px,322px 8px,344px 4px,366px 1.5px,386px 1px,406px 1.5px,428px 4px,450px 8px,472px 14px,100% 0,100% 100%,0 100%);" alt=""/></div>
<svg class="a" style="left:578px;top:184px;overflow:visible;filter:url(#uav);" width="440" height="440" viewBox="-110 -110 220 220"><g transform="rotate(-146)">${DRONE}</g></svg>
<div class="a" style="left:${F.x}px;top:${F.y}px;filter:url(#car);"><canvas id="fire" width="${Math.round(352 * F.k)}" height="${Math.round(400 * F.k)}" style="display:block;clip-path:polygon(${CUT.map(([x, y]) => `${(x * F.k).toFixed(0)}px ${(y * F.k).toFixed(0)}px`).join(',')});"></canvas></div>
<div class="sheetw" style="left:-30px;top:1106px;width:1140px;height:866px;"><div class="sheet" style="background:${CREAM};clip-path:${torn(1140, 866, 't', 24, 22)};"></div><div class="sheet" style="top:20px;background:${DARK};clip-path:${torn(1140, 846, 't', 22, 20)};"></div></div>
${row(1168, `<div class="t" style="font-family:'Rk';font-size:240px;line-height:1;word-spacing:-.03em;text-shadow:${Array.from({length: 14}, (_, i) => `${i + 1}px ${i + 1}px 0 ${RED}`).join(',')};">ضربة ذي قار</div>`)}
<div class="sheetw" style="left:-60px;top:1476px;width:1200px;height:184px;rotate:-1.8deg;"><div class="sheet" style="background:${RED};clip-path:${torn(1200, 184, 'tb', 14, 20)};"></div>${row(31, `<div class="t" style="font-family:'Oh';font-size:120px;line-height:1;word-spacing:.08em;">بس شنو السبب؟</div>`)}</div>
<div class="tag w" style="left:30px;top:944px;font-size:40px;rotate:-3deg;">أبو صالح الحلفي</div>
${row(1762, '<div class="tag w" style="position:relative;font-size:27px;">صورة السيارة: GEOPWATCH</div>')}
<div id="grain"></div><div id="vig"></div>
<script>
// two-ink print of the frame: black dots on red in the shadows, cream dots on red in the lights. Hides the low resolution of the clip
window.print = async (src) => {
  const im = new Image(); im.src = src; await im.decode();
  const c = document.getElementById('fire'), w = c.width, h = c.height, x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(im, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), p = d.data, ink = [20, 18, 16], red = [217, 53, 43], cream = [244, 239, 230], clamp = (v) => Math.min(1, Math.max(0, v));
  const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, f = 2 * Math.PI * Math.SQRT1_2 / 8.5; // 45 degree screen, a dot every 8.5 px
  for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i += 4) {
    const g = Math.pow(clamp((p[i + 1] - 108) / 128), 1.15), s = 0.5 + 0.25 * (Math.cos((k + j) * f) + Math.cos((j - k) * f)); // green channel: flames bright, glow and car dark
    const low = g < 0.5, t = low ? g * 2 : g * 2 - 1, dot = 1 - step(t - 0.13, t + 0.13, s * 0.98 + 0.01), m = t <= 0.01 ? 0 : t >= 0.99 ? 1 : 0.62 * dot + 0.38 * t, A = low ? ink : red, B = low ? red : cream;
    for (let n = 0; n < 3; n++) p[i + n] = A[n] + (B[n] - A[n]) * m;
  }
  x.putImageData(d, 0, 0);
};
</script></body></html>`;

const {chromium} = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright');
const b = await chromium.launch(), p = await b.newPage({viewport: {width: W, height: H}});
p.on('requestfailed', (r) => { console.error('missing', r.url().slice(0, 120)); process.exitCode = 1; });
await p.goto(new URL('./collage-kit.mjs', import.meta.url).href); // file origin, so the local fonts load
await p.setContent(html, {waitUntil: 'load'});
await p.evaluate((s) => window.print(s), data('cover-fire.png'));
await p.evaluate(() => document.fonts.ready.then(() => 1));
mkdirSync(new URL('./renders/', import.meta.url), {recursive: true});
await p.screenshot({path: out});
await b.close();
console.log('ok', out);
