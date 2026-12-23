/* Motion of the picture layer. One paused GSAP timeline plus painters that draw from the time alone, so any frame can be rendered
   on its own. 100 beats a minute: one beat 0.6 s. The words change on the cuts between Canva pages (AT), so shapes land on them. */
window.__timelines = window.__timelines || {};
const DUR = __DUR__, AT = __AT__, {night, burgundy, blushed, rose, nude, feathers, ivory, honey, sage, olive} = __PAL__;
const tl = gsap.timeline({paused: true, defaults: {immediateRender: false}}), P = [], SFX = window.__sfx = [];
const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
const s = (t, name, g = 1) => SFX.push([+t.toFixed(3), name, g]);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), out = (q, k = 3) => 1 - (1 - clamp(q)) ** k;
const from = (q, t, d, a, b, ease = 'expo.out') => tl.fromTo(q, a, {...b, duration: d, ease, immediateRender: true}, t);
const to = (q, t, d, b, ease = 'expo.out') => tl.to(q, {...b, duration: d, ease}, t), set = (q, t, b) => tl.set(q, b, t);
const grow = (q, t, d = 0.34) => from(q, t, d, {scaleX: 0}, {scaleX: 1});
const slide = (q, t) => from(q, t - 0.23, 0.23, {x: 1400}, {x: 0}, 'power2.in');   // a strip that lands as its words appear
const pop = (q, t, d = 0.34) => from(q, t, d, {scale: 0, transformOrigin: '50% 50%'}, {scale: 1}, 'back.out(1.9)');
const ripple = (c, t, d, a, b) => tl.fromTo(c, {attr: {r: a, opacity: 1}}, {attr: {r: b, opacity: 0}, duration: d, ease: 'power2.out'}, t);
const drift = (q, t, d, a, b, o = {}) => from(q, t, d, {scale: a, ...o}, {scale: b}, 'none');
// film strip: frames a to b, then back and forth
const play = (q, t0, t1, cols, rows, a, b, fps = 15) => { const el = $(q), n = b - a; P.push((t) => { if (t < t0 - 0.05 || t >= t1 + 0.05) return; let k = Math.max(0, Math.floor((t - t0) * fps + 1e-3)) % (2 * n); if (k > n) k = 2 * n - k; k += a; el.style.backgroundPosition = `${(k % cols) * 100 / (cols - 1)}% ${Math.floor(k / cols) * 100 / (rows - 1)}%`; }); };

/* which scene is on screen, and a short push of the camera on every page */
const CUT = {sA: AT.A1, sB: AT.B1, sC1: AT.C1, sC2: AT.C2, sC4: AT.C4, sD: AT.D1, sE: AT.E1, sF1: AT.F1, sF2: AT.F2, sF3: AT.F3, sG1: AT.G1, sG2: AT.G2, sG3: AT.G3, sH: AT.H1, sI: AT.I1, sJ: AT.J1, sK: AT.K1, sL: AT.L1, sM: AT.M1, sN: AT.N1, sO: AT.N3};
const ids = Object.keys(CUT), els = ids.map((i) => $('#' + i)), pages = Object.values(AT), heads = Object.values(CUT), movers = $$('.mv');
P.push((t) => { let n = 0; ids.forEach((k, i) => { if (t >= CUT[k] - 1e-3) n = i; }); els.forEach((e, i) => { e.style.visibility = i === n ? 'visible' : 'hidden'; }); });
P.push((t) => { const a = Math.max(...pages.filter((v) => v <= t + 1e-3)), k = (heads.includes(a) ? 0.035 : 0.016) * Math.exp(-(t - a) / 0.075); movers.forEach((e) => { e.style.transform = `scale(${(1 + k).toFixed(4)})`; }); });
// the line under the number fills while its event is told
for (const [q, a, b, x, y] of [['#t1l', 6, 21.6, 6, 8.4], ['#t2l', 6, 21.6, 8.4, 12], ['#t3l', 6, 21.6, 12, 18], ['#t4l', 6, 21.6, 18, 21.6], ['#t5l', 22.8, 28.2, 22.8, 24.6], ['#t6l', 22.8, 28.2, 24.6, 28.2], ['#t7l', 29.4, 33, 29.4, 31.2], ['#t8l', 29.4, 33, 31.2, 33]]) from(q, x, y - x, {scaleX: (x - a) / (b - a)}, {scaleX: (y - a) / (b - a)}, 'none');
for (const [q, t] of [['#t9l', AT.I1], ['#tal', AT.J1], ['#tbl', AT.K1], ['#tcl', AT.L1], ['#tdl', AT.M1]]) grow(q, t, 0.6);

