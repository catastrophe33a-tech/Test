#!/usr/bin/env node
// Picture layer of the Canva reel "One day, three events": flat shapes in the ten shades and two-colour photos, 1080x1920, no words
// (only the calendar's digits). Canva lays the words of pages.mjs over it.   node build.mjs   writes index.html, sfx.json and duration
import {readFileSync, writeFileSync} from 'node:fs';
import {DUR, PAGES} from './pages.mjs';
import {PAL, FACES, chromium, layout} from './type.mjs';

const W = 1080, H = 1920, here = (f) => new URL(f, import.meta.url);
const {night, burgundy, blushed, rose, nude, feathers, ivory, honey, sage, olive} = PAL, MAP = JSON.parse(readFileSync(here('./shapes.json')));
const TEXT = Object.fromEntries((await layout()).map((p) => [p.id, p.text]));

/* ---------- building blocks ---------- */
const css = (o) => Object.entries(o).map(([k, v]) => `${k}:${typeof v === 'number' && !/opacity|z-index/.test(k) ? +v.toFixed(2) + 'px' : v};`).join('');
const div = (id, o, inner = '') => `<div class="ab" id="${id}" style="${css(o)}">${inner}</div>`;
const rect = (id, x, y, w, h, c, o = {}) => div(id, {left: x, top: y, width: w, height: h, background: c, ...o});
const disc = (id, x, y, r, c, inner = '', o = {}) => div(id, {left: x - r, top: y - r, width: 2 * r, height: 2 * r, 'border-radius': '50%', overflow: 'hidden', background: c, ...o}, inner);
const img = (id, file, o) => `<img class="ab" id="${id}" src="assets/img/${file}" alt="" style="max-width:none;${css(o)}"/>`;
const film = (id, file, cols, rows, o) => div(id, {'background-image': `url(assets/img/${file})`, 'background-size': `${cols * 100}% ${rows * 100}%`, 'background-repeat': 'no-repeat', ...o});
const svg = (inner, id = '') => `<svg class="ab"${id && ` id="${id}"`} width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="left:0;top:0;overflow:visible;">${inner}</svg>`;
// a flat strip behind word n of a page
const strip = (id, page, n, c, px = 44, py = 30, o = {}) => { const [x, y, w, h] = TEXT[page][n].ink; return rect(id, x - px, y - py, w + 2 * px, h + 2 * py, c, o); };
// square for the number of the event (or the day) and the line under it, which fills while the event is told
const tab = (id, c, line = c) => rect(id, 890, 215, 130, 130, c, {'transform-origin': '100% 50%'}) + rect(id + 'l', 60, 358, 960, 7, line, {'transform-origin': '100% 50%'});
// a scene: pictures, which the camera pushes, and strips and squares, which stay put under the words
const scenes = [], scene = (id, bg, inner, still = '') => scenes.push(`<div class="sc" id="${id}" style="background:${bg};"><div class="mv">${inner}</div>${still}</div>`);

/* ---------- the day, then three bands ---------- */
const FA = {left: -130, top: 640, width: 1340, height: 1279}, fade = {'-webkit-mask-image': 'linear-gradient(180deg,transparent 0,#000 24%)', 'transform-origin': '50% 70%'};
const slice = (i, y, h, name) => div('sl' + i, {left: 0, top: y, width: W, height: h, overflow: 'hidden'}, film('sf' + i, `fire-${name}.jpg`, 6, 3, {...FA, top: FA.top - y}));
scene('sA', night, film('fa', 'fire.jpg', 8, 9, {...FA, ...fade}) + slice(1, 830, 330, 'red') + slice(2, 1176, 330, 'gold') + slice(3, 1522, 398, 'green'), strip('ap', 'A1', 0, blushed, 40, 22));
const band = (id, y, h, c, cy, inner, ring) => div(id, {left: 0, top: y, width: W, height: h, background: c, overflow: 'hidden'}, disc(id + 'r', 255, cy - y, 212, ring) + disc(id + 'd', 255, cy - y, 188, c, inner));
const wait = (y) => disc('w' + y, 255, y, 212, 'transparent', '', {border: `5px solid ${burgundy}`});
scene('sB', night, wait(920) + wait(1390) + band('b1', 0, 690, blushed, 450, film('b1f', 'fire.jpg', 8, 9, {left: -40, top: -36, width: 520, height: 497}), burgundy)
  + band('b2', 690, 460, honey, 920, img('b2f', 'page-gold.jpg', {left: -40, top: -60, width: 460}), olive)
  + band('b3', 1150, 770, sage, 1390, img('b3f', 'camp.jpg', {left: -90, top: -10, height: 420}), olive));

