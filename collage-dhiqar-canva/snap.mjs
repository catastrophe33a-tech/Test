#!/usr/bin/env node
// Stills of the reel as it will look in Canva: the picture layer with the words of pages.mjs laid over it.
//   node snap.mjs <folder> [time,time,...]   without times: one still per page, 70% of the way through it
import {mkdirSync} from 'node:fs';
import {FACES, PAL, chromium, layout} from './type.mjs';
const [dir, list] = process.argv.slice(2), pages = await layout(); mkdirSync(dir, {recursive: true});
const times = list ? list.split(',').map(Number) : pages.map((p) => p.t + (p.end - p.t) * .7);
const word = (t) => `<div style="position:absolute;left:${t.left}px;top:${t.top}px;width:${t.width}px;height:${1.2 * t.size}px;font:${t.font === 'Cairo' ? 700 : 400} ${t.size}px/1 ${t.font};color:${PAL[t.color]};text-align:center;direction:${/[\u0600-\u06ff]/.test(t.words) ? 'rtl' : 'ltr'};white-space:nowrap;${t.r ? `transform:rotate(${t.r}deg);` : ''}"><span style="position:absolute;left:0;right:0;top:${{Jomhuria: .1, Cairo: .0913, Anton: .0787}[t.font] * t.size}px">${t.words}</span></div>`;
const shape = ([x, y, w, h, c, r]) => `<div style="position:absolute;left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px;background:${PAL[c]};transform:rotate(${r}deg)"></div>`;
const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1080, height: 1920}});
p.on('pageerror', (e) => console.log('page error:', e.message));
await p.goto(new URL('./index.html', import.meta.url).href, {waitUntil: 'load'}); await p.addStyleTag({content: FACES}); await p.evaluate(() => { const d = document.createElement('div'); d.id = 'words'; d.style.cssText = 'position:absolute;inset:0;z-index:99'; document.body.append(d); return Promise.all([...document.fonts].map((f) => f.load())).then(() => 1); });
let i = 0; for (const t of times) { const q = pages.findLast((v) => v.t <= t + 1e-3);
  await p.evaluate(([t, html]) => { window.__timelines.main.seek(t, false); document.querySelector('#words').innerHTML = html; }, [t, q.text.map(word).join('') + q.box.map(shape).join('')]);
  await p.screenshot({path: `${dir}/${String(i++).padStart(2, '0')}-${q.id}.png`}); }
await b.close(); console.log(i, 'stills');
