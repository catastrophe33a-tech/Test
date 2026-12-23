#!/usr/bin/env node
// "One day, three events" (21 December 2026): vertical 1080x1920 Arabic reel built from pictures made in Photoshop and Lightroom.
//   node build.mjs   writes index.html, sfx.json and duration. The motion is in motion.js, the facts and sources in FACTS.md
import {readFileSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {execSync} from 'node:child_process';
import {geoPath} from 'd3-geo';
import {MAPS, PLACE, highway, shape} from './maps.mjs';

const DUR = 50.4, W = 1080, H = 1920;
const here = (f) => new URL(f, import.meta.url);
// the ten shades. Each event has its own: the strike is blushed, the statement honey, the return sage
const PAL = JSON.parse(readFileSync(here('./palette.json')));
const {night: INK, ivory: CREAM, burgundy: BURGUNDY, blushed: BLUSHED, rose: ROSE, nude: NUDE, feathers: FEATHERS, honey: HONEY, sage: SAGE, olive: OLIVE} = PAL;

/* ---------- building blocks ---------- */
const css = (o) => Object.entries(o).map(([k, v]) => `${k}:${typeof v === 'number' && !/opacity|line-height|z-index/.test(k) ? v + 'px' : v};`).join('');
const text = (cls) => (id, str, o = {}) => { const {fit, size = 200, class: more = '', ...rest} = o; return `<div class="${cls} hid ${more}" id="${id}"${fit ? ` data-fit="${fit}"` : ''} style="font-size:${size}px;${css(rest)}">${str}</div>`; };
const oh = text('oh'), ca = text('ca'), an = text('an');                       // title, information, numerals
const pl = (id, str, size, bg = INK, fg = CREAM, o = {}) => ca(id, str, {size, background: bg, color: fg, padding: '.02em .5em .1em', ...o});
const row = (y, inner, side = 'center') => `<div class="row" style="top:${y}px;justify-content:${side};">${inner}</div>`;
const right = (y, inner) => row(y, inner, 'flex-end');
const img = (id, file, o) => `<img class="ab" id="${id}" src="assets/img/${file}" alt="" style="max-width:none;${css(o)}"/>`;
const sheet = (id, file, cols, rows, o) => `<div class="ab" id="${id}" style="background:url(assets/img/${file}) 0 0/${cols * 100}% ${rows * 100}% no-repeat;${css(o)}"></div>`;
const full = {left: 0, top: 0, width: W, height: H};
const box = (o, inner = '') => `<div class="ab" style="${css(o)}">${inner}</div>`;
const scenes = [];
const scene = (id, bg, inner) => scenes.push(`<div class="sc" id="${id}" style="background:${bg};">${inner}</div>`);
// "1 | title" line that opens a part large and then shrinks into the corner
const head = (id, n, str, bg, fg = CREAM) => right(296, `<div class="head hid" id="${id}"><span class="num" style="background:${bg};">${n}</span><span class="oh" style="font-size:176px;color:${fg};">${str}</span></div>`);
const date = (id, n, fg = CREAM, nc = ROSE) => right(292, `<div class="head hid" id="${id}"><span class="an" style="font-size:210px;color:${nc};">${n}</span><span class="oh" style="font-size:136px;color:${fg};">ديسمبر</span></div>`);

/* ---------- the day, then three panels ---------- */
scene('sA', INK, `${sheet('fa', 'd-fire.jpg', 7, 3, full)}${sheet('fag', 'd-fire-glitch.jpg', 7, 3, {...full, opacity: 0})}
  ${box({...full, background: 'linear-gradient(180deg,rgba(14,14,14,.88) 0,rgba(14,14,14,.62) 36%,rgba(14,14,14,.12) 56%,rgba(14,14,14,0) 70%,rgba(14,14,14,.55) 100%)'})}
  ${right(296, pl('a1', '21 ديسمبر 2026', 70, BLUSHED))}${row(392, oh('a2', 'يوم واحد', {fit: 960}), 'center')}
  ${row(770, `<div class="head hid st" id="a3" data-fit="960" style="font-size:300px;gap:.1em;"><span class="an" style="font-size:1.5em;color:${HONEY};">3</span><span class="oh" style="font-size:1em;">أحداث</span></div>`)}`);
const panel = (id, y, h, bg, pic, n, str, ty, nc, tc, extra = '') => `<div class="ab hid" id="${id}" style="left:0;top:${y}px;width:${W}px;height:${h}px;overflow:hidden;background:${bg};">${pic}<div class="row" style="top:${ty}px;justify-content:center;"><div class="head${extra}" id="${id}t" style="gap:44px;"><span class="an" style="font-size:400px;color:${nc};">${n}</span><span class="oh" style="font-size:330px;color:${tc};">${str}</span></div></div></div>`;
scene('sP', 'rgba(14,14,14,.66)', `
  ${panel('p3', 1072, 848, CREAM, img('p3i', 'd-camp.jpg', {left: -300, top: -250, height: 1180}), 3, 'عودة', 40, SAGE, CREAM, ' st')}
  ${panel('p2', 612, 448, HONEY, img('p2i', 'd-page.jpg', {left: -60, top: -120, width: 1240, 'mix-blend-mode': 'multiply', opacity: 0.5, transform: 'rotate(-4deg)'}), 2, 'بيان', 6, INK, CREAM, ' st')}
  ${panel('p1', 0, 600, INK, sheet('p1i', 'd-fire.jpg', 7, 3, {left: 0, top: -640, width: W, height: H}), 1, 'ضربة', 176, ROSE, CREAM, ' st')}`);

/* ---------- the strike: map, then the footage ---------- */
const wide = MAPS.wide, close = MAPS.close, [bx, by] = wide.proj(PLACE.batha), K = close.proj.scale() / wide.proj.scale();
const cb = close.proj(PLACE.batha), OX = 80, OY = 25;                           // the wide map hangs over the frame by OX, OY
const provinces = JSON.parse(readFileSync(here('./data/iraq-provinces.json'))).features;
const dhiqar = geoPath(wide.proj).digits(2)(provinces.find((f) => f.properties.name === 'Dhi-Qar'));
const road = geoPath(wide.proj).digits(2)(highway);
const [gx, gy] = wide.proj(PLACE.baghdad), [sx, sy] = wide.proj(PLACE.basra);
const pin = (id, x, y, r = 15) => `<div class="ab hid pin" id="${id}" style="left:${(x - r).toFixed(1)}px;top:${(y - r).toFixed(1)}px;width:${2 * r}px;height:${2 * r}px;"></div>`;
scene('sB', INK, `
  <div class="ab" id="mc" style="left:${-OX}px;top:${-OY}px;width:${wide.w}px;height:${wide.h}px;transform-origin:${bx.toFixed(1)}px ${by.toFixed(1)}px;">
    ${img('m1', 'd-map1.jpg', {left: 0, top: 0, width: wide.w})}
    ${img('m2', 'd-map2.jpg', {left: +(bx - cb[0] / K).toFixed(2), top: +(by - cb[1] / K).toFixed(2), width: +(close.w / K).toFixed(2), opacity: 0})}
    <svg class="ab" width="${wide.w}" height="${wide.h}" style="left:0;top:0;overflow:visible;"><defs><mask id="rm" maskUnits="userSpaceOnUse" x="0" y="0" width="${wide.w}" height="${wide.h}"><path id="rdraw" d="${road}" fill="none" stroke="#fff" stroke-width="30"/></mask></defs>
      <path id="dq" d="${dhiqar}" fill="${BLUSHED}" style="mix-blend-mode:multiply;opacity:0;"/>
      <g mask="url(#rm)" fill="none" stroke-linejoin="round"><path id="rd1" d="${road}" stroke="${INK}" stroke-width="15"/><path id="rd2" d="${road}" stroke="${CREAM}" stroke-width="4" stroke-dasharray="13 9"/></g></svg>
  ${pin('bg', gx, gy)}${pin('bs', sx, sy)}
  ${ca('bgl', 'بغداد', {size: 52, background: INK, padding: '0 .45em .08em', right: +(wide.w - gx + 30).toFixed(0), top: +(gy - 42).toFixed(0), position: 'absolute'})}${ca('bsl', 'البصرة', {size: 52, background: INK, padding: '0 .45em .08em', right: +(wide.w - sx - 60).toFixed(0), top: +(sy + 32).toFixed(0), position: 'absolute'})}
  </div><canvas id="bu" class="ab" width="${W}" height="${H}" style="inset:0;"></canvas>
  ${row(1424, pl('brd', 'طريق بغداد – البصرة', 58, CREAM, INK))}
  ${[0, 1, 2].map((i) => `<div class="ab hid ring" id="rg${i}" style="left:240px;top:600px;width:600px;height:600px;border-color:${i % 2 ? CREAM : ROSE};"></div>`).join('')}${pin('hitp', 540, 900, 26)}
  ${row(1000, oh('b1', 'البطحاء', {fit: 800, class: 'st'}))}${row(1330, pl('b2', 'محافظة ذي قار', 66, BLUSHED))}
  ${head('h1', 1, 'الضربة', BLUSHED)}
  <div class="ab hid" id="ff" style="left:-24px;top:560px;width:1128px;height:1076px;background:${CREAM};">${sheet('fc', 'd-clip.jpg', 8, 9, {left: 12, top: 12, width: 1104, height: 1052})}</div>
  ${ca('fcr', 'فيديو: <bdi>GEOPWATCH</bdi>', {size: 32, background: 'rgba(14,14,14,.82)', padding: '.05em .6em .15em', left: 40, top: 1500, position: 'absolute'})}
  ${row(306, `<div class="oh hid" id="b3" data-fit="980" style="background:${INK};padding:.02em .2em .1em;">مسيّرة استهدفت سيارة</div>`)}
  ${right(600, `<div class="head hid st" id="b4" style="gap:30px;"><span class="an" style="font-size:380px;color:${ROSE};">4</span><span class="oh" style="font-size:250px;">قتلى</span></div>`)}
  <div class="ab hid" id="flash" style="inset:-60px;background:${CREAM};"></div>`);

/* ---------- who was in the car, who did it ---------- */
const who = (id, y, n, nc, name, size, sub, bg) => `<div class="ab hid" id="${id}" style="left:0;top:${y}px;width:${W}px;height:300px;"><div class="ab" id="${id}l" style="left:60px;right:60px;top:0;height:6px;background:${CREAM};transform-origin:right;"></div>
  <span class="an ab" style="right:60px;top:34px;font-size:262px;color:${nc};">${n}</span><span class="oh ab" style="right:250px;top:20px;font-size:${size}px;">${name}</span><span class="ca ab" style="right:250px;top:206px;font-size:50px;background:${bg};color:${CREAM};padding:0 .5em .1em;">${sub}</span></div>`;
scene('sC', INK, `${img('ci', 'd-bg-who.jpg', full)}
  ${row(300, oh('c0', 'منو كان بالسيارة؟', {fit: 960}))}
  ${who('c1', 520, 1, ROSE, 'أبو المجتبى', 158, 'قيادي بكتائب حزب الله', BLUSHED)}${who('c2', 824, 3, NUDE, 'إيرانيين', 158, 'من فيلق القدس – حسب رويترز', BURGUNDY)}
  <div class="ab hid" id="c3" style="left:0;top:1196px;width:${W}px;height:270px;background:${CREAM};"><span class="ca ab" style="right:60px;top:-34px;font-size:46px;background:${INK};color:${CREAM};padding:0 .5em .1em;">بس أكو رواية ثانية</span><span class="ca ab" style="right:60px;top:44px;font-size:58px;color:${INK};">خلية الإعلام الأمني:</span><span class="ca ab" style="right:60px;top:138px;font-size:72px;color:${BLUSHED};">القتلى الأربعة كلهم إيرانيين</span></div>`);
scene('sU', INK, `${img('ui', 'd-bg-usa.jpg', full)}${img('us', 'd-usa.png', {left: -60, top: 470, width: 1200})}
  ${row(306, oh('u0', 'ومنو نفّذ؟', {fit: 900}))}
  ${row(812, pl('u1', 'مسؤول أمريكي لشبكة <bdi>NBC</bdi>:', 54, INK))}${row(912, `<div class="oh hid" id="u2" data-fit="900" style="background:${BURGUNDY};padding:.1em .2em .06em;">الضربة أمريكية</div>`)}
  ${row(1240, `<div class="ca hid" id="u3" style="font-size:84px;color:${CREAM};border:9px solid ${CREAM};background:${INK};padding:.02em .5em .14em;">البنتاغون: بلا تعليق</div>`)}`);

/* ---------- the statement ---------- */
scene('sD', HONEY, `${img('di', 'd-bg-page.jpg', full)}
  <div class="ab" style="inset:0;perspective:1700px;"><div class="ab hid" id="pg" style="left:38px;top:452px;width:1004px;height:1130px;overflow:hidden;background:#fff;box-shadow:0 40px 80px rgba(0,0,0,.45);"><img src="assets/img/d-page.jpg" alt="" style="width:1004px;display:block;"/><div class="ab" id="hl" style="left:90px;top:150px;width:800px;height:58px;background:${HONEY};mix-blend-mode:multiply;opacity:0;transform-origin:right;"></div></div></div>
  ${head('h2', 2, 'البيان', INK)}
  <div class="ab hid" id="dby" style="left:0;top:1296px;width:${W}px;height:204px;background:${INK};"><span class="ca ab" style="right:60px;top:10px;font-size:66px;color:${CREAM};">أبو مجاهد العساف</span><span class="ca ab" style="right:60px;top:108px;font-size:48px;color:${NUDE};">المسؤول الأمني لكتائب حزب الله</span></div>`);
scene('sQ', CREAM, `${img('qi', 'd-bg-quote.jpg', full)}
  ${row(400, oh('q1', '«لم يعد هناك', {fit: 900, color: INK}))}${row(660, oh('q2', 'ما يستدعي الوساطة', {fit: 980, color: BURGUNDY}))}${row(880, oh('q3', 'في هذه المرحلة»', {fit: 960, color: INK}))}
  ${row(1176, `<div class="oh hid" id="q4" data-fit="760" style="background:${INK};padding:.02em .25em .12em;">مع علي الزيدي</div>`)}`);

/* ---------- the return ---------- */
scene('sE', CREAM, `${img('ei', 'd-camp.jpg', {left: 0, top: -14, height: 1948})}${img('eg', 'd-camp-glitch.jpg', {left: 0, top: -14, height: 1948, opacity: 0})}
  ${head('h3', 3, 'العودة', OLIVE, INK)}
  ${row(690, an('yr', '2014', {size: 490, color: INK, class: 'yr'}))}
  ${row(560, `<div class="oh hid" id="e1" data-fit="960" style="background:${INK};padding:.1em .2em .08em;">أول العوائل رجعت</div>`)}${row(800, `<div class="oh hid" id="e2" data-fit="900" style="background:${OLIVE};padding:.1em .2em .06em;">لجرف الصخر</div>`)}${row(1176, pl('e3', 'بعد 12 سنة نزوح', 92))}
  ${row(1424, pl('e4', 'أرشيف: مخيم نازحين شمال العراق – 2014', 32))}`);

/* ---------- why now? ---------- */
scene('sF', ROSE, `${img('fi', 'd-bg-why.jpg', full)}
  ${row(470, oh('f1', 'بس ليش', {fit: 860}))}${row(840, oh('f2', 'هسه؟', {fit: 900, color: INK}))}
  <div class="ab hid" id="cal" style="left:120px;top:420px;width:840px;height:860px;background:${CREAM};overflow:hidden;"><div class="ab" style="left:0;top:0;width:840px;height:150px;background:${INK};"></div><span class="oh ab" style="left:0;right:0;top:-14px;text-align:center;width:840px;font-size:138px;">ديسمبر</span><div class="ab" id="cald" style="left:0;top:172px;width:840px;height:680px;"><span class="an ab" id="caln" style="left:0;width:840px;text-align:center;top:26px;font-size:620px;color:${BLUSHED};">21</span></div></div>`);

/* ---------- the week before ---------- */
const unit = (n, y) => `<div class="ab hid" id="w${n}" style="left:0;top:${y}px;width:${W}px;height:226px;background:${CREAM};"><span class="oh ab" style="right:90px;top:14px;font-size:160px;color:${INK};">لواء</span><span class="an ab" style="left:110px;top:12px;font-size:200px;color:${INK};">${n}</span><div class="ab" id="x${n}" style="left:40px;right:40px;top:98px;height:32px;background:${BLUSHED};transform-origin:right;transform:scaleX(0);"></div></div>`;
scene('sG', INK, `${img('gi', 'd-bg-days.jpg', full)}${date('g0', 15)}${row(530, oh('g1', 'أمر بحل 3 ألوية', {fit: 960}))}${unit(45, 772)}${unit(46, 1018)}${unit(47, 1264)}`);
scene('sT', FEATHERS, `${img('ti', 'd-tanks.jpg', {left: 0, top: -16, height: 1951})}${img('tg', 'd-tanks-glitch.jpg', {left: 0, top: -16, height: 1951, opacity: 0})}
  ${date('t0', 18, CREAM, NUDE)}${row(520, oh('t1', 'القوات العراقية', {fit: 940}))}${row(790, `<div class="oh hid" id="t2" data-fit="960" style="background:${OLIVE};padding:.1em .2em .06em;">تسلّمت جرف الصخر</div>`)}
  ${img('tk', 'd-tank.png', {left: -60, top: 890, width: 1230, opacity: 0})}${row(1530, pl('t3', 'أرشيف: الجيش العراقي – 2011', 32))}`);
scene('sV', SAGE, `${img('vi', 'd-bg-visit.jpg', full)}
  ${row(262, oh('v1', 'أول رئيس وزراء', {fit: 960}))}${row(462, oh('v2', 'يدخلها من 12 سنة', {fit: 980, color: INK}))}
  ${img('vp', 'd-visit.png', {left: -240, top: 744, width: 1500, opacity: 0})}
  ${box({left: 0, top: 1480, width: W, height: 460, background: INK})}${row(1500, ca('v3', 'زيارة الزيدي لجرف الصخر – 18 ديسمبر', {size: 48}))}`);

/* ---------- the day after ---------- */
const city = (k, w, left, top) => { const [x, y] = shape(k).city, s = w / 1080; return [left + x * s, top + y * s]; };
const land = (id, k, w, left, top, name, side) => { const [x, y] = city(k, w, left, top); return `${img(id, `d-${k}.png`, {left, top, width: w})}${pin(id + 'p', x, y, 20)}${ca(id + 'n', name, {size: 58, background: INK, padding: '0 .45em .08em', position: 'absolute', top: +(y - 48).toFixed(0), ...(side === 'l' ? {right: +(W - x + 36).toFixed(0)} : {left: +(x + 36).toFixed(0)})})}`; };
scene('sH', INK, `${img('hi', 'd-bg-iran.jpg', full)}${date('r0', 22)}${land('ir', 'iran', 1160, -40, 440, 'طهران', 'r')}
  ${row(880, oh('r1', '«لن يمر دون رد»', {fit: 980, class: 'st'}))}${row(1160, pl('r2', 'محمد مخبر – مستشار خامنئي', 58, CREAM, INK))}`);
scene('sJ', INK, `${img('ji', 'd-bg-iraq.jpg', full)}${date('j0', 22, CREAM, HONEY)}${land('iq', 'iraq', 1160, -40, 440, 'بغداد', 'l')}
  ${row(838, `<div class="oh hid" id="j1" data-fit="960" style="background:${OLIVE};padding:.1em .18em .06em;">«لن تسمح بانتهاك</div>`)}${row(1064, `<div class="oh hid" id="j2" data-fit="900" style="background:${OLIVE};padding:.1em .18em .06em;">سيادة العراق»</div>`)}
  ${row(1344, pl('j3', 'حكومة الزيدي.. وأمرت بالتحقيق', 58))}`);

/* ---------- the question ---------- */
const chip = (id, str, bg) => `<div class="oh hid" id="${id}" style="font-size:128px;background:${bg};color:${CREAM};padding:.1em .2em .06em;">${str}</div>`;
scene('sZ', INK, `${sheet('zf', 'd-fire-end.jpg', 6, 4, full)}${box({...full, background: 'linear-gradient(180deg,rgba(14,14,14,.5) 0,rgba(14,14,14,.3) 40%,rgba(14,14,14,.62) 100%)'})}
  ${row(420, oh('z1', 'صدفة؟', {fit: 820}))}${row(860, `<div class="oh hid" id="z2" data-fit="920" style="background:${CREAM};color:${BURGUNDY};padding:.1em .2em .06em;">لو رسالة؟</div>`)}
  <div class="row" style="top:470px;justify-content:center;direction:rtl;gap:26px;">${chip('z3a', 'ضربة', BLUSHED)}${chip('z3b', 'بيان', HONEY)}${chip('z3c', 'عودة', SAGE)}</div>${row(740, oh('z4', 'بنفس اليوم', {fit: 960}))}
  ${row(400, oh('z5', 'اكتبولي رأيكم', {fit: 980}))}${row(690, `<div class="oh hid" id="z6" data-fit="840" style="background:${NUDE};color:${BURGUNDY};padding:.1em .2em .06em;">بالتعليقات</div>`)}
  <svg class="ab hid" id="z7" width="200" height="220" viewBox="0 0 200 220" style="left:440px;top:1030px;overflow:visible;"><path d="M100 0 V170 M20 96 L100 180 L180 96" fill="none" stroke="${CREAM}" stroke-width="34"/></svg>
  ${row(1312, pl('z8', '<bdi dir="ltr">@xtqreports</bdi>', 76, CREAM, INK))}`);
scene('sW', INK, `${sheet('wf', 'd-fire.jpg', 7, 3, full)}${sheet('wg', 'd-fire-glitch.jpg', 7, 3, {...full, opacity: 0})}`);

/* ---------- page ---------- */
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), tint = (c) => rgb(c).map((v, i) => [0, 1, 2, 3, 4].map((j) => (j === i ? (v / rgb(CREAM)[i]).toFixed(3) : 0)).join(' ')).join('  ') + '  0 0 0 1 0';
const face = (fam, file, range) => `@font-face{font-family:"${fam}";src:url(assets/fonts/${file});${range ? `unicode-range:${range};` : ''}}`;
const html = `<!doctype html><html lang="ar" data-resolution="portrait"><head><meta charset="UTF-8"/><meta name="viewport" content="width=${W}, height=${H}"/>
<script src="assets/gsap.min.js"></script><style>
${face('Oh', 'sa-ohoud.ttf')}${face('CairoA', 'cairo-arabic-900-normal.woff2')}${face('CairoL', 'cairo-latin-900-normal.woff2', 'U+0000-00FF,U+2013')}${face('Anton', 'anton-latin-400-normal.woff2')}
*{margin:0;padding:0;box-sizing:border-box;}[data-fit]{font-size:200px;}html,body{width:${W}px;height:${H}px;overflow:hidden;background:${INK};}
.ab{position:absolute;}.hid{opacity:0;}.sc{position:absolute;inset:0;overflow:hidden;visibility:hidden;}#sA{visibility:visible;}#a1,#a2{opacity:1;}
.row{position:absolute;left:0;right:0;padding:0 60px;display:flex;}
.oh{font-family:"Oh","CairoA";direction:rtl;white-space:nowrap;line-height:1.22;color:${CREAM};word-spacing:.08em;}
.ca{font-family:"CairoL","CairoA";font-weight:900;direction:rtl;white-space:nowrap;line-height:1.5;color:${CREAM};}
.an{font-family:"Anton";line-height:1.16;direction:ltr;color:${ROSE};}
.head{display:flex;direction:rtl;align-items:center;gap:26px;transform-origin:100% 0;white-space:nowrap;}
.num{font-family:"Anton";font-size:132px;line-height:150px;width:150px;height:158px;text-align:center;color:${CREAM};}
.st,.st .oh,.st .an{-webkit-text-stroke:.085em ${INK};paint-order:stroke fill;}#yr{-webkit-text-stroke:.07em ${CREAM};paint-order:stroke fill;}#b1,#t1,#r1,#z1,#z4,#z5,#f1{-webkit-text-stroke:.085em ${INK};paint-order:stroke fill;}#h1 .oh,#h2 .oh,#t0 .oh{-webkit-text-stroke:.09em ${INK};paint-order:stroke fill;}#h3 .oh{-webkit-text-stroke:.09em ${CREAM};paint-order:stroke fill;}#t0 .an{-webkit-text-stroke:.07em ${INK};paint-order:stroke fill;}
.pin{border-radius:50%;background:${BLUSHED};border:5px solid ${CREAM};box-shadow:0 0 0 5px ${INK};}
#m2{mask-image:linear-gradient(90deg,transparent,#000 13%,#000 87%,transparent),linear-gradient(transparent,#000 9%,#000 91%,transparent);mask-composite:intersect;}
.ring{border-radius:50%;border:16px solid ${ROSE};}
#hud{left:60px;top:214px;width:960px;display:flex;direction:rtl;gap:14px;}
.seg{flex:1;position:relative;height:12px;background:${INK};box-shadow:0 0 0 3px ${CREAM};}.seg i{position:absolute;inset:0;transform-origin:right;transform:scaleX(0);}
</style></head><body><svg width="0" height="0" style="position:absolute"><filter id="gl" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
<feTurbulence id="gln" type="fractalNoise" baseFrequency="0 0.009" numOctaves="3" seed="1" result="n"/><feColorMatrix in="n" values="1 0 0 0 0  0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 1" result="m"/>
<feComponentTransfer in="m" result="bands"><feFuncR type="discrete" tableValues=".5 .5 .12 .5 .42 .5 .86 .5 .5 .5"/></feComponentTransfer>
<feDisplacementMap id="gld" in="SourceGraphic" in2="bands" scale="0" xChannelSelector="R" yChannelSelector="G" result="d"/>
${[['r', ROSE], ['c', HONEY]].map(([k, c]) => `<feColorMatrix in="d" values="${tint(c)}" result="${k}"/><feOffset id="gl${k}" in="${k}" dx="0" result="${k}2"/>`).join('')}
<feBlend in="d" in2="r2" mode="lighten" result="e"/><feBlend in="e" in2="c2" mode="lighten"/></filter></svg>
<div id="root" data-composition-id="main" data-start="0" data-duration="${DUR}" data-width="${W}" data-height="${H}"><div id="stage" class="clip" data-start="0" data-duration="${DUR}" data-track-index="0" data-layout-allow-overflow data-layout-allow-overlap data-layout-allow-occlusion>
<div id="cam" class="ab" style="inset:0;">${scenes.join('\n')}</div>
<div id="hud" class="ab hid"><div class="seg"><i id="s1" style="background:${ROSE};"></i></div><div class="seg"><i id="s2" style="background:${HONEY};"></i></div><div class="seg"><i id="s3" style="background:${SAGE};"></i></div></div>
<canvas id="dots" class="ab" width="${W}" height="${H}" style="inset:0;"></canvas></div></div>
<script>${readFileSync(here('./motion.js'), 'utf8').replace('__PAL__', JSON.stringify(PAL)).replace(/__DUR__/g, DUR).replace(/__K__/g, K.toFixed(5)).replace('__SHIFT__', JSON.stringify([540 + OX - bx, 900 + OY - by].map((v) => +v.toFixed(1))))}</script></body></html>`;

