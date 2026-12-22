// Turns every image in input/ into a black-and-white halftone PNG in public/.
// Transparency is kept, so cut-outs stay cut-outs; opaque photos become paper cards.
// Pass --color to keep the original colours.
import sharp from 'sharp';
import {readdirSync, mkdirSync} from 'node:fs';
import {join, parse} from 'node:path';

const root = join(import.meta.dirname, '..');
const keepColor = process.argv.includes('--color');
const CELL = 7; // halftone dot pitch in pixels
mkdirSync(join(root, 'public'), {recursive: true});

for (const file of readdirSync(join(root, 'input')).filter((f) => /\.(png|jpe?g|webp)$/i.test(f))) {
  const out = join(root, 'public', parse(file).name + '.png');
  const img = sharp(join(root, 'input', file)).rotate().resize(1100, 1100, {fit: 'inside'}).ensureAlpha();
  if (!keepColor) {
    const {data, info} = await img.raw().toBuffer({resolveWithObject: true});
    const {width: w, height: h} = info;
    const lum = (x, y) => {
      const i = (Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4;
      return (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
    };
    const px = Buffer.alloc(data.length);
    const c = Math.SQRT1_2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // 45 degree screen: threshold pattern ranges 0..1 inside each cell
        const u = ((x + y) * c * Math.PI * 2) / CELL;
        const v = ((x - y) * c * Math.PI * 2) / CELL;
        const screen = 0.5 + (Math.cos(u) + Math.cos(v)) / 4;
        const l = lum(x, y);
        const dot = Math.min(1, Math.max(0, (l - screen) * 4 + 0.5));
        const g = 0.65 * dot + 0.35 * l; // keep some real tone so faces stay readable
        const i = (y * w + x) * 4;
        px[i] = 22 + g * 226;
        px[i + 1] = 21 + g * 222;
        px[i + 2] = 20 + g * 210;
        px[i + 3] = data[i + 3];
      }
    }
    await sharp(px, {raw: {width: w, height: h, channels: 4}}).png().toFile(out);
  } else {
    await img.png().toFile(out);
  }
  console.log(out);
}
