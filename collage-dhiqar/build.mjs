#!/usr/bin/env node
// "Dhi Qar strike": vertical 1080x1920 Arabic reel in the Vox-style look of the collage skill.
//   node build.mjs   writes index.html and sfx.json. Facts and sources: FACTS.md
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {geoMercator, geoPath} from 'd3-geo';
import {feature} from 'topojson-client';
import {CSS, DEFS, HELPERS, torn} from './collage-kit.mjs';
import {bake, M} from './bake.mjs';

const DUR = 62, W = 1080, H = 1920, PAD = 70;
const RED = '#D9352B', INK = '#141210', CREAM = '#F4EFE6', PAPER = '#ECE4D4', DARK = '#1F1D1B';
const SFX = [];
const js = [];
const sfx = (t, f, g) => SFX.push([+t.toFixed(3), f, g]);
const T = (s) => js.push(s);

/* ---------- building blocks ---------- */
const BAKE = {};
const baked = (name, w, inner) => { BAKE[name] = {w, inner}; return `<div class="cut bk"><img src="assets/baked/${name}.png" style="width:${w + 2 * M}px;margin:${-M}px;max-width:none;" alt=""/></div>`; };
const photo = (name, w, file) => baked(name, w, `<img class="cut" src="assets/img/${file}" alt=""/>`);
const has = (f) => existsSync(new URL(`./assets/img/${f}`, import.meta.url));
// archive footage as a sprite sheet (cols x rows of frames), stepped by the timeline
const clip = (id, file, cols, rows, style) => `<div id="${id}" style="position:absolute;background:url(assets/img/${file}) 0 0/${cols * 100}% ${rows * 100}% no-repeat;${style}"></div>`;
const play = (tl, id, t, d, from, to, cols, rows, loops = 1) => T(`play(${tl},"#${id}",${t},${d},${from},${to},${cols},${rows},${loops});`);
const row = (y, inner) => `<div style="position:absolute;left:0;right:0;top:${y}px;display:flex;justify-content:center;">${inner}</div>`;
const tagC = (id, text, y, kind = '', size = 46) => row(y, `<div class="tag ${kind}" id="${id}" style="position:relative;font-size:${size}px;">${text}</div>`);
const tagAt = (id, text, x, y, kind = '', size = 38) => `<div class="tag ${kind}" id="${id}" style="left:${x}px;top:${y}px;font-size:${size}px;">${text}</div>`;
const title = (id, text, y, size) => row(y, `<div class="t3d" id="${id}" style="position:relative;font-size:${size}px;">${text}</div>`);
const paper = (id, x, y, w, h, inner, bg = CREAM) => `<div class="sheetw" id="${id}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;opacity:0;"><div class="sheet" style="background:${bg};clip-path:${torn(w, h, 'ltrb', 11, 18)};"></div>${inner}</div>`;
const overlay = (inner) => `<svg width="${W}" height="${H}" style="position:absolute;inset:0;overflow:visible;">${inner}</svg>`;
const mk = (id, d, w = 11, c = RED) => `<path class="mk" id="${id}" d="${d}" style="stroke:${c};stroke-width:${w};" />`;
const ring = (id, cx, cy, rx, ry, w) => mk(id, `M ${cx - rx} ${cy + 8} C ${cx - rx - 6} ${cy - ry * 1.25}, ${cx + rx + 4} ${cy - ry * 1.3}, ${cx + rx} ${cy} C ${cx + rx - 4} ${cy + ry * 1.3}, ${cx - rx + 14} ${cy + ry * 1.28}, ${cx - rx - 8} ${cy - 18}`, w);
const rings = (id, cx, cy, r, bg = '#EFE7D6') => `<div id="${id}" style="position:absolute;left:${cx - r}px;top:${cy - r}px;width:${2 * r}px;height:${2 * r}px;border-radius:50%;background:repeating-radial-gradient(circle at 50% 50%, ${RED} 0 34px, ${bg} 34px 68px);"></div>`;
const news = (id, text, x, y, w, r) => `<div class="news" id="${id}" style="left:${x}px;top:${y}px;width:${w}px;transform:rotate(${r}deg);clip-path:${torn(w, 120, 'lr', 8, 14)};">${text}</div>`;
const grid = (x, y, w, h, r) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;transform:rotate(${r}deg);background:#F1ECE0;background-image:linear-gradient(rgba(60,60,60,.22) 1.5px,transparent 1.5px),linear-gradient(90deg,rgba(60,60,60,.22) 1.5px,transparent 1.5px);background-size:34px 34px;clip-path:${torn(w, h, 'ltrb', 10, 18)};"></div>`;
const xs = (list) => list.map(([x, y]) => `<svg style="position:absolute;left:${x}px;top:${y}px;" width="44" height="44"><path d="M6 6 L38 38 M38 6 L6 38" stroke="${RED}" stroke-width="6" stroke-linecap="round"/></svg>`).join('');