/* ---------- 1: the strike ---------- */
scene('sC1', blushed, svg([5, 4, 3, 2, 1, 0].map((i) => `<circle class="ring" cx="540" cy="2010" r="10" fill="${i % 2 ? blushed : burgundy}"/>`).join('')));
const mark = ([x, y]) => `<circle class="dot" cx="${x}" cy="${y}" r="17" fill="${night}" stroke="${ivory}" stroke-width="7" style="transform-origin:${x}px ${y}px;"/>`;
scene('sC2', ivory, svg(`<g id="map"><path d="${MAP.iraq.d}" fill="${nude}"/><path id="dq" d="${MAP.dhiqar}" fill="${blushed}" opacity="0"/>
  <path id="road" d="${MAP.road}" fill="none" stroke="${burgundy}" stroke-width="15" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/>${mark(MAP.iraq.pts.baghdad)}${mark(MAP.iraq.pts.basra)}</g>`)
  + svg(`<g id="rip" fill="none" stroke="${night}" stroke-width="10"><circle class="rp" cx="540" cy="1150" r="1" opacity="0"/><circle class="rp" cx="540" cy="1150" r="1" opacity="0"/></g><g id="pin"><path d="M540 1150C500 1070 440 1010 440 930A100 100 0 1 1 640 930C640 1010 580 1070 540 1150Z" fill="${night}"/><circle cx="540" cy="930" r="42" fill="${ivory}"/></g>`), rect('ctop', 0, 0, W, 800, ivory, {opacity: 0}) + strip('cs', 'C3', 3, night, 44, 24, {opacity: 0}) + tab('t1', blushed));
scene('sC4', night, div('fcb', {left: 0, top: 650, width: W, height: 1031, overflow: 'hidden'}, film('fc', 'fire.jpg', 8, 9, {left: 0, top: 0, width: W, height: 1031}) + rect('fct', 0, 0, W, 1031, burgundy, {opacity: 0})) + rect('fcl', 0, 636, W, 14, blushed), strip('cr1', 'C4', 3, night, 26, 14) + tab('t2', blushed));

/* ---------- who was in the car: a car from above with four seats ---------- */
const SEAT = [[652, 1070], [428, 1070], [428, 1310], [652, 1310]];
scene('sD', burgundy, svg(`<g id="car">${[[272, 830], [770, 830], [272, 1340], [770, 1340]].map(([x, y]) => `<rect x="${x}" y="${y}" width="38" height="140" rx="16" fill="${ivory}"/>`).join('')}
  <rect x="290" y="720" width="500" height="860" rx="150" fill="${night}"/><path d="M352 930Q540 850 728 930L700 1000Q540 950 380 1000Z" fill="${feathers}"/><path d="M380 1440Q540 1470 700 1440L716 1500Q540 1540 364 1500Z" fill="${feathers}"/>
  ${SEAT.map(([x, y], i) => `<circle class="seat" cx="${x}" cy="${y + 40}" r="88" fill="none" stroke="${ivory}" stroke-width="9" style="transform-origin:${x}px ${y + 40}px;"/><circle class="full" cx="${x}" cy="${y + 40}" r="92" fill="${i ? rose : honey}" style="transform-origin:${x}px ${y + 40}px;"/>`).join('')}</g>`),
  strip('d2', 'D2', 3, honey, 40, 20) + strip('d3', 'D3', 4, rose, 40, 24) + strip('d4', 'D4', 5, nude, 50, 28) + tab('t3', blushed));

/* ---------- who did it ---------- */
scene('sE', night, `<div class="ab" id="q" style="left:0;top:180px;width:${W}px;text-align:center;font:900 1500px/1 Cairo;color:${burgundy};">؟</div>`
  + svg(`<g id="usa"><path d="${MAP.usa.d}" fill="${feathers}"/>${mark(MAP.usa.pts.washington)}</g>`, 'usab'), strip('e3', 'E3', 4, blushed, 200, 44) + tab('t4', blushed));

