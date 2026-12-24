#!/usr/bin/env node
// Third Dhi Qar reel, "One day, three events": paper, a dark room and one red. A red thread runs through all of it.
// node build.mjs   writes index.html, sfx.json and duration. Words and layout are here, everything that moves is in motion.js.
import {createRequire} from 'node:module';
import {execSync} from 'node:child_process';
import {copyFileSync, existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
const chromium = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright').chromium;
const W = 1080, H = 1920, here = (f) => new URL(f, import.meta.url), INK = '#141313', PAPER = '#EAE3DB', RED = '#C8161D', GREY = '#6f6a65';
const MAP = JSON.parse(readFileSync(here('../collage-dhiqar-canva/shapes.json'))).iraq;
const FACES = `@font-face{font-family:'Cairo';font-weight:200 1000;src:url(data:font/woff2;base64,${readFileSync(here('../fonts/cairo/Cairo-Variable.woff2')).toString('base64')});}`;

/* When each scene starts. 100 beats a minute: one beat is 0.6 s. */
export const AT = {A: 0, B: 2.4, C: 5.4, D: 8.4, E: 10.8, F: 18, G: 21, H: 22.8, I: 24.6, J: 28.2, K: 31.2, L: 34.2, M: 36.6, N: 39.6, Q: 44.4, R: 46.8, S: 49.8, U: 51.6, V: 54}, DUR = 57;

/* ---------- building blocks ---------- */
const css = (o) => Object.entries(o).map(([k, v]) => `${k}:${typeof v === 'number' && !/opacity|z-index|font-weight/.test(k) ? +v.toFixed(2) + 'px' : v};`).join('');
const div = (id, o, inner = '', cls = '') => `<div class="ab ${cls}" id="${id}" style="${css(o)}">${inner}</div>`;
const img = (id, file, o) => `<img class="ab" id="${id}" src="assets/${file}" alt="" style="max-width:none;${css(o)}"/>`;
const canvas = (id, o = {}) => `<canvas class="ab" id="${id}" width="${o.w ?? W}" height="${o.h ?? H}" style="left:${o.x ?? 0}px;top:${o.y ?? 0}px;"></canvas>`;
let WIDTH = {}, SEEN = [];   // widths of the lines at 100 px, measured in the first pass
/* A line of words. parts: [words, weight, colour]. y is the baseline. Its size is given (s) or follows from the width it should have (w).
   Words arrive one after the other: the first at `t` seconds after the scene starts, the next ones `gap` later. `end`: when the line leaves. */
function line(id, y, parts, {w, s, x = W / 2, side = 'c', t = 0, gap = .14, end, c = INK, glow = false, cls = '', o = {}, at} = {}) {
  let n = 0; const words = parts.flatMap(([txt, wt = 300, col]) => txt.split(' ').map((v) => `<b class="w" data-t="${(at?.[n] ?? t + gap * n).toFixed(2)}" data-n="${n++}" style="font-weight:${wt};${col ? `color:${col};` : ''}">${v}</b>`)).join(' ');
  SEEN.push([id, words]); const size = s ?? w / (WIDTH[id] ?? 500) * 100, box = side === 'c' ? {left: x - 1500, width: 3000, 'text-align': 'center'} : side === 'r' ? {left: x - 3000, width: 3000, 'text-align': 'right'} : {left: x, width: 3000, 'text-align': 'left'};
  return `<div class="ab ln ${cls}${glow ? ' glow' : ''}" id="${id}"${end ? ` data-out="${end}"` : ''} style="${css({...box, top: y - .866 * size, 'font-size': size, color: c, ...o})}">${words}</div>`;
}
const L = 300, B = 700, X = 1000;   // light, bold, heavy
const small = (id, y, txt, o = {}) => line(id, y, [[txt, o.wt ?? 500]], {s: 40, c: GREY, gap: 0, t: .45, ...o});
const ghost = (id, txt, x, y, size, c, alpha, blur = 9) => div(id, {left: x - 2000, top: y - .866 * size, width: 4000, 'font-size': size, 'font-weight': 1000, color: c, opacity: alpha, filter: `blur(${blur}px)`, 'text-align': 'center'}, txt, 'ln gh');
const head = (id, right, left) => line(id + 'hr', 232, [[right, 700]], {s: 34, x: 1020, side: 'r', t: -9}) + line(id + 'hl', 232, [[left, 500]], {s: 34, x: 60, side: 'l', t: -9, c: GREY}) + div(id + 'hh', {left: 60, top: 258, width: 960, height: 2, background: INK, opacity: .55});
const tag = (id, txt, y = 290) => line(id, y, [[txt, 500]], {s: 46, c: '#cfc8bf', gap: 0, t: .05});
const GROUND = {paper: PAPER, room: '#0a0a0a', red: '#a81218', none: '#000'};
let scenes = []; const scene = (id, bg, inner, o = {}) => scenes.push(`<div class="sc" id="s${id}"><div class="ab ext" style="background:${GROUND[bg]};"></div>${bg === 'none' ? '' : img('bg' + id, `img/${bg}.jpg`, {left: 0, top: 0, width: W, height: H})}<div class="cam" id="c${id}" style="transform-origin:${o.origin ?? '50% 48%'};">${inner}</div>${o.over ?? ''}</div>`);
const frames = (id, dir) => existsSync(here(`./assets/${dir}/`)) ? `<div id="${id}" style="display:none;">${readdirSync(here(`./assets/${dir}/`)).filter((f) => /\d\.(jpg|png)$/.test(f)).sort().map((f) => `<img src="assets/${dir}/${f}" alt=""/>`).join('')}</div>` : '';
const cal = (id, days, o) => div(id, {width: 1000, height: 1330, ...o}, days.map((d) => div(`${id}${d}`, {left: 0, top: 0, width: 1000, height: 1330}, img(`${id}${d}i`, `3d/cal${d}.png`, {left: 0, top: 0, width: 1000}))).join(''));

function build() {
  scenes = []; SEEN = [];
  /* A: the calendar on the thread; its days are torn off down to the 21st */
  scene('A', 'paper', head('a', 'العراق', '21.12.2026') + ghost('ga', '21', 540, 1010, 1150, INK, .05)
    + line('a1', 1265, [['كلّه صار', L]], {s: 116, t: -1, gap: .2}) + line('a2', 1470, [['بيوم واحد', X]], {w: 900, t: .9, gap: .3})
    + div('hang', {left: 0, top: 0, width: W, height: H, 'transform-origin': '540px -700px'}, canvas('thA') + cal('ka', [21, 20, 19, 18], {left: 235, top: 288, 'transform-origin': '0 0', transform: 'scale(.61)'})));
  /* B: three loops of the thread close to three knots */
  scene('B', 'paper', head('b', 'العراق', '21.12.2026') + ghost('gb', '3', 330, 1330, 1300, INK, .05) + canvas('thB')
    + line('b1', 540, [['3', X], ['أحداث', L]], {s: 236, x: 830, side: 'r', t: .18, gap: .2})
    + ['ضربة', 'بيان', 'عودة'].map((v, i) => line('bk' + i, 832 + i * 270, [[v, X]], {s: 190, x: 800, side: 'r', t: .95 + i * .45})).join(''), {origin: '905px 770px'});
  /* C: the car from above, on a road that its lamps uncover */
  scene('C', 'none', div('road', {left: 0, top: 0, width: W, height: H, overflow: 'hidden', isolation: 'isolate'},
      div('rdt', {left: 0, top: -1920, width: W, height: 3840, background: 'url(assets/img/road.jpg) 0 0/1080px 1920px'})
      + div('rdw', {left: 0, top: 0, width: W, height: 700, '-webkit-mask': `url(data:image/png;base64,${readFileSync(here('./assets/img/worn.png')).toString('base64')}) 0 0/1080px 700px`}, line('c1', 200, [['طريق', X]], {s: 215, c: '#f3efe8', t: -9}) + line('c2', 420, [['بغداد – البصرة', X]], {w: 760, c: '#f3efe8', t: -9}))
      + img('lamp', '3d/car_light.jpg', {left: 0, top: 0, width: W, height: H, 'mix-blend-mode': 'multiply', filter: 'brightness(1.9)'}))
    + img('tailglow', '3d/car_light.jpg', {left: 0, top: 0, width: W, height: H, 'mix-blend-mode': 'screen', opacity: .34, '-webkit-mask': 'radial-gradient(ellipse 430px 330px at 540px 1640px,#000 20%,transparent 100%)'}) + img('car', '3d/car.png', {left: 378, top: 948, width: 324, height: 648}),
    {origin: '456px 1545px', over: `<svg class="ab" id="drone" width="1200" height="700" viewBox="-600 -350 1200 700" style="left:0;top:0;overflow:visible;filter:blur(9px);"><path fill="#000" d="M-22 -300Q0 -345 22 -300L30 -60L590 -6V22L30 46L20 210L150 268V288L0 262L-150 288V268L-20 210L-30 46L-590 22V-6L-30 -60Z"/></svg>`
      + div('cdim', {left: 0, top: 0, width: W, height: 900, background: 'linear-gradient(180deg,rgba(0,0,0,.82) 30%,transparent)', opacity: 0}) + line('c3', 430, [['مسيّرة', X]], {w: 700, c: '#fff', glow: true, t: 1.5}) + line('c4', 600, [['استهدفت', L], ['سيارة', B]], {w: 720, c: '#fff', glow: true, t: 1.8, gap: .3})});
  /* D: the footage */
  scene('D', 'none', div('fire', {left: 0, top: 0, width: W, height: H, isolation: 'isolate', background: '#070707'},
      line('d1', 1078, [['4', X]], {s: 850, x: 768, c: PAPER, t: .3, o: {'letter-spacing': 0}}) + `<canvas class="ab" id="fr" width="810" height="773" style="left:-60px;top:430px;width:1200px;height:1145px;mix-blend-mode:screen;-webkit-mask-image:linear-gradient(180deg,transparent,#000 16%,#000 88%,transparent);"></canvas>`),
    {over: div('dsh', {left: 0, top: 1360, width: W, height: 560, background: 'linear-gradient(180deg,transparent,#070707 52%)'}) + line('d2', 375, [['البطحاء', X], ['– ذي قار', L]], {w: 860, c: '#fff', glow: true, t: .05, gap: .1}) + line('d3', 770, [['قتلى', X]], {s: 172, x: 288, c: '#fff', glow: true, t: .75}) + small('d4', 452, 'فيديو: GEOPWATCH', {c: '#cfc8bf', t: .2}) + div('dout', {left: 0, top: 0, width: W, height: H, background: '#000', opacity: 0})});
  /* E: four seats */
  scene('E', 'none', ['dark', 'one', 'two', 'three', 'all', 'grey'].map((k) => img('se_' + k, `3d/seats_${k}.jpg`, {left: 0, top: 140, width: W, height: H})).join(''),
    {origin: '50% 62%', over: line('e1', 390, [['منو كان', L]], {s: 150, c: '#fff', glow: true, t: 0, gap: .12, end: 1.14}) + line('e2', 570, [['بالسيارة؟', X]], {w: 760, c: '#fff', glow: true, t: .3, end: 1.14})
      + line('e3', 430, [['أبو المجتبى', X]], {w: 860, c: '#fff', glow: true, t: 1.2, gap: .1, end: 2.94}) + line('e4', 545, [['قيادي بكتائب حزب الله', L]], {s: 74, c: '#fff', t: 1.46, gap: .06, end: 2.94})
      + line('e5', 440, [['و3', X], ['إيرانيين', X]], {w: 860, c: '#fff', glow: true, t: 3.02, gap: .1, end: 4.74}) + line('e6', 555, [['من فيلق القدس', L], ['– حسب رويترز', L, '#cfc8bf']], {s: 64, c: '#fff', t: 3.26, gap: .05, end: 4.74})
      + line('e7', 285, [['بس أكو رواية ثانية', L]], {s: 78, c: '#cfc8bf', t: 4.82, gap: .07}) + line('e8', 487, [['القتلى الأربعة', L]], {s: 116, c: '#fff', glow: true, t: 5.35, gap: .12}) + line('e9', 632, [['كلهم إيرانيين', X]], {w: 800, c: '#fff', glow: true, t: 5.65, gap: .15}) + small('ea', 352, 'خلية الإعلام الأمني', {s: 46, c: '#cfc8bf', t: 5.05})});
  /* F: the thread asks, then draws a line under the answer */
  scene('F', 'room', ghost('gf', 'منو', 540, 1240, 760, '#fff', .05, 14) + canvas('thF') + line('f1', 420, [['ومنو', L], ['نفّذ؟', X]], {w: 860, c: '#fff', glow: true, t: .02, gap: .2, end: 1.16})
    + line('f2', 790, [['الضربة', L]], {s: 170, c: '#fff', glow: true, t: 1.32}) + line('f3', 1040, [['أمريكية', X]], {w: 860, c: '#fff', glow: true, t: 1.5}) + line('f4', 1250, [['مسؤول أمريكي لشبكة NBC', 400]], {s: 58, c: '#cfc8bf', t: 1.64, gap: .05}));
  /* G: a lectern and nobody behind it */
  scene('G', 'none', img('lec1', '3d/lectern_on.jpg', {left: 0, top: 80, width: W, height: H}) + img('lec0', '3d/lectern_off.jpg', {left: 0, top: 80, width: W, height: H, opacity: 0}) + img('cone', 'img/cone.png', {left: 0, top: 0, width: W, height: H, 'mix-blend-mode': 'screen', opacity: .5}),
    {over: line('g1', 380, [['البنتاغون', L]], {s: 150, c: '#fff', glow: true, t: .1}) + line('g2', 560, [['بلا تعليق', X]], {w: 800, c: '#fff', glow: true, t: .45, gap: .2})});
  /* H: the statement */
  scene('H', 'paper', head('h', 'العراق', '21.12.2026') + ghost('gh', 'بيان', 540, 1330, 700, INK, .05) + line('h1', 400, [['بنفس اليوم..', L]], {s: 124, t: .06, gap: .14}) + line('h2', 690, [['بيان', X]], {w: 700, t: .42}) + line('h3', 895, [['أبو مجاهد العساف', B]], {s: 62, t: .66, gap: .06}) + line('h4', 962, [['المسؤول الأمني لكتائب حزب الله', L]], {s: 50, t: .82, gap: .05})
    + img('mics', '3d/mics.png', {left: -70, top: 930, width: 1220}), {origin: '50% 70%'});
  /* I: mediation hangs by a thread */
  scene('I', 'paper', head('i', 'العراق', '21.12.2026') + line('i1', 440, [['«لم يعد هناك', L]], {s: 122, t: .05, gap: .12}) + line('i2', 582, [['ما يستدعي', B]], {s: 128, t: .42, gap: .12}) + canvas('thI')
    + div('fall', {left: 0, top: 0, width: W, height: H, 'transform-origin': '540px 890px'}, line('i3', 950, [['الوساطة', X]], {w: 880, t: .72})) + line('i4', 800, [['في هذه المرحلة»', L]], {s: 122, t: 2.2, gap: .09}) + line('i5', 940, [['مع علي الزيدي', B]], {s: 112, t: 2.48, gap: .08}) + small('i6', 318, 'أبو مجاهد العساف – المسؤول الأمني لكتائب حزب الله', {s: 40, t: .05}));
  /* J: the door */
  scene('J', 'none', canvas('door'), {origin: '540px 1000px', over: line('j1', 325, [['وبنفس اليوم', L]], {s: 108, c: '#fff', glow: true, t: .06, gap: .14, end: 2.46}) + line('j2', 500, [['أول العوائل', L], ['رجعت', X]], {w: 950, c: '#fff', glow: true, t: .55, gap: .16, end: 2.5}) + div('jwhite', {left: 0, top: 0, width: W, height: H, background: '#f7f2ea', opacity: 0})});
  /* K: twelve years */
  scene('K', 'paper', head('k', 'العراق', '21.12.2026') + line('k1', 410, [['لجرف الصخر', B], ['بعد', L]], {s: 122, t: .1, gap: .12}) + div('k12', {left: 0, top: 380, width: W, height: 800, 'text-align': 'center', 'font-size': 830, 'font-weight': 1000, 'line-height': '800px', background: 'url(assets/img/camp.jpg) 50% 50%/auto 1000px', '-webkit-background-clip': 'text', 'background-clip': 'text', color: 'transparent'}, '12', 'ln')
    + line('k3', 1260, [['سنة', L], ['نزوح', X]], {s: 176, t: .95, gap: .2}) + canvas('thK') + small('k4', 1488, 'أرشيف: مخيم نازحين شمال العراق – 2014', {s: 38, end: 2.45}), {over: img('kred', 'img/red.jpg', {left: 0, top: 0, width: W, height: H, opacity: 0})});
  /* L: why now */
  scene('L', 'red', ghost('gl', 'ليش', 540, 1230, 980, '#3a0508', .38, 16) + line('l1', 430, [['بس', L], ['ليش', X]], {w: 760, c: '#fff', t: .02, gap: .2}) + line('l2', 690, [['هسه؟', X]], {w: 620, c: '#fff', t: .45}) + cal('kl', [15, 16, 17, 18, 19, 20, 21], {left: 230, top: 800, 'transform-origin': '0 0', transform: 'scale(.62)'}));
  /* M: three brigades turn to dust */
  scene('M', 'room', tag('m0', '15 ديسمبر') + line('m1', 412, [['أمر بحل', L]], {s: 116, c: '#fff', glow: true, t: .1, gap: .14}) + line('m2', 618, [['3 ألوية', X]], {w: 640, c: '#fff', glow: true, t: .4, gap: .14}) + [45, 46, 47].map((n, i) => line('mb' + i, 935 + i * 250, [['لواء', L]], {s: 130, x: 930, side: 'r', c: '#fff', t: .7 + i * .1})).join('') + canvas('dust'));
  /* N: one long page. The tank, then, more than a screen further on, the visit */
  scene('N', 'none', div('panN', {left: 0, top: 0, width: W, height: H}, `<div class="ab" style="left:-3300px;top:0;width:4380px;height:${H}px;background:url(assets/img/plain.jpg) 0 0/1080px 1920px;"></div>` + div('band', {left: -2640, top: 930, width: 3720, height: 470, background: RED, 'transform-origin': '100% 50%'})
    + div('pgN', {left: 0, top: 0, width: W, height: H}, head('n', 'العراق', '18.12.2026') + line('n1', 395, [['القوات العراقية', L]], {s: 112, t: .08, gap: .13}) + line('n2', 625, [['تسلّمت', X]], {w: 760, t: .42}) + line('n3', 775, [['جرف الصخر', B]], {s: 122, t: .72, gap: .12}) + div('tkb', {left: -200, top: 400, width: 1480, height: 1000, overflow: 'hidden'}, img('tank', 'img/tank.png', {left: 210, top: 395, width: 1070})) + small('n4', 1488, 'أرشيف: الجيش العراقي – 2011', {s: 38}))
    + div('pgO', {left: -2620, top: 0, width: W, height: H}, head('o', 'العراق', '18.12.2026') + line('o1', 420, [['أول رئيس وزراء', X]], {w: 930, t: 2.5, gap: .12}) + line('o2', 575, [['يدخلها من', L], ['12 سنة', B]], {s: 118, t: 2.95, gap: .11}) + div('vsb', {left: -300, top: 500, width: 1680, height: 900, overflow: 'hidden'}, img('visit', 'img/visit.png', {left: 84, top: 205, width: 1450})) + small('o3', 1488, 'زيارة الزيدي لجرف الصخر – 18 ديسمبر', {s: 38, t: 2.6}))));
  /* Q: the answer from Tehran */
  scene('Q', 'room', tag('q0', '22 ديسمبر – طهران') + line('q1', 470, [['«لن يمر', L], ['دون', L]], {s: 170, c: '#fff', glow: true, t: .1, gap: .16}) + canvas('echo') + line('q3', 900, [['»', L]], {s: 170, x: 150, c: '#fff', glow: true, t: .62}) + line('q2', 1415, [['محمد مخبر', B], ['– مستشار خامنئي', L]], {s: 60, c: '#fff', t: .9, gap: .07}), {origin: '50% 55%'});
  /* R: the answer from Baghdad */
  scene('R', 'paper', head('r', 'العراق', '22.12.2026') + line('r0', 372, [['بغداد:', B]], {s: 84, t: .05}) + line('r1', 505, [['«لن تسمح بانتهاك', L]], {s: 118, t: .25, gap: .12}) + line('r2', 685, [['سيادة العراق»', X]], {w: 930, t: .65, gap: .16}) + canvas('thR') + line('r3', 1480, [['حكومة الزيدي..', B], ['وأمرت بالتحقيق', L]], {s: 58, t: 1.25, gap: .08}));
  /* S: a coincidence? */
  scene('S', 'room', canvas('dice') + line('s1', 1040, [['صدفة؟', X]], {w: 930, c: '#fff', t: .05, o: {'text-shadow': '0 10px 40px rgba(0,0,0,.55)'}}));
  /* U: or a message? */
  scene('U', 'none', img('env', '3d/envelope.jpg', {left: 0, top: 0, width: W, height: H}), {origin: '537px 1148px', over: line('u1', 400, [['لو', L]], {s: 170, c: '#fff', glow: true, t: .08, end: 1.8}) + line('u2', 640, [['رسالة؟', X]], {w: 840, c: '#fff', glow: true, t: .3, end: 1.8})});
  /* V: the end */
  scene('V', 'red', ghost('gv', '؟', 540, 1330, 1500, '#3a0508', .30, 18) + canvas('thV') + line('v1', 645, [['اكتبولي', L]], {s: 176, c: '#fff', t: .2}) + line('v2', 895, [['رأيكم', X]], {w: 560, c: '#fff', t: .45}) + line('v3', 1062, [['بالتعليقات', B]], {s: 120, c: '#fff', t: .75}) + line('v4', 1400, [['@xtqreports', 700]], {s: 66, c: '#fff', t: 1.2, o: {direction: 'ltr'}}));
  return scenes.join('\n');
}

/* ---------- page ---------- */
const STYLE = `${FACES}*{margin:0;padding:0;box-sizing:border-box;}html,body{width:${W}px;height:${H}px;overflow:hidden;background:#000;}
.ab,.cam{position:absolute;}.cam{inset:0;}.sc{position:absolute;inset:0;visibility:hidden;}.ext{inset:-420px;}#world{position:absolute;inset:0;}
.ln{font-family:Cairo,sans-serif;direction:rtl;white-space:nowrap;line-height:1;}.w{display:inline-block;}.glow .w{text-shadow:0 0 34px rgba(255,255,255,.20),0 0 110px rgba(255,255,255,.12);}
#ka21{filter:drop-shadow(18px 34px 30px rgba(58,30,22,.30));}#kl21{filter:drop-shadow(18px 34px 34px rgba(45,0,0,.50));}`;
const b = await chromium.launch(), p = await b.newPage({viewport: {width: W, height: H}});
build(); await p.setContent(`<style>${STYLE}</style>${SEEN.map(([id, words]) => `<div class="ln" style="position:absolute;font-size:100px;" id="m_${id}">${words}</div>`).join('')}`); await p.evaluate(() => document.fonts.ready.then(() => document.fonts.load('900 100px Cairo', 'ض')));
WIDTH = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ln')].map((e) => [e.id.slice(2), e.getBoundingClientRect().width])));
const html = `<!doctype html><html lang="ar" data-resolution="portrait"><head><meta charset="UTF-8"/><meta name="viewport" content="width=${W}, height=${H}"/>
<script src="assets/gsap.min.js"></script><style>${STYLE}</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${DUR}" data-width="${W}" data-height="${H}"><div id="stage" class="clip" data-start="0" data-duration="${DUR}" data-track-index="0" data-layout-allow-overflow data-layout-allow-overlap data-layout-allow-occlusion>
<svg width="0" height="0" style="position:absolute;"><filter id="mb" filterUnits="userSpaceOnUse" x="-420" y="-420" width="1920" height="2760" color-interpolation-filters="sRGB"><feGaussianBlur id="mbs" stdDeviation="0 0"/></filter></svg>
<div id="world">${build()}</div>
<div class="ab" id="flash" style="inset:0;background:#fff;opacity:0;"></div>${[0, 1, 2, 3].map((i) => `<img class="ab gr" src="assets/img/grain${i}.png" alt="" style="left:0;top:0;width:${W}px;height:${H}px;visibility:hidden;"/>`).join('')}</div></div>
${frames('Ffire', 'img/fire')}${frames('Fdice', '3d/dice')}${frames('Fdoor', '3d/door')}
<script>${readFileSync(here('./motion.js'), 'utf8').replace(/__DUR__/g, DUR).replace('__AT__', JSON.stringify(AT)).replace('__MAP__', JSON.stringify(MAP))}</script></body></html>`;
copyFileSync(here('./node_modules/gsap/dist/gsap.min.js'), here('./assets/gsap.min.js')); writeFileSync(here('./index.html'), html); writeFileSync(here('./duration'), String(DUR));
writeFileSync(here('./sound.json'), JSON.stringify({cuts: [AT.C, AT.C + 3, AT.K, AT.V], quiet: [AT.G + 1.25, AT.H]}));   // where the risers end, and the silence after "no comment"
const q = await b.newPage({viewport: {width: W, height: H}}); q.on('pageerror', (e) => console.log('page error:', e.message, e.stack?.split('\n')[1] ?? '')); q.on('requestfailed', (r) => console.log('missing:', r.url().split('/').slice(-2).join('/')));
await q.goto(here('./index.html').href, {waitUntil: 'load'}); const sfx = await q.evaluate(() => window.__sfx); await b.close();
writeFileSync(here('./sfx.json'), JSON.stringify((sfx ?? []).sort((x, y) => x[0] - y[0]))); console.log('ok', scenes.length, 'scenes', sfx?.length, 'sounds', (html.length / 1024).toFixed(0) + ' KB');