/* the day: the burning car, then cut in three */
play('#fa', 0, 1.2, 8, 9, 22, 40); from('#fa', 0, 1.2, {scale: 1.14}, {scale: 1.01}); s(0, 'boom', 0.8); s(0, 'hit', 0.8);
set('#fa', AT.A2, {autoAlpha: 0}); [1, 2, 3].forEach((i) => { tl.set('#sl' + i, {autoAlpha: 0, immediateRender: true}, 0); set('#sl' + i, AT.A2, {autoAlpha: 1}); play('#sf' + i, 1.2, 2.4, 6, 3, 0, 17); to('#sl' + i, AT.A2, 0.5, {x: [90, -90, 60][i - 1]}); to('#sl' + i, 1.75, 0.65, {x: [120, -120, 90][i - 1]}, 'none'); });
s(1.2, 'cut', 0.9); s(1.2, 'hit', 1); s(1.2, 'glitch', 0.6);

/* three bands */
play('#b1f', 2.4, 4.8, 8, 9, 24, 60); [['#b1r', '#b1d', 2.4], ['#b2r', '#b2d', 3], ['#b3r', '#b3d', 3.6]].forEach(([r, d, t]) => { pop(r, t, 0.36); pop(d, t + 0.05, 0.36); s(t, 'hit', 1); s(t + 0.06, 'pop', 0.7); });
from('#b2', 2.76, 0.24, {x: -1140}, {x: 0}, 'power3.in'); from('#b3', 3.36, 0.24, {x: 1140}, {x: 0}, 'power3.in'); s(2.74, 'whoosh', 0.8); s(3.34, 'whoosh', 0.8);
drift('#b2f', 3, 1.8, 1, 1.12); drift('#b3f', 3.6, 1.2, 1, 1.08); s(3.9, 'riser', 0.8);

/* 1 the strike: waves, map, footage */
const rings = $$('.ring'); P.push((t) => { if (t < 4.75 || t > 6.05) return; const q = t - 4.8; rings.forEach((c, k) => { const i = 5 - k; c.setAttribute('r', Math.max(0, (190 * (i + 1) + 40) * out((q - i * 0.03) / 0.5) + 70 * q).toFixed(1)); }); });
s(4.8, 'boom', 1); s(4.8, 'hit', 0.9); s(4.86, 'rumble', 0.7);
const K = 2.3; P.push((t) => { if (t < 5.95 || t > 8.45) return; const a = out((t - 6) / 0.45, 5), q = clamp((t - 7.2) / 0.46), z = q < 0.5 ? 8 * q ** 4 : 1 - (-2 * q + 2) ** 4 / 2, k = 0.98 * (K / 0.98) ** z, w = (k - 0.98) / (K - 0.98); $('#map').setAttribute('transform', `translate(${(50 + (490 - 733 * K) * w).toFixed(1)} ${(1250 - 610 * a + (510 - 774 * K) * w).toFixed(1)}) scale(${k.toFixed(4)})`); });
$$('.dot').forEach((c, i) => pop(c, 6.1 + i * 0.8)); from('#road', 6.3, 0.6, {attr: {'stroke-dashoffset': 1}}, {attr: {'stroke-dashoffset': 0}}, 'power2.inOut'); s(6, 'paper-slide', 1); s(6, 'hit', 0.7); s(6.15, 'pop', 1); s(6.3, 'marker', 1.2); s(6.9, 'pop', 1);
set(['#ctop', '#cs'], 7.2, {opacity: 1}); to('#dq', 7.3, 0.2, {attr: {opacity: 1}}, 'none'); s(7.2, 'whoosh', 1); s(7.2, 'hit', 0.7);
from('#pin', 7.42, 0.2, {y: -1250}, {y: 0}, 'power2.in'); s(7.62, 'stamp', 1.3); s(7.62, 'impact', 0.7); $$('.rp').forEach((c, i) => ripple(c, 7.62 + i * 0.14, 0.7, 10, 330)); s(7.66, 'riser', 0.9);
play('#fc', 8.4, 12, 8, 9, 14, 68); s(8.4, 'impact', 1.4); s(8.4, 'boom', 1.6); drift('#fc', 8.4, 3.6, 1, 1.08); grow('#fcl', 8.4); from('#fct', 9.6, 0.12, {opacity: 0}, {opacity: 0.8}, 'none'); s(9.6, 'boom', 1); s(9.6, 'hit', 1);

