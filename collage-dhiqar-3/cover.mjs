#!/usr/bin/env node
// Cover of the reel, 1080x1920; the profile grid shows only y 240 to 1680, so everything that matters is inside.   node cover.mjs OUT.jpg   (after build.mjs)
import {createRequire} from 'node:module';
import {execSync} from 'node:child_process';
import {readFileSync, writeFileSync, unlinkSync} from 'node:fs';
const chromium = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright').chromium;
const here = (f) => new URL(f, import.meta.url), m = readFileSync(here('motion.js'), 'utf8'), cut = (a, b) => m.slice(m.indexOf(a), m.indexOf(b));
const b64 = (f, t) => `data:${t};base64,${readFileSync(here(f)).toString('base64')}`;
const word = (x, t) => `<div class="t o" style="left:${x - 300}px;top:1512px;width:600px;font-size:150px">${t}</div>`;
const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Cairo;font-weight:200 1000;src:url(${b64('../fonts/cairo/Cairo-Variable.woff2', 'font/woff2')})}
@font-face{font-family:Omar;src:url(${b64('../fonts/restricted/omar-arabic/OmarArabic-Regular.otf', 'font/otf')})}
.t.p{position:absolute;left:0;width:1000px;color:#1b1a1a;text-shadow:none}
.o{font-family:Omar,Cairo;font-weight:400}
*{margin:0}body{width:1080px;height:1920px;overflow:hidden;position:relative;background:#a81218;font-family:Cairo;color:#fff}body>*{position:absolute}
.t{direction:rtl;text-align:center;white-space:nowrap;line-height:1;text-shadow:0 8px 26px rgba(60,0,4,.4)}</style>
<img src="${b64('assets/img/red.jpg', 'image/jpeg')}" style="left:0;top:0;width:1080px;height:1920px">
<div class="t" style="left:-300px;width:1680px;top:560px;font-size:1080px;font-family:Omar;color:#3a0508;opacity:.2;filter:blur(14px);text-shadow:none">21</div>
<canvas id="c" width="2160" height="3840" style="left:0;top:0;width:1080px;height:1920px"></canvas>
<div style="left:285px;top:728px;width:1000px;height:1330px;transform:scale(.51) rotate(-3deg);transform-origin:0 0;margin-top:14px;filter:drop-shadow(0 60px 60px rgba(50,0,4,.55))">
<canvas id="k" width="1000" height="1330" style="position:absolute;left:0;top:0"></canvas>
<div class="t o p" style="top:325px;font-size:165px">الإثنين</div><div class="t o p" style="top:462px;font-size:670px;color:#c8161d">21</div><div class="t o p" style="top:1085px;font-size:120px">ديسمبر 2026</div></div>
<div style="left:527px;top:758px;width:26px;height:26px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#f4f1ec,#8d8a86 55%,#3b3937);box-shadow:4px 12px 12px rgba(50,0,4,.6)"></div>
<div class="t" style="left:0;top:262px;width:1080px;font-size:44px;font-weight:700;direction:ltr">@xtqreports</div>
<div class="t o" style="left:0;top:326px;width:1080px;font-size:345px">3 أحداث</div>
<div class="t o" style="left:0;top:602px;width:1080px;font-size:142px">بالعراق.. بيوم واحد</div>
${word(850, 'ضربة')}${word(540, 'بيان')}${word(230, 'عودة')}
<script>const RES=2;${m.match(/const rnd = .*/)?.[0] ?? ''}
${cut('const TONE', 'const pathPts')}
const g=document.getElementById('c').getContext('2d');g.scale(2,2);
const y=(x)=>1478+14*Math.sin(x/170);thread(g,Array.from({length:120},(_,i)=>[-40+i*10,y(-40+i*10)]),14,{tone:'ivory'});[850,540,230].forEach((x)=>knot(g,x,y(x),22,{tone:'ivory'}));
// the page of the calendar without its Cairo words: every row runs straight from the paper left of them to the paper right of them
const im=new Image();im.src='${b64('assets/3d/cal21.png', 'image/png')}';window.ready=im.decode().then(()=>{const k=document.getElementById('k').getContext('2d');k.drawImage(im,0,0);const a=140,b=870,d=k.getImageData(0,310,1000,960),q=d.data,mean=(x,r,c)=>{let s=0,n=0;for(let v=Math.max(0,r-6);v<=Math.min(959,r+6);v++)for(let u=x-8;u<=x+8;u++){s+=q[(v*1000+u)*4+c];n++}return s/n;};
for(let r=0;r<960;r++){const e=[0,1,2].map((c)=>[mean(a,r,c),mean(b,r,c)]);for(let x=a;x<b;x++)for(let c=0;c<3;c++)q[(r*1000+x)*4+c]=e[c][0]+(e[c][1]-e[c][0])*(x-a)/(b-a)+(Math.sin(x*12.9+r*78.2)*43758.5%1)*.6;}k.putImageData(d,0,310);});</script>`;
const tmp = here('.cover.html'); writeFileSync(tmp, html);
const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1080, height: 1920}, deviceScaleFactor: 1});
p.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
await p.goto(tmp.href); await p.evaluate(() => Promise.all([document.fonts.ready, window.ready]));
await p.screenshot({path: process.argv[2] ?? 'renders/cover.jpg', type: 'jpeg', quality: 95}); await b.close(); unlinkSync(tmp);