/* ---------- 2: the statement ---------- */
scene('sF1', honey, [700, 520, 780, 610, 860, 450, 720].map((w, i) => rect('ln' + i, W - 60 - w, 1270 + i * 94, w, 50, olive, {'transform-origin': '100% 50%'})).join(''));
scene('sF2', honey, div('pg', {left: -60, top: 770, width: 1200, height: 1530, 'box-shadow': '0 0 70px rgba(14,14,14,.45)'}, img('pgi', 'page.jpg', {left: 0, top: 0, width: 1200}) + rect('hl', 60, 186, 1072, 66, honey, {'mix-blend-mode': 'multiply', 'transform-origin': '100% 50%'})), strip('f2', 'F2', 3, night, 40, 22) + tab('t5', olive));
const TEAR = '602px 0,560px 34px,618px 74px,552px 118px,600px 150px', half = (id, edge, o) => rect(id, -40, 1300, 1160, 150, honey, {'clip-path': `polygon(${edge} 0,${TEAR},${edge} 100%)`, 'transform-origin': o});   // the link between two sides, in one piece until it tears
scene('sF3', ivory, half('ha', '0', '0 50%') + half('hb', '100%', '100% 50%') + [0, 1, 2, 3, 4, 5, 6].map((i) => rect('bit' + i, 520 + i * 6, 1340 + (i * 37) % 70, 20 + (i * 13) % 18, 20 + (i * 7) % 16, i % 3 ? honey : olive, {opacity: 0})).join(''), strip('f4', 'F4', 5, night, 60, 34) + tab('t6', honey));

/* ---------- 3: the return ---------- */
scene('sG1', sage, svg(`<path d="M455 1250H625L1240 1920H-160Z" fill="${olive}"/><path id="dash" fill="${ivory}"/>`));
scene('sG2', sage, div('cp', {left: 0, top: 690, width: W, height: 1230, overflow: 'hidden'}, img('cpi', 'camp.jpg', {left: -330, top: 0, height: 1240})), strip('g2', 'G2', 3, ivory, 50, 36) + strip('cr2', 'G2', 4, night, 26, 14) + tab('t7', olive));
scene('sG3', olive, Array.from({length: 12}, (_, i) => rect('yr' + i, 60 + (5 - i % 6) * 163, 1110 + Math.floor(i / 6) * 163, 145, 145, sage) + rect('yf' + i, 60 + (5 - i % 6) * 163, 1110 + Math.floor(i / 6) * 163, 145, 145, ivory)).join(''), tab('t8', sage));

/* ---------- why now, and the days before ---------- */
scene('sH', nude, svg(`<circle cx="540" cy="920" r="455" fill="none" stroke="${rose}" stroke-width="46"/>${Array.from({length: 12}, (_, i) => `<rect x="526" y="520" width="28" height="62" fill="${rose}" transform="rotate(${i * 30} 540 920)"/>`).join('')}<g id="hand"><rect x="522" y="590" width="36" height="370" fill="${rose}"/></g><circle cx="540" cy="920" r="36" fill="${rose}"/>`)
  + div('cal', {left: 220, top: 610, width: 640, height: 770, background: ivory, 'box-shadow': '0 22px 50px rgba(69,28,26,.35)'}, `<div style="height:190px;background:${burgundy};color:${ivory};font:900 130px/170px Cairo;text-align:center;direction:rtl;">ديسمبر</div><div id="dig" style="font:900 440px/560px Cairo;text-align:center;color:${blushed};">21</div>`));
scene('sI', burgundy, [865, 540, 215].map((x, i) => div('fw' + i, {left: x - 145, top: 806, width: 290, height: 640, overflow: 'hidden'}, rect('fl' + i, 0, 0, 290, 640, feathers, {'clip-path': 'polygon(0 0,100% 0,100% 100%,50% 86%,0 100%)'}))).join('') + rect('rod', 40, 784, 1000, 24, ivory, {'transform-origin': '50% 50%'}), tab('t9', blushed));
scene('sJ', feathers, disc('sun', 540, 1330, 520, sage) + img('tk', 'tank.png', {left: -70, top: 760, width: 1230}) + rect('gr', 0, 1500, W, 420, olive), strip('j2', 'J2', 3, olive, 60, 34) + strip('cr3', 'J2', 4, night, 26, 14) + tab('ta', olive));
scene('sK', sage, disc('sk', 540, 1230, 470, ivory) + img('vs', 'visit.png', {left: -190, top: 818, width: 1460}) + rect('vb', 0, 1430, W, 490, night), strip('k2', 'K2', 3, ivory, 60, 34) + tab('tb', olive));

