#!/usr/bin/env node
// Cover of the reel, 1080x1920; the profile grid shows only y 240 to 1680, so everything that matters is inside.   node cover.mjs OUT.jpg   (after build.mjs)
import {createRequire} from 'node:module';
import {execSync} from 'node:child_process';
import {readFileSync, writeFileSync, unlinkSync} from 'node:fs';
const chromium = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright').chromium;
const here = (f) => new URL(f, import.meta.url), m = readFileSync(here('motion.js'), 'utf8'), cut = (a, b) => m.slice(m.indexOf(a), m.indexOf(b));
const b64 = (f, t) => `data:${t};base64,${readFileSync(here(f)).toString('base64')}`;
const word = (x, t) => `<div class="t" style="left:${x - 300}px;top:1500px;width:600px;font-size:104px;font-weight:900">${t}</div>`;
const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Cairo;font-weight:200 1000;src:url(${b64('../fonts/cairo/Cairo-Variable.woff2', 'font/woff2')})}
*{margin:0}body{width:1080px;height:1920px;overflow:hidden;position:relative;background:#a81218;font-family:Cairo;color:#fff}body>*{position:absolute}
.t{direction:rtl;text-align:center;white-space:nowrap;line-height:1;text-shadow:0 8px 26px rgba(60,0,4,.4)}</style>
<img src="${b64('assets/img/red.jpg', 'image/jpeg')}" style="left:0;top:0;width:1080px;height:1920px">
<div class="t" style="left:-300px;width:1680px;top:560px;font-size:1080px;font-weight:1000;color:#3a0508;opacity:.2;filter:blur(14px);text-shadow:none">21</div>
<canvas id="c" width="2160" height="3840" style="left:0;top:0;width:1080px;height:1920px"></canvas>
<img src="${b64('assets/3d/cal21.png', 'image/png')}" style="left:255px;top:664px;width:570px;transform:rotate(-3deg);transform-origin:50% 4%;filter:drop-shadow(0 34px 34px rgba(50,0,4,.55))">
<div style="left:528px;top:700px;width:26px;height:26px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#f4f1ec,#8d8a86 55%,#3b3937);box-shadow:4px 12px 12px rgba(50,0,4,.6)"></div>
<div class="t" style="left:0;top:262px;width:1080px;font-size:44px;font-weight:700;direction:ltr">@xtqreports</div>
<div class="t" style="left:0;top:344px;width:1080px;font-size:236px"><span style="font-weight:1000">3 أحداث</span></div>
<div class="t" style="left:0;top:574px;width:1080px;font-size:96px;font-weight:300">بالعراق.. <b style="font-weight:900">بيوم واحد</b></div>
${word(850, 'ضربة')}${word(540, 'بيان')}${word(230, 'عودة')}
<script>const RES=2;${m.match(/const rnd = .*/)?.[0] ?? ''}
${cut('const TONE', 'const pathPts')}
const g=document.getElementById('c').getContext('2d');g.scale(2,2);
const y=(x)=>1452+14*Math.sin(x/170);thread(g,Array.from({length:120},(_,i)=>[-40+i*10,y(-40+i*10)]),14,{tone:'ivory'});[850,540,230].forEach((x)=>knot(g,x,y(x),22,{tone:'ivory'}));</script>`;
const tmp = here('.cover.html'); writeFileSync(tmp, html);
const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1080, height: 1920}, deviceScaleFactor: 1});
p.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
await p.goto(tmp.href); await p.evaluate(() => document.fonts.ready);
await p.screenshot({path: process.argv[2] ?? 'renders/cover.jpg', type: 'jpeg', quality: 95}); await b.close(); unlinkSync(tmp);