/* who was in the car */
const full = $$('.full'); from('#car', 12, 0.45, {y: 960}, {y: 62}); s(12, 'hit', 0.8); s(12, 'whoosh', 0.7); $$('.seat').forEach((c, i) => { pop(c, 12.3 + i * 0.15); s(12.3 + i * 0.15, 'pop', 0.9); });
set('#d2', 13.2, {opacity: 1}); pop(full[0], 13.2); s(13.2, 'hit', 1); s(13.24, 'pop', 1); tl.set(['#d2', '#d3', '#d4'], {opacity: 0, immediateRender: true}, 0);
set('#d2', 14.4, {opacity: 0}); set('#d3', 14.4, {opacity: 1}); [1, 2, 3].forEach((i) => { pop(full[i], 14.4 + (i - 1) * 0.12); s(14.4 + (i - 1) * 0.12, 'pop', 1); }); s(14.4, 'hit', 1);
set('#d3', 15.6, {opacity: 0}); set('#d4', 15.6, {opacity: 1}); to('#car', 15.6, 0.4, {y: 300, scale: 0.8, svgOrigin: '540 1150'}); full.forEach((c, i) => { to(c, 16.2 + i * 0.15, 0.1, {attr: {fill: nude}}, 'none'); s(16.2 + i * 0.15, 'tick', 1.1); }); s(15.6, 'cut', 0.9); s(15.6, 'hit', 0.9);

/* who did it */
from('#q', 18, 1.2, {rotation: -9, scale: 1.12}, {rotation: 3, scale: 1}); set('#q', 19.2, {opacity: 0}); s(18, 'hit', 1); s(18, 'whoosh', 0.8);
from('#usa', 19.2, 0.5, {x: 50, y: 1500, scale: 0.98}, {x: 50, y: 850, scale: 0.98}); tl.set('#usa', {opacity: 0, immediateRender: true}, 0); set('#usa', 19.2, {opacity: 1}); s(19.2, 'boom', 1); s(19.2, 'stamp', 1);
slide('#e3', 20.4); s(20.18, 'whoosh', 0.8); s(20.4, 'hit', 1);