// scene: a torn sheet sliding over the last one. `edge` is the torn, leading side.
const scenes = [];
const scene = (id, at, end, edge, bg, inner) => {
  const w = W + 2 * PAD, h = H + 2 * PAD;
  scenes.push(`<div class="sheetw" id="${id}" style="left:${-PAD}px;top:${-PAD}px;width:${w}px;height:${h}px;${at ? 'visibility:hidden;' : ''}"><div class="sheet" style="background:${bg};clip-path:${torn(w, h, at ? edge : '', 28, 26)};overflow:hidden;"><div id="${id}in" style="position:absolute;left:${PAD}px;top:${PAD}px;width:${W}px;height:${H}px;">${inner}</div></div></div>`);
  if (at) {
    const [axis, from] = {l: ['x', W + 200], r: ['x', -W - 200], t: ['y', H + 200], b: ['y', -H - 200]}[edge];
    T(`tl.set("#${id}",{visibility:"visible"},${at});`);
    T(`tl.fromTo("#${id}",{${axis}:${from}},{${axis}:0,duration:.42,ease:"power3.inOut",immediateRender:true},${at});`);
    sfx(at, 'paper-slide', 1); sfx(at, 'whoosh', 0.3);
  }
  T(`tl.set("#${id}",{filter:"none"},${(at + 0.45).toFixed(2)});`); // the big soft shadow is only seen while the sheet slides in
  if (end < DUR) T(`tl.set("#${id}",{visibility:"hidden"},${end});`);
  T(`tl.fromTo("#${id}in",{scale:1},{scale:1.045,transformOrigin:"540px 860px",duration:${(end - at).toFixed(2)},ease:"none",immediateRender:false},${at});`);
};
const pop = (id, t, r = -3) => { T(`pop("#${id}",${t},${r});`); sfx(t, 'paper-flick', 0.7); };
const slam = (id, t, r = -2) => { T(`slam("#${id}",${t},${r});`); sfx(t + 0.16, 'hit', 0.9); };
const enter = (id, t, from, d = 0.45) => { T(`enter("#${id}",${t},${JSON.stringify(from)},${d});`); sfx(t, 'paper-slide', 0.8); sfx(t + d * 0.7, 'paper-tap', 0.8); };
const draw = (id, t, d = 0.4) => { T(`draw("#${id}",${t},${d});`); sfx(t, 'marker', 0.6); };

/* ---------- map of Iraq as a paper cutout ---------- */
const topo = JSON.parse(readFileSync(new URL('./node_modules/world-atlas/countries-10m.json', import.meta.url)));
const iraq = feature(topo, topo.objects.countries).features.find((f) => f.id === '368');
const LL = {baghdad: [44.36, 33.31], basra: [47.78, 30.51], batha: [45.95, 31.12], jurf: [44.21, 32.86]};
const HWY = [LL.baghdad, [44.55, 32.6], [45.0, 31.95], LL.batha, [46.6, 30.85], LL.basra];
const map = (id, center, scale, cx, cy) => {
  const proj = geoMercator().center(center).scale(scale).translate([cx, cy]);
  const path = geoPath(proj).digits(1);
  const d = path(iraq);
  return {
    at: (k) => proj(LL[k]).map(Math.round),
    road: path({type: 'LineString', coordinates: HWY}),
    svg: `<svg id="${id}" width="${W}" height="${H}" style="position:absolute;inset:0;overflow:visible;opacity:0;"><defs><pattern id="${id}p" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="5" cy="5" r="2.3" fill="#141210" opacity=".3"/></pattern></defs>
      <path d="${d}" transform="translate(8 18)" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="30" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${RED}" stroke-width="28" stroke-linejoin="round"/><path d="${d}" fill="#C9C3B6" stroke="${CREAM}" stroke-width="16" stroke-linejoin="round" paint-order="stroke"/><path d="${d}" fill="url(#${id}p)"/></svg>`,
  };
};
const dot = (id, [x, y], fill = RED) => `<div class="pin" id="${id}" style="left:${x - 17}px;top:${y - 17}px;width:34px;height:34px;background:${fill};"></div>`;

