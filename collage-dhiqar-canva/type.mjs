// Works out where every word sits on the Canva page: size, letter spacing, left and top of its text box, so that the ink is centred where
// pages.mjs says. Canva draws the words with Cairo 2.010 and leaves out the font's kerning, so that is what is measured here. What the
// pictures themselves show (the calendar) uses fonts/cairo.
// In that release joined letters touch without overlapping. Canva's renderer cuts the type size to 1/64 px and moves every letter to the
// nearest quarter of a pixel, so a join that misses a whole pixel shows as a hairline. Size (within 3%) and letter spacing (which only
// shifts whole words) are therefore chosen so that the joins come as near to whole pixels as one size and one spacing for a line allow.
// That holds for exports 1080 pixels wide. seal.py closes what is left in the finished film.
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

const STEP = Array.from({length: 13}, (_, i) => (i - 6) * .006).map((d, _, all) => [d - .012, Math.exp(-d * d / .00065) / all.reduce((t, q) => t + Math.exp(-q * q / .00065), 0)]), quarter = (v) => Math.floor(v * 4 + .5) / 4, part = (v) => Math.min(1, Math.max(0, v)) ** 1.2;
// how dark (0 to 1) the line at a join gets: the letter on the left starts at a and is w wide, the one on the right starts at b. The place
// is known to about .02 px (STEP: how far off, and how often), so this is the average
const line = (a, w, b) => STEP.reduce((t, [d, share]) => { const r = quarter(b + d), l = quarter(a + d) + w, x = Math.floor(r); return t + share * Math.max((1 - part(l - x + 1)) * (1 - part(x - r)), (1 - part(l - x)) * (1 - part(x + 1 - r))); }, 0);
const N = 256, T = new Float32Array(N * N); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) T[i * N + j] = line(i / N + 9, (j - i) / N + 5, j / N + 14);   // by where in its pixel each letter starts
// The size (in 1/64 px) and the letter spacing that hide the joins best. Canva keeps one size and one spacing for a whole text box. The
// spacing is added after every space, after every sign of a word without Arabic letters (a number, a dash, NBC:) and once more at the end
// of the line, but nowhere in a word with Arabic letters: it moves the words, not the letters in them.
export function fit(m, want, range = .03) {
  if (!m.joins.length) return {z: Math.round(want * 64), spacing: 0, half: 0, bad: 0};
  let best = [9]; const n = m.joins.length;
  for (let z = Math.ceil(want * (1 - range) * 64); z <= want * (1 + range) * 64; z++) for (let k = -150; k <= 150; k++) for (let half = 0; half < 1; half += .5) {
    const s = z / 64000, L = k / 5000 * z / 64, x = half + 9e3 - (m.adv * s + (m.gaps + 1) * L) / 2 + L, base = Math.abs(z / 64 / want - 1) * 1.5 + Math.abs(k) / 5000; let bad = 0, sum = 0;
    for (const [a, b, g] of m.joins) { const u = x + a * s + g * L, v = x + b * s + g * L, d = T[((u - Math.floor(u)) * N | 0) * N + ((v - Math.floor(v)) * N | 0)]; sum += d; if (d > bad) bad = d; if (bad + base > best[0]) break; }
    const cost = bad + sum / n * .5 + base; if (cost < best[0]) best = [cost, z, k / 5000, half, bad];
  }
  const [, z, spacing, half, bad] = best; return {z, spacing, half, bad};
}

