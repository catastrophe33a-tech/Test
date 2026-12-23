/* Motion of the reel. One paused GSAP timeline, plus painters that redraw a part of the picture from the time alone,
   so any frame can be rendered on its own. Cut to 100 beats a minute: one beat is 0.6 s, one bar 2.4 s. */
window.__timelines = window.__timelines || {};
const DUR = __DUR__, {night, burgundy, blushed, rose, feathers, ivory, honey, sage, olive} = __PAL__;
const tl = gsap.timeline({paused: true, defaults: {immediateRender: false}});
const $ = (q) => document.querySelector(q), P = [], SFX = window.__sfx = [];
const s = (t, f, g = 1) => SFX.push([+t.toFixed(3), f, g]);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const rnd = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

/* ---------- painters ---------- */
// sprite sheet: n frames at fps, back and forth, or once
const play = (q, t0, t1, cols, rows, n, fps, once) => { const el = $(q); P.push((t) => { if (t < t0 - 0.04 || t >= t1 + 0.04) return; let k = Math.max(0, Math.floor((t - t0) * fps + 1e-3)); if (once) k = Math.min(n - 1, k); else { k %= 2 * n - 2; if (k >= n) k = 2 * n - 2 - k; } el.style.backgroundPosition = `${(k % cols) * 100 / (cols - 1)}% ${Math.floor(k / cols) * 100 / (rows - 1)}%`; }); };
// dots of ink that grow over the picture and shrink away on the next one
const G = 72, cx = $('#dots').getContext('2d'), bx = $('#bu').getContext('2d'), WIPES = [], BURSTS = [];
const DIR = {up: (x, y) => 1 - y / 1920, down: (x, y) => y / 1920, left: (x) => 1 - x / 1080, right: (x) => x / 1080, out: (x, y) => Math.hypot(x - 540, y - 900) / 1160, in: (x, y) => 1 - Math.hypot(x - 540, y - 900) / 1160};
const BACK = {up: 'down', down: 'up', left: 'right', right: 'left', out: 'in', in: 'out'};
const grid = (cx, color, k) => { cx.fillStyle = color; cx.beginPath(); for (let j = -1; j <= 1920 / (G / 2) + 1; j++) for (let i = -1; i <= 1080 / G + 1; i++) { const x = (i + (j & 1 ? 0.5 : 0)) * G, y = j * G / 2, r = k(x, y) * G * 0.53; if (r > 0.5) { cx.moveTo(x + r, y); cx.arc(x, y, r, 0, 6.2832); } } cx.fill(); };
P.push((t) => {
  cx.clearRect(0, 0, 1080, 1920); bx.clearRect(0, 0, 1080, 1920);
  for (const w of WIPES) { if (t < w.t - w.a || t > w.t + w.b) continue; const p = t < w.t ? (t - w.t + w.a) / w.a : 1 - (t - w.t) / w.b, f = DIR[t < w.t ? w.i : BACK[w.i]]; grid(cx, w.c, (x, y) => clamp((p * 1.55 - f(x, y)) / 0.55)); }
  for (const b of BURSTS) { const q = (t - b.t) / b.d; if (q < 0 || q >= 1) continue; const R = b.r * (1 - (1 - clamp(q / 0.4)) ** 3), f = 1 - clamp((q - 0.25) / 0.75) ** 1.5; grid(bx, b.c, (x, y) => clamp((R - Math.hypot(x - b.x, y - b.y)) / (R * 0.8 + 1)) * f); }
});
const wipe = (t, c, i, a = 0.24, b = 0.3) => { WIPES.push({t, c, i, a, b}); s(t - a, 'whoosh', 0.9); };
// torn picture lines with rose and gold ghosts over the whole frame for a few frames
const GL = [], cam = $('#cam');
const glitch = (t, d = 0.1, a = 1) => { GL.push({t, d, a}); s(t, 'glitch', a); };
P.push((t) => {
  const g = GL.find((v) => t > v.t - 1e-3 && t < v.t + v.d - 1e-3), f = Math.round(t * 30);
  if (!g) { cam.style.filter = 'none'; return; }
  $('#gln').setAttribute('seed', 1 + (f * 7) % 89); $('#gld').setAttribute('scale', Math.round(g.a * (170 + rnd(f) * 190)));
  const dx = Math.round(g.a * (8 + rnd(f, 2) * 14)); $('#glr').setAttribute('dx', -dx); $('#glc').setAttribute('dx', dx);
  cam.style.filter = 'url(#gl)';
});
// camera shake, and a small push on every beat
const SH = [], QUIET = [28.8, 30.6];
const shake = (t, a = 14, d = 0.3) => SH.push({t, a, d});
P.push((t) => {
  const f = Math.round(t * 30); let x = 0, y = 0, r = 0, k = 0;
  for (const h of SH) { const q = (t - h.t) / h.d; if (q < -1e-3 || q >= 1) continue; const v = h.a * (1 - q) ** 2; k = Math.max(k, v); x += (rnd(f, h.t) - 0.5) * 2 * v; y += (rnd(f + 9, h.t) - 0.5) * 2 * v; r += (rnd(f + 17, h.t) - 0.5) * v * 0.05; }
  const beat = t > QUIET[0] - 0.01 && t < QUIET[1] ? 0 : 0.008 * Math.exp(-((t + 1e-3) % 0.6) / 0.07);
  cam.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${r.toFixed(3)}deg) scale(${(1 + beat + k * 0.0024).toFixed(4)})`;
});

/* ---------- moves ---------- */
const show = (q, t) => tl.set(q, {opacity: 1}, t), off = (q, t, d = 0.1) => tl.to(q, {opacity: 0, duration: d}, t);
const flick = (q, list) => list.forEach(([t, d]) => { tl.set(q, {opacity: 1}, t); tl.set(q, {opacity: 0}, t + d); });
const GHOST = [honey, rose].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).join());
const split = (q, t, a = 14, d = 0.2) => { tl.fromTo(q, {filter: `drop-shadow(${-a}px 0px 0px rgba(${GHOST[0]},0.95)) drop-shadow(${a}px 0px 0px rgba(${GHOST[1]},0.95))`}, {filter: `drop-shadow(0px 0px 0px rgba(${GHOST[0]},0)) drop-shadow(0px 0px 0px rgba(${GHOST[1]},0))`, duration: d, ease: 'steps(4)'}, t); tl.set(q, {filter: 'none'}, t + d + 0.01); };
// hit: starts on the beat. land: falls and arrives on the beat
const hit = (q, t, o = {}) => { tl.fromTo(q, {opacity: 1, scale: o.k || 1.42, rotation: o.r || 0}, {opacity: 1, scale: 1, rotation: o.r || 0, duration: 0.32, ease: 'expo.out'}, t); split(q, t, 18, 0.2); shake(t, o.a ?? 12); s(t, 'hit', o.g ?? 0.8); };
const land = (q, t, o = {}) => { tl.fromTo(q, {opacity: 0, scale: o.k || 2, rotation: (o.r || 0) + 4}, {opacity: 1, scale: 1, rotation: o.r || 0, duration: 0.17, ease: 'power4.in'}, t - 0.17); split(q, t, 16, 0.18); shake(t, o.a ?? 16); s(t, 'hit', o.g ?? 1); };
const slide = (q, t, from, d = 0.42, end = {}) => { tl.fromTo(q, {opacity: 1, ...from}, {opacity: 1, x: 0, y: 0, rotation: 0, scale: 1, ...end, duration: d, ease: 'expo.out'}, t); s(t, 'whoosh', 0.55); s(t + d * 0.45, 'paper-tap', 0.7); };
const open = (q, t, d = 0.34) => { tl.fromTo(q, {opacity: 1, clipPath: 'inset(-12% -2% -14% 100%)'}, {opacity: 1, clipPath: 'inset(-12% -2% -14% -2%)', duration: d, ease: 'expo.out'}, t); s(t, 'paper-slide', 0.7); };
const drift = (q, t, d, a, b, extra = {}) => tl.fromTo(q, {scale: a}, {scale: b, duration: d, ease: 'none', ...extra}, t);
// opening line of a part: large in the middle for a beat, then up to its corner
const part = (q, t, k) => { tl.fromTo(q, {opacity: 1, scale: k * 1.4, y: 390}, {opacity: 1, scale: k, y: 430, duration: 0.3, ease: 'expo.out'}, t); split(q, t, 20, 0.2); tl.to(q, {scale: 1, y: 0, duration: 0.4, ease: 'expo.inOut'}, t + 0.5); s(t, 'boom', 0.75); s(t + 0.5, 'whoosh', 0.7); shake(t, 18, 0.35); };

/* ---------- which picture is on screen ---------- */
const CUT = {sA: 0, sP: 2.4, sB: 4.8, sC: 12, sU: 16.8, sD: 19.2, sQ: 21.6, sE: 24, sF: 28.8, sG: 31.2, sT: 33.6, sV: 36, sH: 38.4, sJ: 40.8, sZ: 43.2, sW: 50};
const ids = Object.keys(CUT);
ids.forEach((id, i) => { tl.set('#' + id, {visibility: 'visible'}, CUT[id]); const end = id === 'sA' ? 4.2 : CUT[ids[i + 1]]; if (end) tl.set('#' + id, {visibility: 'hidden'}, end); });

/* 0 the day */
play('#fa', 0, 4.3, 7, 3, 21, 15); play('#fag', 0, 4.3, 7, 3, 21, 15);
drift('#fa', 0, 4.2, 1, 1.14, {transformOrigin: '540px 1260px'}); drift('#fag', 0, 4.2, 1.17, 1.3, {transformOrigin: '540px 1260px'});
flick('#fag', [[0.6, 0.1], [1.2, 0.1], [1.9, 0.07], [2.33, 0.07]]);
show(['#a1', '#a2'], 0); s(0, 'boom', 0.8); split('#a2', 0.6, 16, 0.14); glitch(0.6, 0.07, 0.6); land('#a3', 1.2, {r: -2}); glitch(1.2, 0.07, 0.8);

/* 2.4 three panels */
play('#p1i', 2.4, 4.85, 7, 3, 21, 15); drift('#p2i', 3, 1.8, 1, 1.1); drift('#p3i', 3.6, 1.2, 1, 1.06);
[['#p1', 2.4, 1080], ['#p2', 3, -1080], ['#p3', 3.6, 1080]].forEach(([q, t, x]) => { tl.fromTo(q, {opacity: 1, x}, {opacity: 1, x: 0, duration: 0.36, ease: 'expo.out'}, t); tl.fromTo(q + 't', {scale: 1.5}, {scale: 1, duration: 0.4, ease: 'expo.out'}, t + 0.05); split(q + 't', t + 0.05, 18, 0.2); s(t, 'whoosh', 0.8); s(t + 0.08, 'hit', 1); shake(t + 0.08, 14, 0.25); });
off(['#a1', '#a2', '#a3'], 2.5, 0.08);
tl.to('#p1', {height: 1920, duration: 0.55, ease: 'expo.inOut'}, 4.1); tl.to('#p1i', {y: 640, duration: 0.55, ease: 'expo.inOut'}, 4.1); tl.to('#p1t', {y: 480, scale: 1.12, transformOrigin: '50% 50%', duration: 0.55, ease: 'expo.inOut'}, 4.1);
tl.to(['#p2', '#p3'], {y: 1400, duration: 0.55, ease: 'expo.inOut'}, 4.1); s(3.9, 'riser', 0.8);

/* 4.8 the strike */
const K = __K__, [mx, my] = __SHIFT__;
wipe(4.8, blushed, 'up'); part('#h1', 4.8, 1.66);
drift('#mc', 4.8, 1.85, 1, 1.05);
const rl = $('#rdraw').getTotalLength(); $('#rdraw').style.strokeDasharray = rl; $('#rdraw').style.strokeDashoffset = rl;
tl.to('#rdraw', {strokeDashoffset: 0, duration: 0.8, ease: 'power2.inOut'}, 5.35); s(5.35, 'marker', 1); s(5.7, 'marker', 0.8);
[['#bg', 5.35], ['#bs', 6.1]].forEach(([q, t]) => { tl.fromTo(q, {opacity: 1, scale: 0}, {opacity: 1, scale: 1, duration: 0.25, ease: 'back.out(2.5)'}, t); s(t, 'pop', 1); }); open('#bgl', 5.42, 0.25); open('#bsl', 6.15, 0.25); open('#brd', 5.75);
tl.to('#dq', {opacity: 1, duration: 0.12, ease: 'steps(2)'}, 6.4); s(6.4, 'tick', 1); s(5.75, 'riser', 1.1);
off(['#bg', '#bs', '#bgl', '#bsl', '#brd', '#h1'], 6.62, 0.12);
tl.to('#mc', {scale: K, x: mx, y: my, duration: 0.55, ease: 'power3.in'}, 6.65); tl.to('#m2', {opacity: 1, duration: 0.14}, 7.03); tl.to('#rd1', {attr: {'stroke-width': 8}, duration: 0.5}, 6.65); tl.to('#rd2', {attr: {'stroke-width': 1.8}, duration: 0.5}, 6.65);
tl.fromTo('#flash', {opacity: 0.95}, {opacity: 0, duration: 0.4, ease: 'power2.out'}, 7.2); BURSTS.push({t: 7.2, x: 540, y: 900, c: blushed, r: 1050, d: 1}); glitch(7.23, 0.13, 1.2); shake(7.2, 46, 0.75); s(7.2, 'boom', 2.2); s(7.2, 'impact', 1.4);
[0, 1, 2].forEach((i) => tl.fromTo('#rg' + i, {opacity: 1, scale: 0.08}, {opacity: 0, scale: 1.9, duration: 1.1, ease: 'power2.out'}, 7.22 + i * 0.16));
show('#hitp', 7.2); tl.fromTo('#hitp', {scale: 2.6}, {scale: 1, duration: 0.4, ease: 'expo.out'}, 7.2); tl.to('#mc', {scale: K * 1.06, duration: 1.3, ease: 'none'}, 7.2);
hit('#b1', 7.5, {a: 8}); open('#b2', 7.75);
off(['#b1', '#b2', '#hitp'], 8.4, 0.06); play('#fc', 8.4, 12, 8, 9, 54, 15, true); drift('#fc', 8.4, 3.6, 1, 1.05);
slide('#ff', 8.4, {scale: 0.1, rotation: -16, y: -180}, 0.45, {rotation: -1.6}); glitch(8.4, 0.07, 0.7); hit('#b3', 8.7, {k: 1.25}); open('#fcr', 8.85, 0.25); land('#b4', 9.6, {r: -3, a: 22}); s(9.6, 'boom', 0.8);

/* 12 who was in the car */
wipe(12, burgundy, 'left'); drift('#ci', 12, 4.8, 1, 1.12, {transformOrigin: '0px 1920px'}); hit('#c0', 12);
[['#c1', 12.6], ['#c2', 13.8]].forEach(([q, t]) => { slide(q, t, {x: 1080}, 0.45); tl.fromTo(q + 'l', {scaleX: 0}, {scaleX: 1, duration: 0.5, ease: 'expo.inOut'}, t); s(t + 0.1, 'hit', 0.9); shake(t + 0.12, 10, 0.2); });
slide('#c3', 15, {y: 760}, 0.45); s(15.05, 'hit', 0.8); shake(15.1, 10, 0.2);

/* 16.8 who did it */
glitch(16.8, 0.13, 1); hit('#u0', 16.8, {a: 18}); tl.fromTo('#us', {scale: 1.3, rotation: -9}, {scale: 1, rotation: -4, duration: 0.6, ease: 'expo.out'}, 16.8); tl.to('#us', {scale: 1.07, duration: 1.8, ease: 'none'}, 17.4);
open('#u1', 17.4); hit('#u2', 17.55, {k: 1.2, a: 8}); land('#u3', 18.3, {r: -5, a: 18, k: 2.4}); s(18.3, 'stamp', 1);

/* 19.2 the statement */
wipe(19.2, honey, 'down'); part('#h2', 19.2, 1.4); drift('#di', 19.2, 2.4, 1, 1.08);
tl.fromTo('#pg', {opacity: 1, y: 1500, rotationX: 52, rotationZ: -16, scale: 0.92}, {opacity: 1, y: 0, rotationX: 14, rotationZ: -3.5, scale: 0.98, duration: 0.75, ease: 'expo.out'}, 19.6); tl.to('#pg', {rotationX: 4, rotationZ: -2, scale: 1.05, transformOrigin: '50% 180px', duration: 1.3, ease: 'power1.inOut'}, 20.3); s(19.6, 'paper-slide', 1.6);
tl.fromTo('#hl', {opacity: 0.62, scaleX: 0}, {opacity: 0.62, scaleX: 1, duration: 0.6, ease: 'power2.inOut'}, 20.4); s(20.4, 'marker', 1.4); slide('#dby', 20.7, {x: 1080}, 0.4);
/* 21.6 the quote */
wipe(21.6, ivory, 'left', 0.2, 0.24); drift('#qi', 21.6, 2.4, 1, 1.12, {transformOrigin: '0px 1920px'}); hit('#q1', 21.6); land('#q2', 22.2, {a: 20}); land('#q3', 22.8); open('#q4', 23.3); s(23.3, 'hit', 0.7);

/* 24 the return */
wipe(24, sage, 'up'); part('#h3', 24, 1.5); ['#ei', '#eg'].forEach((q) => tl.fromTo(q, {x: -1240}, {x: -330, duration: 4.8, ease: 'none'}, 24)); flick('#eg', [[24.3, 0.07], [26.4, 0.1], [27, 0.07]]);
show('#e4', 24); const yr = $('#yr'); hit('#yr', 24.6, {k: 1.2, a: 6});
P.push((t) => { if (t < 23.9 || t > 26.6) return; const n = clamp(Math.floor((t - 25) / 0.09 + 1.001), 0, 12); yr.textContent = 2014 + n; yr.style.color = n === 12 ? blushed : night; });
for (let i = 0; i < 12; i++) s(25 + i * 0.09, 'tick', 0.9); s(26, 'hit', 1.2); shake(26, 18, 0.3); split('#yr', 26, 20, 0.2); off('#yr', 26.36, 0.04);
hit('#e1', 26.4, {a: 14}); land('#e2', 27, {r: -2}); open('#e3', 27.6); s(27.6, 'hit', 0.7);

/* 28.8 why now? */
show('#f1', 28.8); tl.fromTo('#f1', {scale: 1.16}, {scale: 1, duration: 1.3, ease: 'expo.out'}, 28.8); s(28.8, 'cut', 1); drift('#fi', 28.8, 2.4, 1, 1.1, {transformOrigin: '540px 1920px'}); land('#f2', 29.4, {r: -3, a: 24}); s(29.4, 'boom', 1.1);
off(['#f1', '#f2'], 30, 0.05); slide('#cal', 30, {y: 1500, rotation: 8}, 0.35, {rotation: -2});
const DAYS = [30.42, 30.54, 30.66, 30.78, 30.9, 31.02], cal = $('#caln');
P.push((t) => { if (t < 29.9 || t > 31.3) return; let n = 0; while (n < 6 && t >= DAYS[n] - 1e-3) n++; cal.textContent = 21 - n; const q = n ? clamp((t - DAYS[n - 1]) / 0.09) : 1; cal.style.transform = `translateY(${(-420 * (1 - q) ** 2).toFixed(0)}px)`; });
s(30.3, 'rewind', 1.5); DAYS.forEach((t) => s(t, 'paper-flick', 1.2)); s(31.02, 'hit', 1); shake(31.02, 16, 0.2);

/* 31.2 the week before */
wipe(31.2, night, 'out', 0.14, 0.26); drift('#gi', 31.2, 2.4, 1.02, 1.14); hit('#g0', 31.2, {a: 14}); hit('#g1', 31.35, {k: 1.2, a: 6});
[45, 46, 47].forEach((n, i) => { slide('#w' + n, 31.65 + i * 0.13, {x: i % 2 ? -1100 : 1100}, 0.4); const t = 32.4 + i * 0.3; tl.to('#x' + n, {scaleX: 1, duration: 0.16, ease: 'power3.in'}, t - 0.1); tl.to('#w' + n, {backgroundColor: feathers, rotation: [-1.6, 1.3, -1][i], duration: 0.14, ease: 'power2.out'}, t + 0.06); s(t, 'slash', 1.1); s(t + 0.05, 'hit', 0.9); shake(t + 0.05, 13, 0.22); });
/* 33.6 Iraqi forces take over */
glitch(33.6, 0.13, 1); ['#ti', '#tg'].forEach((q) => tl.fromTo(q, {x: -1120}, {x: -760, duration: 2.4, ease: 'none'}, 33.6)); flick('#tg', [[33.6, 0.13], [34.8, 0.07]]); hit('#t0', 33.6); hit('#t1', 33.75, {k: 1.2, a: 6}); show('#t3', 33.6);
tl.fromTo('#tk', {opacity: 1, x: -1350}, {opacity: 1, x: 0, duration: 1.1, ease: 'power3.out'}, 33.8); tl.to('#tk', {x: 70, duration: 1.1, ease: 'none'}, 34.9); s(33.7, 'rumble', 2); land('#t2', 34.8, {r: -2, a: 20});
const tk = $('#tk'); P.push((t) => { if (t < 33.7 || t > 36) return; const f = Math.floor(t * 15); tk.style.translate = `0 ${((rnd(f, 3) - 0.5) * 7).toFixed(1)}px`; });
/* 36 the visit */
wipe(36, olive, 'right'); drift('#vi', 36, 2.4, 1, 1.1, {transformOrigin: '1080px 1920px'}); hit('#v1', 36.05, {k: 1.2}); hit('#v2', 36.6, {k: 1.1}); show('#v3', 36);
slide('#vp', 36.1, {y: 900}, 0.6); tl.to('#vp', {scale: 1.045, transformOrigin: '50% 100%', duration: 1.7, ease: 'none'}, 36.7);

/* 38.4 the day after */
const pulse = (q, t0, t1) => { const el = $(q); P.push((t) => { if (t < t0 || t > t1) return; el.style.scale = (1 + 0.28 * Math.exp(-((t - t0) % 0.6) / 0.16)).toFixed(3); }); };
wipe(38.4, burgundy, 'up'); hit('#r0', 38.4); tl.fromTo('#ir', {scale: 1.25, opacity: 1}, {opacity: 1, scale: 1, duration: 0.6, ease: 'expo.out'}, 38.4); tl.to('#ir', {scale: 1.05, transformOrigin: '458px 345px', duration: 1.8, ease: 'none'}, 39); show('#irp', 38.6); open('#irn', 38.65, 0.25); pulse('#irp', 38.4, 40.8); s(38.6, 'pop', 1);
land('#r1', 39.3, {r: -2, a: 22}); open('#r2', 39.9);
glitch(40.8, 0.1, 0.8); show('#j0', 40.8); tl.fromTo('#iq', {scale: 1.25, opacity: 1}, {opacity: 1, scale: 1, duration: 0.6, ease: 'expo.out'}, 40.8); tl.to('#iq', {scale: 1.05, transformOrigin: '645px 538px', duration: 1.8, ease: 'none'}, 41.4); show('#iqp', 41); open('#iqn', 41.05, 0.25); pulse('#iqp', 40.8, 43.2); s(40.8, 'hit', 0.9); s(41, 'pop', 1); s(41.4, 'hit', 0.9);
off(['#iqp', '#iqn'], 41.32, 0.06); open('#j1', 41.4); open('#j2', 41.7); shake(41.4, 12, 0.25); open('#j3', 42.3);

/* 43.2 the question */
wipe(43.2, night, 'out'); play('#zf', 43.2, 50, 6, 4, 24, 12); drift('#zf', 43.2, 6.8, 1.02, 1.2, {transformOrigin: '540px 500px'});
hit('#z1', 43.2, {a: 20}); s(43.2, 'boom', 0.9); land('#z2', 44.4, {r: -3, a: 26}); s(44.4, 'boom', 1); glitch(44.4, 0.1, 0.8);
off(['#z1', '#z2'], 45.55, 0.05); ['#z3a', '#z3b', '#z3c'].forEach((q, i) => { const t = 45.6 + i * 0.2; tl.fromTo(q, {opacity: 1, scale: 0.3, y: 60}, {opacity: 1, scale: 1, y: 0, duration: 0.3, ease: 'back.out(2)'}, t); s(t, 'pop', 1.2); s(t, 'paper-tap', 1); }); land('#z4', 46.5, {r: -2, a: 20}); s(46.5, 'boom', 0.8);
off(['#z3a', '#z3b', '#z3c', '#z4'], 47.35, 0.05); hit('#z5', 47.4); land('#z6', 48, {r: -2}); open('#z8', 48.6); show('#z7', 48.2); s(48.2, 'pop', 1);
const ar = $('#z7'); P.push((t) => { if (t < 48.1) return; ar.style.translate = `0 ${(-Math.abs(Math.sin((t - 48.2) / 0.6 * Math.PI)) * 44).toFixed(1)}px`; });
/* 50 back to the first frame */
glitch(49.97, 0.13, 1); [['#wf', 1.06, 1], ['#wg', 1.2, 1.17]].forEach(([q, a, b]) => { drift(q, 50, 0.4, a, b, {transformOrigin: '540px 1260px'}); const el = $(q); P.push((t) => { if (t < 49.9) return; const k = clamp(Math.floor((DUR - t) * 15), 0, 20); el.style.backgroundPosition = `${(k % 7) * 100 / 6}% ${Math.floor(k / 7) * 100 / 2}%`; }); }); flick('#wg', [[50, 0.1]]);

/* the three events counted at the top */
show('#hud', 5.35); off('#hud', 28.7, 0.08);
[[4.8, 19.2], [19.2, 24], [24, 28.8]].forEach(([a, b], i) => { const el = $('#s' + (i + 1)); P.push((t) => { el.style.transform = `scaleX(${clamp((t - a) / (b - a)).toFixed(4)})`; }); });

const clock = {t: 0}, paint = () => P.forEach((f) => f(clock.t));
tl.fromTo(clock, {t: 0}, {t: DUR, duration: DUR, ease: 'none', immediateRender: true, onUpdate: paint}, 0); paint();
window.__timelines['main'] = tl;
