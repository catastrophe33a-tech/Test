// npm run still -- --font deco --t 0.5,2.1     صور تجربة
// npm run render -- --font deco                الفيديو الكامل
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), A = process.argv.slice(2);
const arg = (k, d) => { const i = A.indexOf('--' + k); return i < 0 ? d : A[i + 1]; };
const FONTS = {
  deco: { file: 'traced-deco/TracedDeco.ttf', word: 'TALAQA' },
  stripes: { file: 'traced-stripes/TracedStripes.ttf', word: 'TALAQA' },
  cutout: { file: 'traced-cutout/TracedCutoutMono.ttf', word: 'talaqa' },
};
const name = arg('font', 'deco'), F = FONTS[name], bulletKind = arg('bullet', 'slim'), still = A.includes('--still');
const w = +arg('w', 1080), h = Math.round(w * 16 / 9), samples = +arg('samples', still ? 6 : 8), workers = +arg('workers', 4);
const out = path.join(root, 'out'), tag = arg('name', name), frames = path.join(out, 'frames-' + tag); mkdirSync(frames, { recursive: true });
const js = (await build({ entryPoints: [path.join(root, 'src/main.js')], bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const srv = createServer((q, s) => {
  if (q.url === '/') { s.setHeader('content-type', 'text/html'); s.end('<body style="margin:0"><script src="/m.js"></script>'); }
  else if (q.url === '/m.js') { s.setHeader('content-type', 'text/javascript'); s.end(js); }
  else if (q.url === '/font') s.end(readFileSync(path.join(root, '../fonts/restricted', F.file)));
  else { s.statusCode = 404; s.end(); }
}).listen(0); const url = `http://localhost:${srv.address().port}/`;
const browsers = [], launch = async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); browsers.push(b); return b; };
async function open() { // متصفح لكل عملية، لأن الرسم داخل المتصفح الواحد يمشي بالدور
  const browser = await launch();
  const p = await browser.newPage({ viewport: { width: 400, height: 400 } }); p.setDefaultTimeout(0);
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/ReadPixels|favicon|404/.test(m.text()) && console.log(m.text().slice(0, 600))); p.on('pageerror', (e) => console.log('ERR', e.stack));
  await p.goto(url); const info = await p.evaluate((o) => TQ.init(o), { w, h, font: '/font', word: F.word, bullet: bulletKind }); return { p, info };
}
// عينات أكثر وقت الحركة السريعة، حتى الضباب يطلع ناعم
const count = (t) => (t > info.impact - .2 && t < info.impact) || (t > info.impact + info.slow - .02 && t < info.impact + info.slow + 1.5) ? samples * 3 : samples;
const shot = async (p, i, f) => writeFileSync(f, Buffer.from((await p.evaluate(([i, n]) => { TQ.frame(i, n); return TQ.png(); }, [i, count(i / info.fps)])).split(',')[1], 'base64'));
const first = await open(); const info = first.info; writeFileSync(path.join(out, `events-${tag}.json`), JSON.stringify(info, null, 1));
if (still) {
  console.log(JSON.stringify(info));
  for (const t of arg('t', '0.6').split(',')) { const s = Date.now(); await shot(first.p, Math.round(t * info.fps), path.join(out, `still-${tag}-${t}.png`)); console.log(t, Date.now() - s, 'ms'); }
} else {
  const N = Math.round(info.end * info.fps); let next = 0; const s = Date.now();
  if (A.includes('--fresh')) { rmSync(frames, { recursive: true }); mkdirSync(frames); }
  const run = async (p) => { while (next < N) { const i = next++, f = path.join(frames, String(i).padStart(4, '0') + '.png'); if (existsSync(f)) continue; await shot(p, i, f); if (i % 20 === 0) console.log(i, '/', N, Math.round((Date.now() - s) / 1000) + 's'); } };
  const pages = [first.p]; for (let i = 1; i < workers; i++) pages.push((await open()).p);
  await Promise.all(pages.map(run));
  const { makeSound } = await import('./sfx.mjs'); const wav = path.join(out, `sfx-${tag}.wav`); makeSound(info, wav);
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(info.fps), '-i', path.join(frames, '%04d.png'), '-i', wav, '-c:v', 'libx264', '-crf', '16', '-maxrate', '16M', '-bufsize', '12M', '-preset', 'slow', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-t', String(N / info.fps), '-movflags', '+faststart', path.join(out, `talaqa-${tag}.mp4`)], { stdio: 'inherit' });
  console.log('ffmpeg', r.status);
}
await Promise.all(browsers.map((b) => b.close())); srv.close();