export async function layout() {
  const b = await chromium.launch(), p = await b.newPage();
  await p.setContent(`<style>${CANVA}</style><canvas id="c" width="6000" height="640"></canvas>`);
  const keys = [...new Set(PAGES.flatMap((q) => q.text.map(([f, s]) => f + '|' + s)))];
  const ink = Object.fromEntries(await p.evaluate(async ([keys, WEIGHT]) => {
    await Promise.all([...document.fonts].map((f) => f.load())); const x = document.querySelector('#c').getContext('2d', {willReadFrequently: true}); x.direction = 'rtl'; x.textAlign = 'center'; const Z = 200, W = 6000, H = 640, X = 3000, Y = 360;
    const mark = /[\u064b-\u065f\u0670]/, arab = /[\u0620-\u064a]/, stop = /[\u0621-\u0625\u0627\u0629\u062f-\u0632\u0648\u0649]/;   // stop: letters that never join the next one
    return keys.map((k) => { const [f, s] = k.split('|'); x.clearRect(0, 0, W, H); x.font = `${WEIGHT[f]} ${Z}px 'Canva Cairo'`; x.fontKerning = 'none'; x.fillText(s, X, Y);   // drawn and read back: the real edges of the ink
      const d = x.getImageData(0, 0, W, H).data; let a = W, b = 0, c = H, e = 0; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (d[(j * W + i) * 4 + 3] > 127) { if (i < a) a = i; if (i > b) b = i; if (j < c) c = j; if (j > e) e = j; }
      const l = [...s], spaced = s.split(' ').flatMap((q, i) => [...(i ? [1] : []), ...Array(q.length).fill(+!/[\u0600-\u06ff]/.test(q))]), after = (n) => spaced.slice(n).reduce((a, q) => a + q, 0), skip = (n) => { while (l[n] && mark.test(l[n])) n++; return n; };
      const next = (i) => { if (!arab.test(l[i]) || stop.test(l[i])) return 0; const n = skip(i + 1); return l[n] && arab.test(l[n]) && l[n] !== '\u0621' ? n : 0; };   // the letter that joins letter i
      const lam = (i) => l[i] === '\u0644' && next(i) && /[\u0622\u0623\u0625\u0627]/.test(l[next(i)]);   // lam and alef are one sign
      const wide = (n, on) => Math.round(x.measureText(l.slice(0, n).join('') + (on ? '\u200d' : '')).width / Z * 1000), adv = wide(l.length), joins = [];              // in thousandths of the size
      l.forEach((q, i) => { const n = next(i); if (!n || lam(i)) return; const z = lam(n) ? next(n) : n; joins.push([adv - wide(skip(z + 1), next(z)), adv - wide(n, 1), after(n)]); });
      return [k, {adv, l: (X - a) / Z, r: (b + 1 - X) / Z, up: (Y - c) / Z, down: (e + 1 - Y) / Z, joins, gaps: after(0)}]; });
  }, [keys, WEIGHT]));
  await b.close(); layout.ink = ink; const done = {};
  return PAGES.map((q) => ({...q, text: q.text.map(([font, words, x, y, color, {s: want, r = 0}]) => {
    const m = ink[font + '|' + words], {z, half, spacing, bad} = done[font + words + want] ??= fit(m, want), size = z / 64;
    const middle = (typeof x === 'string' ? +x.slice(1) - (m.l + m.r) * size / 2 : x) + (m.l - m.r) * size / 2;                   // the ink, not the advance, is centred
    const cx = m.joins.length ? half + Math.round(middle - half) : Math.round(middle * 2) / 2, w = Math.ceil(m.adv * size / 1000 * 1.06 + 24), box = w + (w + cx * 2) % 2, L = spacing * size, from = cx - (m.adv * size / 1000 + (m.gaps + 1) * L) / 2 + L;   // the box starts on a whole pixel
    return {font, words, color, size: Math.ceil(size * 100) / 100, spacing, r, dark: +bad.toFixed(3), joins: m.joins.length, seams: m.joins.map(([, u, g]) => +(from + u * size / 1000 + g * L).toFixed(2)), left: cx - box / 2, width: box, top: Math.round(y + (m.up - m.down) * size / 2 - BASE * size), ink: [Math.round(cx - m.l * size), Math.round(y - (m.up + m.down) * size / 2), Math.round((m.l + m.r) * size), Math.round((m.up + m.down) * size)]};
  })}));
}
if (process.argv[1].endsWith('type.mjs')) for (const q of await layout()) console.log(q.id, q.t, '-', q.end, q.text.map((t) => `${t.words} ${t.font[0]}${t.size} spacing ${t.spacing} ink ${t.ink} dark ${t.dark}/${t.joins}`).join(' | '));