/* 2 the statement */
for (let i = 0; i < 7; i++) { grow('#ln' + i, 21.62 + i * 0.07, 0.4); if (i % 2 === 0) s(21.62 + i * 0.07, 'paper-flick', 0.7); } s(21.6, 'boom', 1); s(21.6, 'hit', 0.9);
from('#pg', 22.8, 0.5, {y: 900, rotation: 4}, {y: 0, rotation: -2.4}); s(22.8, 'paper-slide', 1.5); s(22.8, 'hit', 0.8); from('#hl', 23.3, 0.6, {scaleX: 0}, {scaleX: 1}, 'power1.inOut'); s(23.3, 'marker', 1.5);
from('#ha', 24.6, 0.4, {x: -700}, {x: 0}); from('#hb', 24.6, 0.4, {x: 700}, {x: 0}); s(24.6, 'hit', 1); s(24.62, 'paper-slide', 1); [['#ha', -1], ['#hb', 1]].forEach(([q, k]) => { to(q, 25.2, 0.6, {x: k * 5, rotation: k * -0.5}, 'power2.in'); to(q, 25.8, 0.7, {x: k * 112, y: 34, rotation: k * -5.5}, 'elastic.out(1,0.45)'); });
$$('[id^=bit]').forEach((c, i) => { const k = i - 3; set(c, 25.8, {opacity: 1}); tl.fromTo(c, {x: 0, rotation: 0}, {x: k * 95, rotation: k * 160, duration: 0.8, ease: 'power1.out'}, 25.8); tl.fromTo(c, {y: 0}, {y: -150 - (i * 53) % 120, duration: 0.3, ease: 'power2.out'}, 25.8); to(c, 26.1, 0.6, {y: 640}, 'power2.in'); }); s(25.8, 'slash', 1.6); s(25.8, 'cut', 1);
slide('#f4', 27); s(26.78, 'whoosh', 0.6); s(27, 'hit', 1); s(27, 'stamp', 0.9);

/* 3 the return */
P.push((t) => { if (t < 28.15 || t > 29.45) return; let d = ''; const y = (u) => 1250 + 670 * u ** 2.2; for (let i = 0; i < 6; i++) { const a = ((t - 28.2) * 1.5 + i / 6) % 1, b = Math.min(1, a + 0.085), w = (v) => 5 + 62 * v ** 2.2; d += `M${540 - w(a)} ${y(a).toFixed(1)}H${540 + w(a)}L${540 + w(b)} ${y(b).toFixed(1)}H${540 - w(b)}Z`; } $('#dash').setAttribute('d', d); });
s(28.2, 'boom', 1); s(28.2, 'hit', 0.9); s(28.25, 'whoosh', 0.8);
from('#cp', 29.4, 0.45, {y: 500}, {y: 0}); from('#cpi', 29.4, 1.8, {x: -120, scale: 1.02}, {x: 40, scale: 1.1}, 'none'); s(29.4, 'hit', 0.9); s(29.4, 'paper-slide', 1);
for (let i = 0; i < 12; i++) { from('#yf' + i, 31.35 + i * 0.09, 0.16, {scale: 0}, {scale: 1}, 'back.out(1.6)'); s(31.35 + i * 0.09, 'tick', 1); } s(31.2, 'boom', 0.8); s(31.2, 'hit', 0.8); s(32.44, 'hit', 0.8);

/* why now: the clock runs back, the calendar turns from 21 to 15 */
P.push((t) => { if (t < 32.95 || t > 35.45) return; const a = t < 34.2 ? -6 * Math.floor((t - 33) / 0.3 + 1e-3) : -24 - 720 * ((t - 34.2) / 1.2) ** 1.4; $('#hand').setAttribute('transform', `rotate(${a.toFixed(2)} 540 920)`); $('#dig').textContent = 21 - Math.min(6, Math.max(0, Math.floor((t - 34.35) / 0.13 + 1e-3))); const q = ((t - 34.35) / 0.13) % 1; $('#dig').style.transform = t > 34.35 && t < 35.13 ? `translateY(${(-26 * (1 - q)).toFixed(1)}px)` : 'none'; });
[0, 1, 2, 3].forEach((i) => s(33 + i * 0.3, 'tick', 1.2)); s(33, 'hit', 0.7); from('#cal', 34.2, 0.34, {y: 1300, rotation: 5}, {y: 0, rotation: -2}); tl.set('#cal', {opacity: 0, immediateRender: true}, 0); set('#cal', 34.2, {opacity: 1}); s(34.2, 'hit', 0.8); s(34.2, 'rewind', 1.2); for (let i = 1; i < 7; i++) s(34.35 + i * 0.13, 'paper-flick', 0.9); s(35.13, 'stamp', 1);
grow('#rod', 35.5, 0.5); s(35.4, 'boom', 1); s(35.4, 'hit', 0.8); [0, 1, 2].forEach((i) => { from('#fl' + i, 35.7 + i * 0.1, 0.4, {y: -1500, scaleY: 1.12, transformOrigin: '50% 0'}, {y: 0, scaleY: 1}, 'back.out(1.1)'); s(35.7 + i * 0.1, 'paper-flick', 0.9); set('#fl' + i, 37.2, {background: sage}); s(37.2 + i * 0.05, 'slash', 1.2); }); s(36.6, 'hit', 1.1); s(37.2, 'cut', 1.1); s(37.2, 'hit', 1);
from('#sun', 38.4, 0.5, {scale: 0.4}, {scale: 1}); from('#tk', 38.4, 0.6, {x: -1150}, {x: 0}); to('#tk', 39, 2.4, {x: 46}, 'none'); from('#gr', 38.4, 0.3, {y: 420}, {y: 0}); s(38.4, 'boom', 1); s(38.4, 'rumble', 1.2); s(38.4, 'hit', 0.7); slide('#j2', 39.6); s(39.38, 'whoosh', 0.6); s(39.6, 'stamp', 1.1); s(39.6, 'hit', 0.9);
pop('#sk', 41.4, 0.45); from('#vs', 41.4, 0.5, {y: 640}, {y: 0}); to('#vs', 41.9, 2.5, {scale: 1.04, transformOrigin: '50% 100%'}, 'none'); s(41.4, 'hit', 1); s(41.4, 'whoosh', 0.8); slide('#k2', 42.6); s(42.38, 'whoosh', 0.6); s(42.6, 'stamp', 1.1); s(42.6, 'hit', 0.9);