/* ---------- drawn paper cutouts ---------- */
const CAR = `<svg class="cut" viewBox="-215 -225 430 235" style="overflow:visible;display:block;width:100%;"><path d="M-190 -30 L-190 -100 Q-185 -118 -150 -122 L-90 -130 L-30 -196 Q-20 -206 0 -206 L120 -206 Q138 -206 146 -192 L176 -128 Q200 -122 200 -96 L200 -30Z" fill="#D8D2C6"/><path d="M-190 -70 L200 -70 L200 -30 L-190 -30Z" fill="#8f897d"/><path d="M-62 -130 L-14 -184 L34 -184 L34 -130Z M50 -130 L50 -184 L112 -184 L136 -130Z" fill="#1b1917"/><path d="M42 -126 L42 -34 M-66 -126 L-66 -34" stroke="#57524a" stroke-width="4"/><circle cx="-110" cy="-28" r="42" fill="#1b1917"/><circle cx="-110" cy="-28" r="18" fill="#b9b3a6"/><circle cx="118" cy="-28" r="42" fill="#1b1917"/><circle cx="118" cy="-28" r="18" fill="#b9b3a6"/></svg>`;
const DRONE = `<svg class="cut" viewBox="-100 -75 200 165" style="overflow:visible;display:block;width:100%;"><path d="M0 -70 L14 -20 L96 26 L96 44 L14 30 L12 58 L34 74 L34 84 L-34 84 L-34 74 L-12 58 L-14 30 L-96 44 L-96 26 L-14 -20Z" fill="#3a3733"/><path d="M0 -70 L6 -20 L6 58 L-6 58 L-6 -20Z" fill="#8f897d"/></svg>`;
const TANK = `<svg class="cut" viewBox="-300 -190 620 260" style="overflow:visible;display:block;width:100%;"><path d="M-270 -40 L-230 -80 L230 -80 L275 -40 L240 40 L-235 40Z" fill="#6d685e"/><path d="M-110 -82 L-90 -150 L90 -156 L130 -82Z" fill="#8f897d"/><path d="M-100 -132 L-300 -146 L-300 -130 L-100 -108Z" fill="#57524a"/><path d="M-20 -154 L-20 -176 L46 -176 L46 -156Z" fill="#57524a"/><rect x="-262" y="-30" width="528" height="86" rx="43" fill="#24211e"/>${[-205, -123, -41, 41, 123, 205].map((x) => `<circle cx="${x}" cy="13" r="31" fill="#a8a296"/><circle cx="${x}" cy="13" r="11" fill="#24211e"/>`).join('')}</svg>`;
const star = (n, r1, r2, seed) => Array.from({length: n * 2}, (_, i) => { const r = (i % 2 ? r2 : r1) * (0.82 + 0.3 * Math.abs(Math.sin(seed + i * 2.7))); const a = (i * Math.PI) / n; return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`; }).join(' ');
const item = (id, x, y, w, inner) => `<div class="it" id="${id}" style="left:${x}px;top:${y}px;width:${w}px;">${inner}</div>`;

/* ===== cold open: archive drone footage. Runs before the rest, which is shifted by INTRO seconds ===== */
const INTRO = has('mq9.jpg') ? 2.6 : 0;
const cold = !INTRO ? '' : `<div class="sheetw" id="s0" style="left:${-PAD}px;top:${-PAD}px;width:${W + 2 * PAD}px;height:${H + 2 * PAD}px;filter:none;"><div class="sheet" style="background:${DARK};clip-path:${torn(W + 2 * PAD, H + 2 * PAD, 'b', 28, 26)};overflow:hidden;"><div style="position:absolute;left:${PAD}px;top:${PAD}px;width:${W}px;height:${H}px;">
  ${clip('mq9', 'mq9.jpg', 6, 6, `left:0;top:0;width:${W}px;height:${H}px;`)}<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(20,18,16,.55),transparent 35%,transparent 50%,rgba(20,18,16,.75));"></div>
  ${tagC('t0x', 'أرشيف: مسيّرة أمريكية MQ-9', 250, 'w', 34)}${title('ti0', 'ضربة بمسيّرة', 1080, 185)}${tagC('t0a', 'البطحاء – ذي قار', 1290, 'r', 80)}</div></div></div>`;

/* ===== S1 0-5.4: the place ===== */
const m1 = map('m1', [44.4, 32.6], 5300, 560, 790);
scene('s1', 0, 5.8, '', PAPER, `
  ${grid(-30, 250, 480, 380, -5)}${grid(700, 1120, 420, 360, 6)}
  <div id="sun1" style="position:absolute;left:330px;top:640px;width:560px;height:560px;border-radius:50%;background:${RED};opacity:0;"></div>
  ${m1.svg}
  ${overlay(`<path id="hw" d="${m1.road}" fill="none" stroke="${INK}" stroke-width="13" stroke-linejoin="round" stroke-linecap="round" opacity="0"/>${ring('r1', ...m1.at('batha'), 88, 66)}`)}
  ${dot('p1a', m1.at('baghdad'), INK)}${dot('p1b', m1.at('basra'), INK)}${dot('p1c', m1.at('batha'))}
  ${tagAt('t1a', 'بغداد', m1.at('baghdad')[0] - 160, m1.at('baghdad')[1] - 30)}${tagAt('t1b', 'البصرة', m1.at('basra')[0] - 200, m1.at('basra')[1] + 34)}
  ${tagAt('t1c', 'البطحاء', m1.at('batha')[0] - 320, m1.at('batha')[1] - 20, 'r', 56)}
  ${xs([[120, 700], [930, 560], [880, 380]])}
  ${title('ti1', 'ذي قار', 250, 210)}${tagC('t1d', '21 ديسمبر 2026', 1270, '', 74)}${tagC('t1e', 'طريق بغداد – البصرة الدولي', 1395, 'w', 50)}`);
enter('m1', 0.05, {y: -900, rotation: -7}, 0.5);
T(`tl.fromTo("#sun1",{opacity:1,scale:0},{opacity:1,scale:1,duration:.4,ease:sm("back.out(1.6)",.4),immediateRender:false},.3);`);
slam('ti1', 0.55); slam('t1d', 1.0, 2); draw('hw', 1.7, 0.9); pop('p1a', 1.65); pop('t1a', 1.75); pop('p1b', 2.55); pop('t1b', 2.6); pop('t1e', 1.95, 2);
pop('p1c', 3.1); slam('t1c', 3.25, -3); draw('r1', 3.5, 0.4);
T(`tl.to("#s1in",{scale:2.1,x:${540 - m1.at('batha')[0]},y:${900 - m1.at('batha')[1]},transformOrigin:"${m1.at('batha').map((v) => v + 'px').join(' ')}",duration:.9,ease:"power3.in",overwrite:"auto"},4.5);`);
sfx(4.4, 'riser', 0.5);

/* ===== S2 5.3-11.2: the strike (drawn, labelled as an illustration) ===== */
const HIT = 7.2;
// strike footage: each file is tied to its own on-screen credit; the first one present is used
const FIRE = [['fire.jpg', 'أجيال – ajial.net'], ['fire-geopwatch.jpg', 'GEOPWATCH']].find(([f]) => has(f));
scene('s2', 5.3, 11.7, 't', DARK, `
  <div style="position:absolute;left:0;top:880px;width:${W}px;height:300px;background:#3A3733;"></div><div style="position:absolute;left:0;top:872px;width:${W}px;height:10px;background:${CREAM};"></div>
  <div id="lane" style="position:absolute;left:-400px;top:1020px;width:2400px;height:16px;background:repeating-linear-gradient(90deg,${CREAM} 0 110px,transparent 110px 200px);"></div>
  <svg id="burst" width="${W}" height="${H}" style="position:absolute;inset:0;overflow:visible;opacity:0;"><g transform="translate(560 780)"><polygon points="${star(15, 640, 380, 1)}" fill="${CREAM}"/><polygon points="${star(14, 560, 310, 4)}" fill="${RED}"/><polygon points="${star(12, 330, 180, 2)}" fill="${INK}"/><polygon points="${star(10, 230, 120, 6)}" fill="${CREAM}"/></g></svg>
  ${overlay(`<path id="fly" d="M 1130 420 Q 900 690 700 700" fill="none" stroke="${RED}" stroke-width="8" stroke-dasharray="3 20" stroke-linecap="round"/>`)}
  ${item('car', 130, 640, 640, baked('car', 640, CAR))}${item('drone', 560, 610, 220, `<div style="transform:rotate(-104deg);">${baked('drone', 220, DRONE)}</div>`)}
  ${tagC('t2x', 'رسم توضيحي', 250, 'w', 32)}
  ${FIRE ? `<div class="sheetw" id="fire" style="left:30px;top:190px;width:1020px;height:975px;opacity:0;"><div style="position:absolute;inset:-14px;background:${RED};clip-path:${torn(1048, 1003, 'ltrb', 12, 20)};"></div><div style="position:absolute;inset:0;background:${CREAM};clip-path:${torn(1020, 975, 'ltrb', 11, 18)};"></div><div style="position:absolute;inset:16px;overflow:hidden;clip-path:${torn(988, 943, 'ltrb', 9, 16)};">${clip('firec', FIRE[0], 8, 6, 'inset:0;')}</div><div class="tag w" style="opacity:1;left:60px;top:66px;font-size:36px;text-transform:none;">فيديو: ${FIRE[1]}</div></div>` : ''}
  ${title('h2a', 'مسيّرة بارتفاع منخفض', 1165, 112)}${tagC('t2b', 'اخترقت النافذة الخلفية', 1335, 'r', 64)}${tagC('t2c', 'حسب شاهد عيان ومسؤول محلي', 1450, 'w', 34)}
  <div id="flash" style="position:absolute;inset:-80px;background:#fff;opacity:0;"></div>`);
T(`tl.set("#t2x",{opacity:1},5.3);`);
enter('car', 5.5, {x: -900}, 0.4);
T(`tl.fromTo("#lane",{x:0},{x:400,duration:${HIT - 5.4},ease:"none",immediateRender:false},5.4);`);
T(`tl.fromTo("#drone",{opacity:1,x:400,y:-290,rotation:-22},{opacity:1,x:0,y:0,rotation:0,duration:1.2,ease:"power1.in",immediateRender:false},${HIT - 1.2});`);
sfx(HIT - 1.2, 'drone', 2.2); sfx(HIT, 'boom', 2.4);
T(`tl.set(["#drone","#fly"],{opacity:0},${HIT});tl.fromTo("#flash",{opacity:1},{opacity:0,duration:.45,ease:"power1.out",immediateRender:false},${HIT});`);
T(`tl.fromTo("#burst",{opacity:1,scale:.15,rotation:-12},{opacity:1,scale:1,rotation:0,transformOrigin:"560px 780px",duration:.4,ease:sm("back.out(1.5)",.4),immediateRender:false},${HIT});`);
T(`tl.to("#burst",{scale:1.1,duration:3.6,ease:"none"},${HIT + 0.45});tl.to("#car",{rotation:-7,y:-26,duration:.25,ease:sm("back.out(3)",.25)},${HIT});`);
T(`[26,-22,18,-14,9,-5,0].forEach((v,i)=>tl.to("#cam",{x:v,y:-v*.7,duration:.06,ease:"none"},${HIT}+i*.06));`);
T(`tl.fromTo("#h2a",{opacity:0,y:200},{opacity:1,y:0,duration:.3,ease:sm("back.out(1.5)",.3),immediateRender:false},8.2);`); sfx(8.2, 'paper-slide', 0.8);
if (FIRE) { enter('fire', 7.7, {y: 1500, rotation: 9, end: -1.5}, 0.4); play('tl', 'firec', 7.7, 4, 0, 47, 8, 6); T(`tl.set("#t2x",{opacity:0},7.85);`); }
slam('t2b', 8.95); pop('t2c', 9.6, 2);

/* ===== S3 11.2-17.4: who ===== */
scene('s3', 11.2, 17.8, 'l', PAPER, `
  ${grid(-20, 380, 420, 420, -5)}
  <div id="r3w" style="position:absolute;inset:0;opacity:0;">${rings('r3', 640, 760, 470, PAPER)}</div>
  ${item('halfi', 235, 330, 800, photo('halfi', 800, 'halfi.png'))}
  <div style="position:absolute;left:0;right:0;top:1170px;height:900px;background:${DARK};clip-path:${torn(W, 900, 't', 26, 24)};"></div>
  <div class="serif" id="n4" style="position:absolute;left:50px;top:215px;font-size:420px;line-height:1;color:${RED};opacity:0;">4</div>${tagAt('t3a', 'قتلى', 90, 640, '', 70)}
  ${title('ti3', 'أبو صالح الحلفي', 1080, 138)}${tagC('t3b', 'قيادي بارز بكتائب حزب الله', 1290, 'r', 54)}${tagC('t3c', '+ 3 إيرانيين', 1410, 'w', 62)}
  ${overlay(mk('r3m', 'M 210 1392 C 430 1380, 660 1388, 880 1376', 13))}${xs([[70, 880], [960, 300]])}`);
slam('n4', 11.6); pop('t3a', 11.95, 5);
T(`tl.fromTo("#r3w",{opacity:1,scale:.1},{opacity:1,scale:1,transformOrigin:"640px 760px",duration:.45,ease:sm("power3.out",.45),immediateRender:false},12.5);`);
enter('halfi', 12.6, {x: 1000, rotation: 8}, 0.5); slam('ti3', 13.4); pop('t3b', 13.95); draw('r3m', 14.3, 0.45); slam('t3c', 15.2, 2);

/* ===== S4 17.4-23.6: who said what ===== */
const claim = (id, y, who, what, r) => paper(id, 80, y, 920, 270, `<div class="tag" style="opacity:1;right:44px;top:34px;font-size:42px;">${who}</div><div class="serif" style="position:absolute;right:44px;left:30px;top:112px;text-align:right;font-size:80px;line-height:1.3;white-space:nowrap;">${what}</div>`) + `<i data-r="${r}"></i>`;
scene('s4', 17.4, 24, 'r', DARK, `
  ${rings('r4', 540, 860, 760, DARK)}${has('type.jpg') ? clip('typ', 'type.jpg', 6, 6, `left:0;top:0;width:${W}px;height:${H}px;opacity:.5;`) + tagC('t4x', 'لقطة أرشيفية', 1400, 'w', 30) : ''}
  ${claim('k1', 330, 'الحكومة العراقية', 'أدانت.. وفتحت تحقيق', -2)}${claim('k2', 680, 'كتائب حزب الله', 'اتهمت أمريكا وإسرائيل', 2)}${claim('k3', 1030, 'مسؤول أمريكي – أكسيوس', 'أمريكا نفّذت الضربة', -2)}
  ${overlay(mk('u4', 'M 330 1282 C 520 1270, 760 1276, 945 1264', 13))}`);
T(`tl.fromTo("#r4",{scale:.3,opacity:.5},{scale:1.25,opacity:.5,duration:6.2,ease:"none",immediateRender:false},17.4);`);
[['k1', 17.9, -1100, -2], ['k2', 19.3, 1100, 2], ['k3', 20.9, -1100, -2]].forEach(([id, t, x, r]) => enter(id, t, {x, rotation: r * 5, end: r}, 0.45));
draw('u4', 21.7, 0.45);
if (has('type.jpg')) { play('tl', 'typ', 17.4, 6.4, 0, 35, 6, 6, 2); T(`tl.set("#t4x",{opacity:1},17.4);`); [18.4, 18.6, 18.8, 19.0, 19.9, 20.1, 20.3, 21.5, 21.7].forEach((t) => sfx(t, 'tick', 0.5)); }

/* ===== S5 23.6-29.2: the hook, the eye and the rewind ===== */
const EX = 540, EY = 900, EW = 760, EH = 480, DIVE = 26.6;
scene('s5', 23.6, 29.0, 't', RED, `
  <div id="z5" style="position:absolute;inset:0;">
    <div id="eye" style="position:absolute;left:${EX - EW / 2}px;top:${EY - EH / 2}px;width:${EW}px;height:${EH}px;opacity:0;">
      <div style="position:absolute;inset:-26px;border-radius:50%;background:${INK};"></div><div style="position:absolute;inset:-16px;border-radius:50%;background:${CREAM};"></div>
      <div style="position:absolute;inset:0;border-radius:50%;overflow:hidden;background:#000;">${clip('eyec', 'eyeclip.jpg', 6, 6, 'left:-91px;top:-8px;width:960px;height:549px;')}</div>
    </div></div>
  ${title('ti5', has('../fonts/sa-ohoud.ttf') ? 'بس شنو<br/>السبب؟' : 'بس شنو السبب؟', has('../fonts/sa-ohoud.ttf') ? 185 : 330, has('../fonts/sa-ohoud.ttf') ? 205 : 165)}${tagC('t5', 'ليش بهذا التوقيت تحديداً؟', 1270, '', 66)}
  <div id="rw" style="position:absolute;inset:-80px;opacity:0;background:repeating-linear-gradient(0deg,rgba(0,0,0,.4) 0 4px,transparent 4px 11px);"></div>
  <svg id="clk" width="${W}" height="${H}" style="position:absolute;inset:0;overflow:visible;opacity:0;"><g transform="translate(540 850)"><circle r="452" fill="${RED}"/><circle r="436" fill="${CREAM}"/><circle r="404" fill="none" stroke="${INK}" stroke-width="6"/>${Array.from({length: 60}, (_, i) => `<path d="M0 -396 V${i % 5 ? -378 : -340}" stroke="${INK}" stroke-width="${i % 5 ? 5 : 15}" transform="rotate(${i * 6})"/>`).join('')}<g id="hh"><path d="M-15 40 L-10 -215 L0 -240 L10 -215 L15 40Z" fill="${INK}"/></g><g id="mh"><path d="M-11 60 L-6 -310 L0 -335 L6 -310 L11 60Z" fill="${INK}"/></g><g id="sh"><path d="M-4 90 L-3 -350 L3 -350 L4 90Z" fill="${RED}"/></g><circle r="24" fill="${RED}"/></g></svg>
  <div class="serif" id="day" style="position:absolute;left:0;right:0;top:570px;text-align:center;font-size:560px;line-height:1;color:${RED};opacity:0;-webkit-text-stroke:30px ${CREAM};paint-order:stroke fill;filter:drop-shadow(0 10px 8px rgba(0,0,0,.45));">21</div>
  <div id="dayT" style="position:absolute;left:0;right:0;top:0;opacity:0;">${row(1335, `<div class="tag r" style="position:relative;opacity:1;font-size:80px;">ديسمبر</div>`)}<svg width="240" height="110" style="position:absolute;left:420px;top:270px;"><path d="M112 5 L10 55 L112 105Z M228 5 L126 55 L228 105Z" fill="${CREAM}"/></svg></div>`);
slam('ti5', 23.95); T(`tl.fromTo("#eye",{opacity:1,scale:0,rotation:-20},{opacity:1,scale:1,rotation:-3,duration:.35,ease:sm("back.out(1.8)",.35),immediateRender:false},24.6);`); sfx(24.6, 'paper-tap', 1);
play('tl', 'eyec', 24.8, 1.6, 0, 14, 6, 6); play('tl', 'eyec', 26.4, 0.9, 24, 35, 6, 6);
pop('t5', 25.3); [25.3, 25.7, 26.1, 26.5].forEach((t) => sfx(t, 'tick', 0.9));
T(`tl.to(["#ti5","#t5"],{opacity:0,duration:.15},${DIVE});tl.to("#eye",{rotation:0,duration:.6},${DIVE});dive("#z5",${DIVE},1.0,[${EX},${EY}],22,[${W},${H + (EY * 2 - H)}]);`);
T(`[["#hh",-120],["#mh",-1440],["#sh",-2700]].forEach(([q,a])=>tl.fromTo(q,{rotation:-a%360*.1,svgOrigin:"0 0"},{rotation:a,svgOrigin:"0 0",duration:1.75,ease:"power2.out",immediateRender:false},${DIVE + 0.35}));`);
T(`tl.set(["#clk","#rw","#day","#dayT"],{opacity:1},${DIVE + 0.35});`);
[20, 19, 18].forEach((n, i) => { T(`tl.set("#day",{textContent:"${n}"},${(DIVE + 0.85 + i * 0.42).toFixed(2)});`); });
T(`tl.fromTo("#day",{scale:1.35},{scale:1,duration:.22,ease:"back.out(2)",immediateRender:false},${DIVE + 1.69});`);
sfx(DIVE, 'rewind', 2); sfx(DIVE + 1.69, 'hit', 1.4);

/* ===== S6 28.6-34: Jurf al-Sakhar ===== */
const m6 = map('m6', [44.35, 32.95], 21000, 560, 800);
const [jx, jy] = m6.at('jurf'), [bx, by] = m6.at('baghdad');
scene('s6', 28.6, 34.4, 'l', PAPER, `
  ${m6.svg}${grid(640, 1060, 480, 300, 4)}
  <div id="sun6" style="position:absolute;left:${jx - 170}px;top:${jy - 170}px;width:340px;height:340px;border-radius:50%;background:${RED};opacity:0;"></div>
  ${overlay(`<path id="rt6" d="M ${bx} ${by} Q ${bx + 90} ${(by + jy) / 2 + 40} ${jx} ${jy}" fill="none" stroke="${INK}" stroke-width="10" opacity="0"/>${ring('r6', jx, jy, 215, 200)}`)}
  ${dot('p6a', [bx, by], INK)}${dot('p6b', [jx, jy], CREAM)}${tagAt('t6a', 'بغداد', bx + 34, by - 40, '', 50)}
  ${title('ti6', 'جرف الصخر', 262, 170)}${paper('c6', 90, 1130, 900, 330, `<div class="tag r" style="opacity:1;right:50px;top:36px;font-size:58px;">18 ديسمبر</div><div class="serif" style="position:absolute;right:50px;left:30px;top:140px;text-align:right;font-size:92px;line-height:1.3;white-space:nowrap;">انتهت مهلة الانسحاب</div>`)}
  ${overlay(mk('u6', 'M 250 1432 C 450 1418, 700 1426, 930 1412', 13))}`);
T(`tl.fromTo("#m6",{opacity:1,scale:.45},{opacity:1,scale:1,transformOrigin:"${jx}px ${jy}px",duration:.8,ease:"power3.out",immediateRender:false},28.6);`);
pop('p6a', 29.3); pop('t6a', 29.4); draw('rt6', 29.5, 0.45);
T(`tl.fromTo("#sun6",{opacity:1,scale:0},{opacity:1,scale:1,duration:.35,ease:sm("back.out(1.8)",.35),immediateRender:false},29.9);`); sfx(29.9, 'paper-tap', 1);
pop('p6b', 30.0); slam('ti6', 30.15); draw('r6', 30.5, 0.45); enter('c6', 31.3, {y: 700, rotation: 7, end: -2}, 0.45); draw('u6', 32.2, 0.4);

/* ===== S7 34-40.2: the decisions ===== */
const brig = (n, i) => paper(`b${n}`, 60 + i * 325, 560 + (i % 2) * 60, 310, 420, `<div class="serif" style="position:absolute;left:0;right:0;top:50px;text-align:center;font-size:190px;line-height:1;">${n}</div><div class="tag" style="opacity:1;left:88px;top:288px;font-size:46px;">لواء</div>`);
scene('s7', 34, 40.6, 'b', DARK, `
  ${rings('r7', 540, 800, 620, DARK)}${title('ti7', 'حل الألوية', 285, 180)}
  ${['45', '46', '47'].map(brig).join('')}
  ${overlay(['45', '46', '47'].map((n, i) => mk(`x${n}`, `M ${95 + i * 325} ${900 + (i % 2) * 60} L ${345 + i * 325} ${610 + (i % 2) * 60}`, 24)).join(''))}
  ${tagC('t7a', 'ودمج عناصرها بالحشد', 1080, 'w', 62)}${tagC('t7b', 'ضبط مسيّرات وصواريخ', 1240, 'r', 74)}${tagC('t7c', 'تعود للكتائب – سكاي نيوز عربية', 1375, 'w', 38)}`);
T(`tl.fromTo("#r7",{scale:.3,opacity:.45},{scale:1.2,opacity:.45,duration:6.2,ease:"none",immediateRender:false},34);`);
slam('ti7', 34.4); ['45', '46', '47'].forEach((n, i) => { enter(`b${n}`, 34.9 + i * 0.22, {y: 900, rotation: 14, end: [-5, 3, 6][i]}, 0.4); draw(`x${n}`, 36.0 + i * 0.4, 0.28); });
pop('t7a', 37.3); slam('t7b', 38.1, 2); pop('t7c', 38.7);

/* ===== S8 40.2-44.6: the army goes in ===== */
const VISIT = has('visit.jpg');
scene('s8', 40.2, 45, 'l', PAPER, `
  <img id="bg8" src="assets/img/tank2.jpg" style="position:absolute;left:-520px;top:0;height:${H}px;max-width:none;opacity:.42;mix-blend-mode:multiply;" alt=""/>
  ${item('tank', 60, 520, 960, photo('tank1', 960, 'tank1.jpg'))}${VISIT ? item('visit', 45, 565, 990, photo('visit', 990, 'visit.jpg')) + tagAt('t8v', 'زيارة الزيدي – 18 ديسمبر', 75, 590, 'w', 34) : ''}${title('ti8', 'الجيش دخل', 285, 190)}${tagC('t8a', 'جرف الصخر', 1130, 'r', 84)}${tagC('t8b', 'والزيدي زارها بنفسه', 1295, '', 66)}${tagC('t8c', VISIT ? 'صور الدبابات: أرشيف الجيش العراقي – 2011' : 'صور أرشيف للجيش العراقي – 2011', 1420, 'w', 30)}`);
T(`tl.fromTo("#bg8",{x:0},{x:140,duration:4.8,ease:"none",immediateRender:false},40.2);`);
enter('tank', 40.6, {x: 1200, rotation: 9, end: -2}, 0.5); sfx(40.5, 'rumble', 1.4); slam('ti8', 41.0); slam('t8a', VISIT ? 41.5 : 41.7, -3); pop('t8b', VISIT ? 42.4 : 42.6); T(`tl.set("#t8c",{opacity:1},40.2);`);
T(`tl.to("#tank",{scale:1.05,duration:3.2,ease:"none"},41.4);`);
if (VISIT) { enter('visit', 42.0, {x: -1200, rotation: -9, end: 1.5}, 0.45); pop('t8v', 42.55, 1.5); T(`tl.to("#visit",{scale:1.03,duration:2.4,ease:"none"},42.5);`); }

/* ===== S9 44.6-52.4: the statement (both pages exactly as supplied) ===== */
scene('s9', 44.6, 52.8, 't', DARK, `
  ${title('ti9', 'بيان الكتائب', 255, 165)}
  ${item('st1', 60, 500, 560, photo('st1', 560, 'st1.jpg'))}
  <div class="it" id="st2" style="left:330px;top:500px;width:680px;">${photo('st2', 680, 'st2.jpg')}<svg viewBox="0 0 1004 1280" style="position:absolute;inset:0;width:100%;overflow:visible;"><path class="mk" id="q1" d="M 940 204 C 700 196, 330 208, 98 200" style="stroke-width:12;"/><path class="mk" id="q2" d="M 940 254 C 850 248, 690 258, 640 252" style="stroke-width:12;"/>${ring('q3', 818, 1226, 118, 34, 9)}</svg></div>
  ${paper('c9', 50, 1090, 980, 370, `<div class="tag r" style="opacity:1;right:48px;top:34px;font-size:40px;">المسؤول الأمني أبو مجاهد العساف</div><div class="serif" style="position:absolute;right:44px;left:44px;top:122px;text-align:center;font-size:84px;line-height:1.28;">«لم يعد هناك ما<br/>يستدعي الوساطة»</div>`)}
  ${tagC('t9', 'مع علي الزيدي – 21 ديسمبر', 1465, 'w', 44)}`);
slam('ti9', 45.0); enter('st1', 45.4, {x: -900, rotation: -16, end: -7}, 0.45); enter('st2', 45.8, {x: 900, rotation: 14, end: 4}, 0.45);
draw('q3', 46.6, 0.4); draw('q1', 47.2, 0.5); draw('q2', 47.75, 0.25);
enter('c9', 48.5, {y: 900, rotation: 6, end: -1.5}, 0.45); pop('t9', 49.4, 2);
T(`tl.to(["#st1","#st2"],{y:-26,duration:3.6,ease:sm("none",3.6)},48.6);`);

/* ===== S10 52.4-57: the older files ===== */
const file = (id, y, a, b) => paper(id, 70, y, 940, 400, `<div style="position:absolute;right:60px;top:-46px;width:330px;height:70px;background:#CFC5B0;clip-path:polygon(8% 0,92% 0,100% 100%,0 100%);"></div><div class="serif" style="position:absolute;right:50px;left:30px;top:60px;text-align:right;font-size:112px;line-height:1.25;">${a}</div><div class="tag" style="opacity:1;right:50px;top:250px;font-size:50px;">${b}</div>`, '#E6DCC6');
scene('s10', 52.4, 57.4, 'r', PAPER, `
  <div style="position:absolute;left:0;top:240px;width:${W}px;height:1300px;background:${RED};clip-path:${torn(W, 1300, 'tb', 26, 24)};overflow:hidden;"><img id="bg10" src="assets/img/boxes.jpg" style="position:absolute;left:-420px;top:-20px;height:1340px;max-width:none;mix-blend-mode:multiply;opacity:.75;" alt=""/></div>
  ${item('camp', 60, 480, 640, photo('camp', 640, 'camp.jpg'))}${tagAt('t10x', 'أرشيف 2014 – مخيم شمال العراق', 90, 505, 'w', 28)}
  ${title('ti10', 'ملفات انفتحت', 265, 150)}${file('f1', 740, 'نازحو جرف الصخر', 'أول وجبة رجعت بنفس يوم الضربة')}${file('f2', 1170, 'مغيبو الصقلاوية', 'نواب يطالبون بكشف مصيرهم')}`);
slam('ti10', 52.8); enter('camp', 53.1, {x: -900, rotation: -14, end: -4}, 0.45); pop('t10x', 53.5); T(`tl.to("#camp",{scale:1.04,duration:3.6,ease:"none"},53.7);tl.fromTo("#bg10",{x:0},{x:120,duration:5,ease:"none",immediateRender:false},52.4);`);
enter('f1', 53.7, {x: 1100, rotation: 8, end: -2}, 0.45); enter('f2', 55.0, {x: -1100, rotation: -8, end: 2}, 0.45);

/* ===== S11 57-62: the question ===== */
const m11 = map('m11', [44.6, 32.4], 5000, 540, 740);
const [ax, ay] = m11.at('batha'), [cx, cy] = m11.at('jurf');
scene('s11', 57, DUR, 't', DARK, `
  ${m11.svg}${overlay(`<path id="l11" d="M ${ax} ${ay} Q ${ax + 60} ${cy + 20} ${cx} ${cy}" fill="none" stroke="${RED}" stroke-width="14" stroke-linecap="round" opacity="0"/>`)}
  ${dot('p11a', [ax, ay])}${dot('p11b', [cx, cy])}${tagAt('t11a', 'البطحاء', ax + 40, ay - 20, '', 44)}${tagAt('t11b', 'جرف الصخر', cx + 44, cy - 60, '', 44)}
  ${title('ti11', 'خلط أوراق؟', 1010, 170)}${tagC('t11c', 'لو مرحلة جديدة؟', 1215, 'r', 84)}${tagC('t11d', 'اكتبولي رأيكم بالتعليقات', 1355, 'w', 50)}${tagC('t11e', '<bdi dir="ltr" style="text-transform:none;">@xtqreports</bdi>', 1470, '', 50)}`);
enter('m11', 57.25, {y: -900, rotation: 6}, 0.45); pop('p11a', 57.8); pop('t11a', 57.85); draw('l11', 58.0, 0.45); pop('p11b', 58.4); pop('t11b', 58.45); slam('ti11', 58.8); slam('t11c', 59.6, 2); pop('t11d', 60.3); pop('t11e', 60.6, 3);

await bake(BAKE, process.argv.includes('--bake'));
const face = (fam, file, range) => `@font-face{font-family:"${fam}";src:url(assets/fonts/${file}) format("woff2");font-weight:100 900;${range ? `unicode-range:${range};` : ''}}`;
const html = `<!doctype html><html lang="ar" data-resolution="portrait"><head><meta charset="UTF-8"/><meta name="viewport" content="width=${W}, height=${H}"/>
<script src="assets/gsap.min.js"></script><style>
${face('Num', 'playfair-display-latin-900-normal.woff2', 'U+0030-0039,U+002B')}${face('Rk', 'lalezar-arabic-400-normal.woff2')}${existsSync(new URL('./assets/fonts/sa-ohoud.ttf', import.meta.url)) ? '@font-face{font-family:"Oh";src:url(assets/fonts/sa-ohoud.ttf);}' : ''}${face('CairoA', 'cairo-arabic-900-normal.woff2')}${face('CairoL', 'cairo-latin-900-normal.woff2', 'U+0000-00FF,U+2013')}
${CSS.replace(/"(Archivo Narrow|Permanent Marker|Playfair Display)"/g, '"CairoA"')}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:${DARK};}
.serif,.t3d{font-family:"Num","Rk";font-weight:400;letter-spacing:0;direction:rtl;} .serif#n4,.serif#day{font-weight:900;}
#ti3,#ti5,#ti11{font-family:"Oh","Rk";word-spacing:.16em;white-space:nowrap;text-align:center;} #ti5{line-height:1.08;}
.tag{font-family:"CairoL","CairoA";font-weight:900;direction:rtl;line-height:1.5;padding:4px 24px;}
img{image-rendering:auto;} .it .bk,.bk{display:flow-root;filter:none!important;} .it .bk img,.bk img{display:block;filter:none!important;}
.news{font-family:"Rk";font-weight:400;font-size:27px;direction:rtl;line-height:1.5;}
</style></head><body>${DEFS}
<div id="root" data-composition-id="main" data-start="0" data-duration="${DUR + INTRO}" data-width="${W}" data-height="${H}"><div id="stage" class="clip" data-start="0" data-duration="${DUR + INTRO}" data-track-index="0" data-layout-allow-overflow data-layout-allow-overlap data-layout-allow-occlusion><div id="cam" style="position:absolute;inset:0;">${scenes.join('\n')}${cold}</div><div id="grain"></div><div id="vig"></div></div></div>
<script>window.__timelines=window.__timelines||{};const main=gsap.timeline({paused:true}),tl=gsap.timeline();${HELPERS}
const play=(tl,sel,at,d,from,to,cols,rows,loops)=>{const el=document.querySelector(sel),o={p:0},n=to-from+1;tl.fromTo(o,{p:0},{p:1,duration:d,ease:"none",immediateRender:false,onUpdate:()=>{const k=from+Math.min(n*loops-1,Math.floor(o.p*n*loops))%n;el.style.backgroundPosition=(k%cols)*100/(cols-1)+"% "+Math.floor(k/cols)*100/(rows-1)+"%";}},at);};
boil(${DUR});
${js.join('\n')}
main.add(tl,${INTRO});
${INTRO ? `play(main,"#mq9",0,2.7,0,35,6,6,1);main.set("#t0x",{opacity:1},0);main.fromTo("#ti0",{opacity:1,scale:1.5,rotation:3},{opacity:1,scale:1,rotation:-2,duration:.22,ease:"power4.in"},0);main.fromTo("#t0a",{opacity:0,scale:2,rotation:9},{opacity:1,scale:1,rotation:2,duration:.2,ease:"power4.in",immediateRender:false},.75);main.fromTo("#s0",{y:0},{y:${-H - 200},duration:.42,ease:"power3.inOut",immediateRender:false},${INTRO - 0.2});main.set("#s0",{visibility:"hidden"},${INTRO + 0.25});` : ''}
window.__timelines["main"]=main;</script></body></html>`;
writeFileSync(new URL('./index.html', import.meta.url), html);
if (INTRO) { SFX.forEach((c) => { c[0] = +(c[0] + INTRO).toFixed(3); }); SFX.push([0, 'drone', 1.8], [0.2, 'hit', 1], [0.92, 'hit', 0.9], [INTRO - 0.2, 'paper-slide', 1]); }
writeFileSync(new URL('./duration', import.meta.url), String(DUR + INTRO));
writeFileSync(new URL('./sfx.json', import.meta.url), JSON.stringify(SFX.sort((a, b) => a[0] - b[0])));
console.log('ok', SFX.length, 'cues');