/* ---------- the answers ---------- */
const land = (d, c, pt, id) => svg(`<g id="${id}"><path d="${d}" fill="${c}"/><g fill="none" stroke="${ivory}" stroke-width="8"><circle class="rq" cx="${pt[0]}" cy="${pt[1]}" r="1" opacity="0"/><circle class="rq" cx="${pt[0]}" cy="${pt[1]}" r="1" opacity="0"/></g><circle cx="${pt[0]}" cy="${pt[1]}" r="24" fill="${ivory}"/></g>`, id + 'b');
scene('sL', night, land(MAP.iran.d, burgundy, MAP.iran.pts.tehran, 'irn'), strip('l2', 'L2', 3, nude, 40, 26) + tab('tc', blushed));
scene('sM', olive, land(MAP.iraq.d, sage, MAP.iraq.pts.baghdad, 'irq'), strip('m2', 'M2', 4, night, 40, 24) + tab('td', honey));

/* ---------- the question ---------- */
scene('sN', night, div('tri', {left: 0, top: 0, width: W, height: H, isolation: 'isolate'}, [['v1', blushed], ['v2', honey], ['v3', sage]].map(([id, c]) => disc(id, 540, 1100, 250, c, '', {'mix-blend-mode': 'screen'})).join('')), strip('n2', 'N2', 4, ivory, 30, 20));
scene('sO', blushed, `<svg class="ab" id="arr" width="200" height="230" viewBox="0 0 200 230" style="left:440px;top:930px;overflow:visible;"><path d="M72 0H128V120H196L100 226L4 120H72Z" fill="${ivory}"/></svg>`, strip('o2', 'N3', 1, ivory, 60, 40) + strip('o3', 'N3', 2, night, 46, 34));

/* ---------- page ---------- */
const html = `<!doctype html><html lang="ar" data-resolution="portrait"><head><meta charset="UTF-8"/><meta name="viewport" content="width=${W}, height=${H}"/>
<script>${readFileSync(here('./node_modules/gsap/dist/gsap.min.js'), 'utf8')}</script><style>${FACES}
*{margin:0;padding:0;box-sizing:border-box;}html,body{width:${W}px;height:${H}px;overflow:hidden;background:${night};}
.ab,.mv{position:absolute;}.mv{inset:0;}.sc{position:absolute;inset:0;overflow:hidden;visibility:hidden;}#sA{visibility:visible;}</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${DUR}" data-width="${W}" data-height="${H}"><div id="stage" class="clip" data-start="0" data-duration="${DUR}" data-track-index="0" data-layout-allow-overflow data-layout-allow-overlap data-layout-allow-occlusion>
${scenes.join('\n')}<img class="ab" src="assets/img/grain.png" alt="" style="left:0;top:0;width:${W}px;height:${H}px;"/></div></div>
<script>${readFileSync(here('./motion.js'), 'utf8').replace(/__DUR__/g, DUR).replace('__AT__', JSON.stringify(Object.fromEntries(PAGES.map((p) => [p.id, p.t])))).replace('__PAL__', JSON.stringify(PAL))}</script></body></html>`;
writeFileSync(here('./index.html'), html); writeFileSync(here('./duration'), String(DUR));
const b = await chromium.launch(), p = await b.newPage({viewport: {width: W, height: H}});
p.on('pageerror', (e) => console.log('page error:', e.message)); p.on('requestfailed', (r) => console.log('missing:', r.url()));
await p.goto(here('./index.html').href, {waitUntil: 'load'});
const sfx = await p.evaluate(() => window.__sfx); await b.close();
writeFileSync(here('./sfx.json'), JSON.stringify(sfx.sort((x, y) => x[0] - y[0]))); console.log('ok', PAGES.length, 'pages', sfx.length, 'sounds');