/* the answers */
const country = (q, t, a, x, y, k) => { from(q, t, 0.5, {x, y: y + 700, scale: k}, {x, y, scale: k}); $$(q + ' .rq').forEach((c, i) => { ripple(c, t + 0.3 + i * 0.25, 0.6, 20, 230); ripple(c, a + i * 0.25, 1.1, 20, 300); }); s(t, 'boom', 1); s(t, 'hit', 0.8); s(t + 0.3, 'pop', 1); s(a, 'hit', 1); s(a, 'stamp', 0.7); };
for (const [q, t, d] of [['#usab', 19.8, 1.8], ['#irnb', 45, 2.4], ['#irqb', 48, 2.4]]) to(q, t, d, {scale: 1.05, transformOrigin: '50% 62%'}, 'none');
country('#irn', 44.4, 45.6, 40, 800, 1); country('#irq', 47.4, 48.6, 70, 985, 0.94);
for (const [q, t] of [['#l2', AT.L2], ['#m2', AT.M2], ['#n2', AT.N2]]) { tl.set(q, {opacity: 0, immediateRender: true}, 0); set(q, t, {opacity: 1}); }

/* the question: three discs that come together */
[['#v1', 0, 900, 0, -200], ['#v2', 760, 420, 220, 130], ['#v3', -760, 420, -220, 130]].forEach(([q, x0, y0, x1, y1]) => { from(q, 50.4, 1.2, {x: x0 * 1.1, y: y0 * 1.1}, {x: x0 * 0.72, y: y0 * 0.72}, 'none'); to(q, 51.32, 0.28, {x: x1, y: y1}, 'power2.in'); drift(q, 51.6, 0.3, 1.07, 1); }); s(50.4, 'impact', 1); s(50.4, 'hit', 0.9); s(51.35, 'whoosh', 1); s(51.6, 'boom', 1); s(51.6, 'hit', 1.1);
P.push((t) => { if (t < 53.3) return; $('#arr').style.transform = `translateY(${(34 * Math.abs(Math.sin((t - 53.4) * Math.PI / 0.6))).toFixed(1)}px)`; }); s(53.4, 'hit', 1); s(53.4, 'boom', 0.8); [54, 54.6, 55.2].forEach((t) => s(t, 'pop', 0.9));

const clock = {t: 0}, paint = () => P.forEach((f) => f(clock.t));
tl.fromTo(clock, {t: 0}, {t: DUR, duration: DUR, ease: 'none', immediateRender: true, onUpdate: paint}, 0); paint();
window.__timelines['main'] = tl;
