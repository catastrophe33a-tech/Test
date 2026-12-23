// Works out where every word sits on the Canva page: size, left and top of its text box, so that the ink is centred where pages.mjs says.
// Canva draws the words with Cairo 2.010, so that release is measured here. What the pictures themselves show (the calendar) uses fonts/cairo.
// In that release joined letters touch without overlapping, and Canva's renderer leaves a hairline wherever a join falls between two pixels.
// So size and left are nudged until the joins sit on whole pixels. That holds for exports 1080 or 2160 pixels wide.
import {createRequire} from 'node:module';
import {execSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {PAGES} from './pages.mjs';
const b64 = (f) => readFileSync(new URL(f, import.meta.url)).toString('base64');
const face = (fam, w, src, range = '') => `@font-face{font-family:'${fam}';font-weight:${w};src:url(data:font/${src.split('.').pop()};base64,${b64(src)});${range && `unicode-range:${range};`}}`;
const canva = (w) => face('Canva Cairo', w, `./node_modules/@fontsource/cairo/files/cairo-arabic-${w}-normal.woff2`, 'U+0600-06FF,U+200C-200E,U+FB50-FDFF,U+FE70-FEFF') + face('Canva Cairo', w, `./node_modules/@fontsource/cairo/files/cairo-latin-${w}-normal.woff2`, 'U+0000-00FF,U+2013,U+2026');
export const FACES = face('Cairo', 900, '../fonts/cairo/Cairo-Black.ttf'), CANVA = canva(700) + canva(900);
export const PAL = JSON.parse(readFileSync(new URL('./palette.json', import.meta.url)));
export const chromium = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright').chromium;
export const WEIGHT = {bold: 700, heavy: 900};
const BASE = .9635;   // from the top of a Canva text box down to the baseline, in sizes. Measured on an exported page

export async function layout() {
  const b = await chromium.launch(), p = await b.newPage();
  await p.setContent(`<style>${CANVA}</style><canvas id="c" width="6000" height="640"></canvas>`);
  const keys = [...new Set(PAGES.flatMap((q) => q.text.map(([f, s]) => f + '|' + s)))];
  const ink = Object.fromEntries(await p.evaluate(async ([keys, WEIGHT]) => {
    await Promise.all([...document.fonts].map((f) => f.load())); const x = document.querySelector('#c').getContext('2d', {willReadFrequently: true}); x.direction = 'rtl'; x.textAlign = 'center'; const Z = 200, W = 6000, H = 640, X = 3000, Y = 360;
    const mark = /[\u064b-\u065f\u0670]/, arab = /[\u0620-\u064a]/, stop = /[\u0621-\u0625\u0627\u0629\u062f-\u0632\u0648\u0649]/;   // letters that never join the next one
    return keys.map((k) => { const [f, s] = k.split('|'); x.clearRect(0, 0, W, H); x.font = `${WEIGHT[f]} ${Z}px 'Canva Cairo'`; x.fillText(s, X, Y);   // drawn and read back: the real edges of the ink
      const d = x.getImageData(0, 0, W, H).data; let a = W, b = 0, c = H, e = 0; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (d[(j * W + i) * 4 + 3] > 127) { if (i < a) a = i; if (i > b) b = i; if (j < c) c = j; if (j > e) e = j; }
      const joins = [], l = [...s]; l.forEach((q, i) => { if (!arab.test(q) || stop.test(q)) return; let n = i + 1; while (l[n] && mark.test(l[n])) n++; if (!l[n] || !arab.test(l[n]) || l[n] === '\u0621' || q === '\u0644' && /[\u0622\u0623\u0625\u0627]/.test(l[n])) return; joins.push(x.measureText(l.slice(0, n).join('') + '\u200d').width / Z); });
      return [k, {adv: x.measureText(s).width / Z, l: (X - a) / Z, r: (b + 1 - X) / Z, up: (Y - c) / Z, down: (e + 1 - Y) / Z, joins}]; });
  }, [keys, WEIGHT]));
  await b.close();
  return PAGES.map((q) => ({...q, text: q.text.map(([font, words, x, y, color, o = {}]) => {
    const m = ink[font + '|' + words], want = o.s || (o.h ? o.h / (m.up + m.down) : o.w / (m.l + m.r));
    const middle = (s) => (typeof x === 'string' ? +x.slice(1) - (m.l + m.r) * s / 2 : x) + (m.l - m.r) * s / 2;              // the ink, not the advance, is centred
    let best = [9, Math.round(want), 0];
    if (m.joins.length) for (let s = want * .94; s <= want * 1.015; s += .02) { const c = middle(s) + m.adv * s / 2, w = m.joins.map((j) => c - j * s);
      for (let d = -.5; d < .5; d += .04) { let bad = 0, sum = 0; for (const v of w) { const f = v + d - Math.floor(v + d), e = f * (1 - f); if (e > bad) bad = e; sum += e; } const cost = bad + sum / w.length * .5 + Math.abs(s / want - 1) * .25; if (cost < best[0]) best = [cost, s, d, bad]; } }
    const size = +best[1].toFixed(2), box = Math.ceil(m.adv * size * 1.06 + 24), cx = middle(size) + best[2];
    return {font, words, color, size, r: o.r || 0, seam: +(best[3] || 0).toFixed(3), joins: m.joins.length, left: +(cx - box / 2).toFixed(2), width: box, top: Math.round(y + (m.up - m.down) * size / 2 - BASE * size), ink: [Math.round(cx - m.l * size), Math.round(y - (m.up + m.down) * size / 2), Math.round((m.l + m.r) * size), Math.round((m.up + m.down) * size)]};
  })}));
}
if (process.argv[1].endsWith('type.mjs')) for (const q of await layout()) console.log(q.id, q.t, '-', q.end, q.text.map((t) => `${t.words} ${t.font[0]}${t.size} ink ${t.ink} seam ${t.seam}/${t.joins}`).join(' | '));