/* ---------- set every data-fit text to its width, then save ---------- */
const {chromium} = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright');
writeFileSync(here('./index.html'), html);
const b = await chromium.launch(), p = await b.newPage({viewport: {width: W, height: H}});
p.on('pageerror', (e) => console.log('page error:', e.message)); p.on('requestfailed', (r) => console.log('missing:', r.url()));
await p.goto(here('./index.html').href, {waitUntil: 'load'});
await p.evaluate(() => Promise.all([...document.fonts].map((f) => f.load())).then(() => 1));
const {sizes, sfx} = await p.evaluate(() => ({sfx: window.__sfx, sizes: [...document.querySelectorAll('[data-fit]')].map((e) => [e.id, Math.floor(parseFloat(getComputedStyle(e).fontSize) * +e.dataset.fit / e.offsetWidth)])}));
await b.close();
let done = html;
for (const [id, size] of sizes) done = done.replace(new RegExp(`(id="${id}" data-fit="\\d+" style=")(font-size:\\d+px;)?`), `$1font-size:${size}px;`);
writeFileSync(here('./index.html'), done);
writeFileSync(here('./duration'), String(DUR));
writeFileSync(here('./sfx.json'), JSON.stringify(sfx.sort((x, y) => x[0] - y[0])));
console.log('ok', sfx.length, 'cues', sizes.map((s) => s.join(':')).join(' '));
