// Films the reel as pictures, at any sharpness: node film.mjs OUTDIR [SCALE] [FROM] [TO] [WORKERS]
// SCALE 1.3333333 = 1440x2560 (the page itself is 1080x1920), FROM and TO in seconds. KEEP=1 skips pictures that are already there.
// The hyperframes renderer only offers 1080 or 4K, and Instagram takes neither as its best: it asks for 2K.
import {createRequire} from 'node:module'; import {execSync} from 'node:child_process'; import {createServer} from 'node:http';
import {writeFileSync, mkdirSync, existsSync, statSync, readFileSync} from 'node:fs'; import {fileURLToPath} from 'node:url'; import {join, normalize, extname} from 'node:path';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright'); }

const HERE = fileURLToPath(new URL('.', import.meta.url)), [out = 'renders/frames', scale = '1.3333333', a = '0', z = readFileSync(HERE + 'duration', 'utf8'), workers = '4'] = process.argv.slice(2), FPS = 30;
const MIME = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2'};
const web = createServer((q, r) => { const f = join(HERE, normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)));
  if (!f.startsWith(HERE) || !existsSync(f) || !statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, {'content-type': MIME[extname(f)] || 'application/octet-stream'}); r.end(readFileSync(f)); });
await new Promise((ok) => web.listen(0, '127.0.0.1', ok)); const url = `http://127.0.0.1:${web.address().port}/index.html`;

mkdirSync(out, {recursive: true}); const first = Math.round(+a * FPS), F = Array.from({length: Math.round(+z * FPS) - first}, (_, i) => first + i), N = Math.min(+workers, F.length), size = Math.ceil(F.length / N), t0 = Date.now(); let done = 0, bad = 0;
const wrong = (...m) => { bad++; console.error(...m); };
await Promise.all(Array.from({length: N}, async (_, w) => {
  const b = await pw.chromium.launch({args: ['--disable-checker-imaging', '--force-color-profile=srgb', '--disable-lcd-text']}), p = await b.newPage({viewport: {width: 1080, height: 1920}, deviceScaleFactor: +scale});
  p.on('pageerror', (e) => wrong('ERR', e.message)); p.on('requestfailed', (r) => wrong('MISSING', r.url())); p.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) wrong(r.status(), r.url()); });
  await p.goto(url, {waitUntil: 'load'}); await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
  for (const n of F.slice(w * size, (w + 1) * size)) { const f = `${out}/frame_${String(n).padStart(6, '0')}.jpg`; if (process.env.KEEP && existsSync(f) && statSync(f).size > 0) { done++; continue; }
    await p.evaluate((t) => { window.__timelines.main.time(t); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }, n / FPS); writeFileSync(f, await p.screenshot({type: 'jpeg', quality: 97, animations: 'allow', caret: 'initial'})); done++; }
  await b.close(); }));
web.close(); console.log(done, 'pictures in', ((Date.now() - t0) / 1000).toFixed(1), 's', bad ? `, ${bad} problems` : ''); process.exit(bad ? 1 : 0);
