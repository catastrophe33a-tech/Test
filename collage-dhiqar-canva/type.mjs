// Works out where every word sits: size from the width it should fill, and the top edge Canva needs so that the ink is centred on y.
import {createRequire} from 'node:module';
import {execSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {PAGES} from './pages.mjs';
const file = (pack, name) => readFileSync(new URL(`./node_modules/@fontsource/${pack}/files/${name}-normal.woff2`, import.meta.url)).toString('base64');
const AR = 'U+0600-06FF,U+FB50-FDFF,U+FE70-FEFF', LA = 'U+0000-00FF,U+2013,U+2026';
const face = (fam, pack, name, range, w = 400) => `@font-face{font-family:${fam};font-weight:${w};src:url(data:font/woff2;base64,${file(pack, name)});unicode-range:${range};}`;
export const FACES = face('Jomhuria', 'jomhuria', 'jomhuria-arabic-400', AR) + face('Jomhuria', 'jomhuria', 'jomhuria-latin-400', LA) + face('Cairo', 'cairo', 'cairo-arabic-700', AR, 700) + face('Cairo', 'cairo', 'cairo-latin-700', LA, 700) + face('Anton', 'anton', 'anton-latin-400', LA);
export const PAL = JSON.parse(readFileSync(new URL('./palette.json', import.meta.url)));
export const chromium = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright').chromium;
const BASE = {Jomhuria: .7125, Cairo: .958, Anton: 1.002};   // from the top of a Canva text box down to the baseline, in sizes. Measured on a Canva page

export async function layout() {
  const b = await chromium.launch(), p = await b.newPage();
  await p.setContent(`<style>${FACES}</style><canvas id="c" width="4400" height="640"></canvas>`);
  const keys = [...new Set(PAGES.flatMap((q) => q.text.map(([f, s]) => f + '|' + s)))];
  const ink = Object.fromEntries(await p.evaluate(async (keys) => {
    await Promise.all([...document.fonts].map((f) => f.load())); const x = document.querySelector('#c').getContext('2d', {willReadFrequently: true}); x.direction = 'rtl'; x.textAlign = 'center'; const Z = 200, W = 4400, H = 640, X = 2200, Y = 360;
    return keys.map((k) => { const [f, s] = k.split('|'); x.clearRect(0, 0, W, H); x.font = `${f === 'Cairo' ? 700 : 400} ${Z}px ${f}`; x.fillText(s, X, Y);   // drawn and read back: the real edges of the ink
      const d = x.getImageData(0, 0, W, H).data; let a = W, b = 0, c = H, e = 0; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (d[(j * W + i) * 4 + 3] > 127) { if (i < a) a = i; if (i > b) b = i; if (j < c) c = j; if (j > e) e = j; }
      return [k, {adv: x.measureText(s).width / Z, l: (X - a) / Z, r: (b + 1 - X) / Z, up: (Y - c) / Z, down: (e + 1 - Y) / Z}]; });
  }, keys));
  await b.close();
  return PAGES.map((q) => ({...q, text: q.text.map(([font, words, x, y, color, o = {}]) => {
    const m = ink[font + '|' + words], size = Math.round(o.s || o.w / (m.l + m.r)), w = (m.l + m.r) * size, box = Math.ceil(m.adv * size * 1.06 + 24);
    const cx = (typeof x === 'string' ? +x.slice(1) - w / 2 : x) + (m.l - m.r) * size / 2;                                       // the ink, not the advance, is centred
    return {font, words, color, size, r: o.r || 0, left: Math.round(cx - box / 2), width: box, top: Math.round(y + (m.up - m.down) * size / 2 - BASE[font] * size), ink: [Math.round(cx - m.l * size), Math.round(y - (m.up + m.down) * size / 2), Math.round(w), Math.round((m.up + m.down) * size)]};
  })}));
}
if (process.argv[1].endsWith('type.mjs')) for (const q of await layout()) console.log(q.id, q.t, '-', q.end, q.text.map((t) => `${t.words} ${t.font[0]}${t.size} ink ${t.ink}`).join(' | '));
