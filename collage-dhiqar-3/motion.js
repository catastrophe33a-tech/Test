/* Everything that moves. Painters draw each frame from the time alone, so any frame can be rendered on its own.
   100 beats a minute, one beat is 0.6 s. In Arabic the story runs to the left, so pages pass to the right. */
window.__timelines = window.__timelines || {};
const DUR = __DUR__, AT = __AT__, MAP = __MAP__, W = 1080, H = 1920, P = [], SFX = window.__sfx = [], RES = window.devicePixelRatio || 1;   // RES: how many picture points one unit of the page gets
const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)], ids = Object.keys(AT), T1 = Object.fromEntries(ids.map((k, i) => [k, AT[ids[i + 1]] ?? DUR]));
const s = (t, name, g = 1) => SFX.push([+t.toFixed(3), name, g]);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), part = (t, a, d) => clamp((t - a) / d), mix = (a, b, k) => a + (b - a) * k;
const out = (q, k = 3) => 1 - (1 - q) ** k, into = (q, k = 3) => q ** k, both = (q) => q < 0.5 ? 8 * q ** 4 : 1 - (2 - 2 * q) ** 4 / 2, back = (q, k = 1.6) => 1 + (k + 1) * (q - 1) ** 3 + k * (q - 1) ** 2;
const ring = (t, f, k) => t < 0 ? 0 : Math.exp(-k * t) * Math.sin(2 * Math.PI * f * t);   // a string that was struck at 0
const rnd = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
// inside a scene say 'inherit', never 'visible': a visible child shows even while its scene is hidden
const css = (e, o) => { const c = e._c ??= {}; for (const k in o) if (c[k] !== o[k]) e.style[k] = c[k] = o[k]; };
const live = (k, f, pre = 0.35, post = 0.35) => { const e = $('#s' + k); P.push((t) => { if (t >= AT[k] - pre && t < T1[k] + post) f(t - AT[k], t); }); return e; };

/* ---------- which scene is on screen, and how one gives way to the next ---------- */
// right: the page passes to the right. up: the camera goes down, the page goes up. down: the other way round
const TR = {B: ['up', 0.5], G: ['right', 0.42], I: ['right', 0.46], J: ['up', 0.5], M: ['right', 0.44], N: ['right', 0.46], R: ['right', 0.46], S: ['down', 0.44]};
// how far each camera goes in while its scene lasts, and what it does as it comes and goes: [from, seconds] and [to, seconds, the point it heads for]
const CAM = {A: [0.03], B: [0.03, null, [17, 0.46, 905, 770]], C: [0, [7.5, 0.75]], D: [0.05], E: [0.07], F: [0.03], G: [0.05], H: [0.03, [1.1, 0.4]], I: [0.02], J: [0.06, null, [7, 0.62, 540, 960]], K: [0.03, [1.12, 0.5]], L: [0.03], M: [0.04], N: [0.015, null, [1.4, 0.2]], Q: [0.05, [0.8, 0.4]], R: [0.03], S: [0.04], U: [0.05, [1.22, 0.5], [9, 0.55, 537, 1148]], V: [0.03]};
const sc = Object.fromEntries(ids.map((k) => [k, {e: $('#s' + k), cam: $('#c' + k), ext: $(`#s${k} .ext`)}])), world = $('#world'), mbs = $('#mbs');
// the long page of scene N: how far it has moved, and the blur of that move
const PAN = 2.4, FAR = 2620, LONG = 0.62, panAt = (t) => { const q = part(t, AT.N + PAN - LONG / 2, LONG); return [FAR * both(q), q > 0 && q < 1 ? Math.min(95, FAR * (q < 0.5 ? 32 * q ** 3 : 32 * (1 - q) ** 3) / LONG / 30 * 0.2) : 0]; };
P.push((t) => {
  let n = ids[0]; for (const k of ids) if (t >= AT[k] - 1e-4) n = k;
  const at = {[n]: [0, 0, '-420px']}; let bx = 0, by = 0;
  for (const k in TR) {
    const [way, d] = TR[k], q = (t - AT[k]) / d + 0.5; if (q <= 0 || q >= 1) continue;
    const e = both(q), v = (q < 0.5 ? 32 * q ** 3 : 32 * (1 - q) ** 3) / d / 30, a = ids[ids.indexOf(k) - 1];
    if (way === 'right') { at[a] = [W * e, 0, '-420px -420px -420px 0']; at[k] = [-W * (1 - e), 0, '-420px 0 -420px -420px']; bx = Math.min(80, W * v * 0.27); }
    else { const u = way === 'up' ? 1 : -1; at[a] = [0, -u * H * e, u > 0 ? '-420px -420px 0 -420px' : '0 -420px -420px -420px']; at[k] = [0, u * H * (1 - e), u > 0 ? '0 -420px -420px -420px' : '-420px -420px 0 -420px']; by = Math.min(110, H * v * 0.27); }
  }
  bx = Math.max(bx, panAt(t)[1]);
  for (const k of ids) { const p = at[k]; css(sc[k].e, {visibility: p ? 'visible' : 'hidden'}); if (p) { css(sc[k].e, {transform: p[0] || p[1] ? `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)` : 'none'}); css(sc[k].ext, {inset: p[2]}); } }
  const [slow, come, go] = CAM[n]; let z = 1 + slow * (t - AT[n]) / (T1[n] - AT[n]), move = '';
  if (come) z *= mix(come[0], 1, out(part(t, AT[n], come[1]), 4)); if (go) { const q = into(part(t, T1[n] - go[1], go[1]), 4); z *= mix(1, go[0], q); if (go[2]) { const m = both(part(t, T1[n] - go[1], go[1])); move = `translate(${((540 - go[2]) * m).toFixed(1)}px,${((960 - go[3]) * m).toFixed(1)}px) `; } }
  css(sc[n].cam, {transform: `${move}scale(${z.toFixed(4)})`}); for (const k in at) if (k !== n) css(sc[k].cam, {transform: `scale(${t < AT[k] ? 1 : 1 + CAM[k][0]})`});
  if (bx > 0.6 || by > 0.6) { mbs.setAttribute('stdDeviation', `${bx.toFixed(1)} ${by.toFixed(1)}`); css(world, {filter: 'url(#mb)'}); } else css(world, {filter: 'none'});
});
for (const k in TR) s(AT[k] - 0.24, 'whoosh', TR[k][0] === 'right' ? 0.9 : 1.1);
// colours that fill the screen for a moment: [from, full at, gone at, colour]
const FL = [[AT.C - 0.12, AT.C, AT.C + 0.22, '#C8161D'], [AT.D - 0.16, AT.D, AT.D + 0.55, '#fff6ea'], [AT.K - 0.2, AT.K, AT.K + 0.4, '#f7f2ea'], [AT.V - 0.14, AT.V, AT.V + 0.2, '#C8161D']], flash = $('#flash');
P.push((t) => { const f = FL.find((f) => t > f[0] && t < f[2]); css(flash, f ? {background: f[3], opacity: (t < f[1] ? into(part(t, f[0], f[1] - f[0]), 2) : 1 - out(part(t, f[1], f[2] - f[1]), 2)).toFixed(3)} : {opacity: '0'}); });
// a faint, still grain over the dark scenes only: it keeps a smooth dark from breaking into bands. Moving grain cost four times the data and turned into blotches after an upload
const DARK = 'CDEFGJMQSU', grain = $('#grain'); P.push((t) => { let n = ids[0]; for (const k of ids) if (t >= AT[k] - 1e-4) n = k; css(grain, {visibility: DARK.includes(n) ? 'visible' : 'hidden'}); });

/* ---------- words: one after the other, from blurred to sharp ---------- */
const words = $$('.ln:not(.gh) .w').map((e) => { const ln = e.closest('.ln'), k = e.closest('.sc').id.slice(1); return {e, k, t: AT[k] + +e.dataset.t, end: ln.dataset.out ? AT[k] + +ln.dataset.out : 1e9}; });
P.push((t) => { for (const w of words) {
  if (t < AT[w.k] - 0.35 || t > T1[w.k] + 0.35) continue;
  const a = out(part(t, w.t, 0.26), 2), o = part(t, w.end, 0.15), b = (1 - a) * 0.13 + o * 0.1;
  css(w.e, {opacity: (a * (1 - o)).toFixed(3), filter: b > 0.002 ? `blur(${b.toFixed(3)}em)` : 'none', transform: b > 0.002 ? `translateY(${((1 - a) * 0.12 - o * 0.05).toFixed(3)}em) scale(${(1 + 0.05 * (1 - a)).toFixed(3)})` : 'none'});
} });
$$('.gh').forEach((e) => { const k = e.closest('.sc').id.slice(1); P.push((t) => { if (t > AT[k] - 0.35 && t < T1[k] + 0.35) css(e, {transform: `translateX(${mix(34, -34, part(t, AT[k], T1[k] - AT[k])).toFixed(1)}px)`}); }); });

/* ---------- the thread ---------- */
const TONE = {red: ['#4d070a', '#b2131a', '#e2464a', '#7c0c11', '#d2242b', 'rgba(255,176,168,.42)'], ivory: ['#8d8276', '#e9e1d6', '#ffffff', '#b9ad9f', '#f6f0e7', 'rgba(255,255,255,.7)']};
function even(pts, step) {   // the same line in steps of one length, each point with its direction
  const o = []; let left = 0, len = 0, [x0, y0] = pts[0];
  for (let i = 1; i < pts.length; i++) { const [x1, y1] = pts[i], d = Math.hypot(x1 - x0, y1 - y0); if (!d) continue; const ux = (x1 - x0) / d, uy = (y1 - y0) / d; let u = left; while (u <= d) { o.push([x0 + ux * u, y0 + uy * u, ux, uy]); u += step; } left = u - d; len += d; x0 = x1; y0 = y1; }
  return o;
}
const trace = (g, o) => { g.beginPath(); o.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); };
function thread(g, pts, w = 13, {dark = false, tone = 'red', shift = 0, seed = 1, hair = true, sh = 1, cap = 'round'} = {}) {
  const step = Math.max(1.6, w * 0.16), o = even(pts, step), [edge, body, hi, lo, mid, shine] = TONE[tone]; if (o.length < 2) return;
  g.lineCap = cap; g.lineJoin = 'round';
  if (sh) { g.save(); g.translate(w * 0.35 * sh, w * 0.95 * sh); g.filter = `blur(${(w * 0.42 * RES).toFixed(1)}px)`; g.strokeStyle = dark ? 'rgba(0,0,0,.75)' : 'rgba(58,30,22,.38)'; g.lineWidth = w; trace(g, o); g.stroke(); g.restore(); }
  g.strokeStyle = edge; g.lineWidth = w; trace(g, o); g.stroke(); g.strokeStyle = body; g.lineWidth = Math.max(w * 0.84, w - 14); g.stroke();
  if (w > 150) return;
  const every = 4, reach = 5;   // the twist: slanted fibres that run across the body
  g.lineCap = 'round'; g.lineWidth = Math.max(0.8, w * 0.13);
  [hi, lo, mid].forEach((c, k) => { g.strokeStyle = c; g.globalAlpha = k === 1 ? 0.8 : 0.7; g.beginPath(); const first = Math.round(shift / step); for (let i = 0; i + reach < o.length; i++) { const m = i + first; if (((m % (every * 3)) + every * 3) % (every * 3) !== k * every) continue; const a = o[i], b = o[i + reach], h = w * 0.36; g.moveTo(a[0] - a[3] * -h, a[1] + a[2] * -h); g.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, b[0] - b[3] * h, b[1] + b[2] * h); } g.stroke(); });
  g.globalAlpha = 1; g.strokeStyle = shine; g.lineWidth = w * 0.14; g.beginPath(); o.forEach((p, i) => { const h = w * 0.27 * (0.6 * p[3] - 0.8 * p[2]), x = p[0] - p[3] * h, y = p[1] + p[2] * h; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
  if (hair && w < 40) { g.lineWidth = Math.max(0.7, w * 0.055); g.strokeStyle = mid; g.globalAlpha = 0.75; g.beginPath(); for (let i = 6; i < o.length - 6; i += 7) { const r = rnd(i + seed * 97 + Math.round(shift / step) * 0); if (r > 0.30) continue; const p = o[i], h = (r > 0.15 ? 1 : -1) * w * 0.46, l = w * (0.5 + 2.4 * r); g.moveTo(p[0] - p[3] * h, p[1] + p[2] * h); g.quadraticCurveTo(p[0] - p[3] * (h * 1.7) + p[2] * l * 0.6, p[1] + p[2] * (h * 1.7) + p[3] * l * 0.6, p[0] - p[3] * (h * 1.5) + p[2] * l, p[1] + p[2] * (h * 1.5) + p[3] * l); } g.stroke(); g.globalAlpha = 1; }
}
function knot(g, x, y, r, o = {}) {   // three wraps over each other
  if (r < 0.5) return; const at = (list) => list.map(([a, b]) => [x + a * r, y + b * r]), curve = (a, b, c) => Array.from({length: 15}, (_, i) => { const q = i / 14; return [(1 - q) ** 2 * a[0] + 2 * q * (1 - q) * b[0] + q * q * c[0], (1 - q) ** 2 * a[1] + 2 * q * (1 - q) * b[1] + q * q * c[1]]; });
  const w = r * 0.86, p = {...o, hair: false}; thread(g, at(curve([-0.9, 0.45], [0, 1.15], [0.95, 0.25])), w, {...p, sh: 1.1}); thread(g, at(curve([-0.95, -0.5], [0.1, -0.2], [0.8, 0.55])), w, {...p, sh: 0.35}); thread(g, at(curve([0.85, -0.6], [-0.1, -0.35], [-0.85, 0.4])), w, {...p, sh: 0.35});
}
const pathPts = (d, n) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('d', d); const l = e.getTotalLength(); return Array.from({length: n + 1}, (_, i) => { const p = e.getPointAtLength(l * i / n); return [p.x, p.y]; }); };
const upTo = (pts, q) => { const n = q * (pts.length - 1), i = Math.floor(n), o = pts.slice(0, i + 1); if (i < pts.length - 1) o.push([mix(pts[i][0], pts[i + 1][0], n - i), mix(pts[i][1], pts[i + 1][1], n - i)]); return o; };
$$('canvas').forEach((c) => { c.width = Math.round(c.width * RES); c.height = Math.round(c.height * RES); });   // the blur of a canvas counts in its own points, so every blur below is multiplied by RES
const ink = (id) => { const c = $('#' + id), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; return () => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(RES, 0, 0, RES, 0, 0); return g; }; };
const film = (id, box, soft) => { const c = $('#' + id), g = c.getContext('2d'), all = $$(`#${box} img`); g.imageSmoothingQuality = 'high'; return (n) => { if (!all.length) return; const f = all[clamp(Math.floor(n + 1e-3), 0, all.length - 1)]; g.clearRect(0, 0, c.width, c.height); g.drawImage(f, 0, 0, c.width, c.height); if (soft && n > 0) { const h = all[Math.min(Math.floor(n + 1e-3) + 1, all.length - 1)]; g.globalAlpha = clamp(n % 1); g.drawImage(h, 0, 0, c.width, c.height); g.globalAlpha = 1; } }; };

/* ---------- A: the calendar ---------- */
const PG = 'polygon(7.15% 21.02%,25.00% 20.94%,50.00% 20.71%,75.00% 20.64%,92.95% 20.64%,92.95% 30.08%,93.05% 45.11%,93.25% 60.15%,93.65% 75.19%,94.15% 86.47%,94.55% 93.98%,94.75% 97.56%,75.00% 97.41%,50.00% 97.26%,25.00% 97.18%,6.55% 97.18%,6.55% 93.98%,6.65% 86.47%,6.65% 75.19%,6.75% 60.15%,6.95% 45.11%,7.05% 30.08%)';   // the outline of the paper in the pictures of the calendar
const tears = [0.3, 0.6, 0.9];
$$('#ka > div:not(:first-child) img, #kl > div:not(:last-child) img').forEach((e) => { e.style.clipPath = PG; });   // the 21st keeps its whole block
const lift = (q) => { const k = clamp(q); return k > 0 ? `drop-shadow(${(9 * k).toFixed(1)}px ${(6 + 26 * k).toFixed(1)}px ${(8 + 26 * k).toFixed(1)}px rgba(20,10,8,${(0.5 - 0.12 * k).toFixed(3)}))` : 'none'; };   // the shadow of a loose page
{ const g = ink('thA')(); thread(g, [[540, -40], [540, 336]], 13); knot(g, 540, 330, 15); }
live('A', (t) => {
  const kick = tears.reduce((v, u) => v + 0.22 * ring(t - u, 2.1, 3.2), 0), a = 1.9 * Math.exp(-0.75 * t) * Math.cos(2 * Math.PI * 0.55 * t + 0.35) + kick; css($('#hang'), {transform: `rotate(${a.toFixed(3)}deg)`});
  [18, 19, 20].forEach((d, i) => { const q = part(t, tears[i], 0.62), e = $('#ka' + d); css(e, q >= 1 ? {visibility: 'hidden'} : q > 0 ? {visibility: 'inherit', filter: lift(q * 2.2), transformOrigin: i % 2 ? '8% 19%' : '94% 19%', transform: `translate(${((i % 2 ? 1 : -1) * 260 * q).toFixed(1)}px,${(2700 * q * q).toFixed(1)}px) rotate(${((i % 2 ? 1 : -1) * 58 * q ** 1.2).toFixed(2)}deg)`} : {visibility: 'inherit', filter: 'none', transform: 'none'}); });
}, 0.1);
s(0, 'boom', 0.8); tears.forEach((t, i) => s(t, 'tear', 0.8 + i * 0.15)); s(0.9, 'hit', 1); s(1.2, 'stamp', 0.9); s(1.2, 'hit', 0.8);

/* ---------- B: three knots ---------- */
const KX = 905, KY = [770, 1040, 1310], shut = KY.map((_, i) => 0.95 + i * 0.45), drawB = ink('thB');
live('B', (t) => {
  const g = drawB(), wob = (y) => shut.reduce((v, u) => v + 9 * ring(t - u, 7, 6), 0) * Math.sin(Math.PI * clamp((y - 330) / 1600)), seg = [[]]; let y0 = 440;
  for (let y = -60; y < y0; y += 12) { const q = part(y, 100, 340); seg[0].push([mix(540, KX, q * q * (3 - 2 * q)) + wob(y), y]); }   // it bends below the header
  KY.forEach((cy, i) => { const e = both(part(t, shut[i] - 0.36, 0.42)), r = mix(66 + 5 * Math.sin(t * 2.4 + i), 5, e), d = r * 0.4; for (let y = y0; y < cy - d; y += 12) seg.at(-1).push([KX + wob(y), y]); const loop = (a, b) => Array.from({length: 25}, (_, k) => { const h = a + (b - a) * k / 24; return [KX + wob(cy) + r * (1 - Math.cos(h)), cy + r * Math.sin(h) + d * (h / Math.PI - 1)]; }); seg.at(-1).push(...loop(0, Math.PI)); seg.push(loop(Math.PI, 2 * Math.PI)); y0 = cy + d; });
  for (let y = y0; y < 1990; y += 12) seg.at(-1).push([KX + wob(y), y]);
  seg.forEach((p, i) => thread(g, p, 13, {seed: i + 1})); KY.forEach((cy, i) => { const q = part(t, shut[i] - 0.02, 0.14); if (q > 0) knot(g, KX + wob(cy), cy, 21 * back(q, 2.4)); });
});
s(AT.B + 0.2, 'hit', 0.7); shut.forEach((u, i) => { s(AT.B + u - 0.3, 'rope', 0.8); s(AT.B + u, 'knot', 1); s(AT.B + u, 'hit', 0.9); }); s(AT.C - 0.5, 'riser', 0.7);

/* ---------- C: the car ---------- */
live('C', (t) => {
  const run = 430 * t; css($('#rdt'), {transform: `translateY(${(run * 1.0 % 1920).toFixed(1)}px)`}); css($('#rdw'), {transform: `translateY(${(run - 70).toFixed(1)}px)`});
  const sway = 5 * Math.sin(t * 1.7) + 1.2 * Math.sin(t * 23); css($('#car'), {transform: `translateX(${sway.toFixed(2)}px)`}); css($('#lamp'), {transform: `translateX(${sway.toFixed(2)}px)`});
  const q = part(t, 0.95, 0.95); css($('#drone'), {visibility: q > 0 && q < 1 ? 'inherit' : 'hidden', transform: `translate(${mix(60, -150, q).toFixed(1)}px,${mix(2150, -900, q ** 0.9).toFixed(1)}px) rotate(-5deg) scale(1.25)`});
  css($('#cdim'), {opacity: (0.92 * part(t, 1.35, 0.3)).toFixed(3)}); css($('#cC'), {filter: t > 2.7 ? `brightness(${(1 + 3 * into(part(t, 2.76, 0.24), 3)).toFixed(3)})` : 'none'});
});
s(AT.C, 'boom', 0.9); s(AT.C, 'road', 1); s(AT.C + 0.9, 'drone', 1); s(AT.C + 1.5, 'hit', 1); s(AT.C + 1.8, 'hit', 0.6); s(AT.C + 2.1, 'hit', 0.9); s(AT.C + 1.6, 'riser', 0.8);

/* ---------- D: the strike. Four lamps on the thread, pushed by the blast; they go out one by one ---------- */
const bulb = $$('#Fbulb img'), drawD = ink('lamps'), LAMP = [[888, 342], [655, 236], [424, 370], [192, 288]], goes = [0.3, 0.6, 0.9, 1.2], BZ = 0.64;   // where each cable ends (from the right to the left), and when its light goes
live('D', (t) => {
  const g = drawD(), on = goes.map((u, i) => t < u ? 1 - 0.55 * (rnd(Math.floor(t * 30) + i * 7) < 0.3 && t < 0.24 ? 1 : 0) : t < u + 0.06 ? 1.7 : 0), all = on.reduce((a, b) => a + Math.min(1, b), 0) / 4;
  LAMP.forEach(([x, y], i) => {
    const px = x, py = -240, len = y - py, a = (8.5 * Math.exp(-0.75 * t) * Math.sin(2 * Math.PI * 0.62 * Math.sqrt(560 / len) * (t + 0.16) - i * 0.16)) * Math.PI / 180, ex = px + len * Math.sin(-a), ey = py + len * Math.cos(a), warm = t < goes[i] ? 0 : Math.exp(-(t - goes[i]) / 0.24), seen = 0.30 + 0.70 * Math.max(all, on[i] ? 1 : 0);
    if (on[i]) { const r = g.createRadialGradient(ex, ey + 330, 0, ex, ey + 330, 560), k = 0.17 * on[i]; for (let j = 0; j <= 8; j++) { const q = j / 8; r.addColorStop(q, `rgba(255,244,230,${(k * (1 - q) ** 2.4).toFixed(4)})`); } g.globalCompositeOperation = 'lighter'; g.fillStyle = r; g.fillRect(0, 0, W, H); }
    g.save(); g.translate(ex, ey); g.rotate(a); g.globalCompositeOperation = 'lighter'; const put = (im, k) => { for (; k > 0.003; k -= 1) { g.globalAlpha = Math.min(1, k); g.drawImage(im, -360 * BZ, -112 * BZ, 720 * BZ, 1200 * BZ); } };
    put(bulb[0], seen); put(bulb[1], on[i]); put(bulb[2], warm); g.restore();
    g.globalAlpha = 0.35 + 0.65 * Math.max(all, 0.25); thread(g, [[px, py], [ex, ey + 6]], 11, {dark: true, seed: 20 + i, sh: 0}); g.globalAlpha = 1;
  });
  css($('#dout'), {opacity: part(t, 2.29, 0.1).toFixed(3)});
});
s(AT.D, 'strike', 1.2); s(AT.D, 'impact', 1); s(AT.D, 'hum', 1); goes.forEach((u, i) => { s(AT.D + u, 'bulb', 0.9 + 0.1 * i); s(AT.D + u, 'hit', 0.55 + 0.15 * i); }); s(AT.D + 1.24, 'out', 1.1);

/* ---------- E: four seats, one lamp each ---------- */
const lampAt = [['one', 1.2], ['two', 3], ['three', 3.15], ['all', 3.3]], seat = Object.fromEntries(['dark', 'one', 'two', 'three', 'all', 'grey'].map((k) => [k, $('#se_' + k)]));
live('E', (t) => {
  let n = 'dark'; for (const [k, u] of lampAt) if (t >= u && !(t > u + 0.034 && t < u + 0.075)) n = k; if (t >= 7.06) n = 'dark';
  for (const k in seat) css(seat[k], {visibility: k === n || (k === 'grey' && t > 5.7 && t < 7.06) ? 'inherit' : 'hidden'}); css(seat.grey, {opacity: part(t, 5.75, 0.3).toFixed(3)});
  css($('#sE'), {filter: t < 0.3 ? `brightness(${part(t, 0, 0.3).toFixed(3)})` : 'none'});
});
s(AT.E + 0.3, 'hit', 0.8); lampAt.forEach(([, u], i) => { s(AT.E + u, 'lamp', i ? 0.9 : 1.2); }); s(AT.E + 1.2, 'hit', 1); s(AT.E + 3, 'hit', 1); s(AT.E + 4.8, 'hit', 0.6); s(AT.E + 5.65, 'hit', 1); s(AT.E + 5.75, 'paper-slide', 0.7); s(AT.E + 7.06, 'lamp', 1.2);

/* ---------- F: the thread asks, then draws a line under the answer ---------- */
const ask = pathPts('M786 812C772 560 322 540 300 822C284 1040 540 1030 540 1300', 150), drawF = ink('thF'), LY = 1128;
live('F', (t) => {
  const g = drawF(), q = both(part(t, 1.14, 0.34)), v = t - 1.46, n = ask.length - 1;
  if (q <= 0) thread(g, upTo(ask, out(part(t, 0.05, 0.62), 2.2)), 30, {dark: true}); else thread(g, ask.map(([x, y], i) => { const u = i / n; return [mix(x, mix(1180, -100, u), q), mix(y, LY, q) + 30 * ring(v, 5.5, 4.6) * Math.sin(Math.PI * u) + 9 * ring(v, 13, 6) * Math.sin(3 * Math.PI * u)]; }), mix(30, 14, q), {dark: true, shift: 260 * q});
  const d = back(part(t, 0.6, 0.2), 2.2); if (t > 0.6) knot(g, 540, mix(1445, LY + 30 * ring(v, 5.5, 4.6), q), mix(38, 21, q) * d, {dark: true});
});
s(AT.F, 'boom', 0.8); s(AT.F + 0.05, 'rope', 1); s(AT.F + 0.22, 'hit', 0.9); s(AT.F + 0.62, 'pop', 1); s(AT.F + 1.2, 'rope', 1); s(AT.F + 1.46, 'twang', 1); s(AT.F + 1.5, 'hit', 1.1); s(AT.F + 1.5, 'stamp', 1);

/* ---------- G: no comment ---------- */
const OFF = 1.2;
live('G', (t) => { const on = t < OFF && !(t > 0.03 && t < 0.08); css($('#lec0'), {opacity: on ? '0' : '1'}); css($('#cone'), {opacity: on ? '0.55' : '0'}); });
s(AT.G, 'lamp', 1.2); s(AT.G + 0.45, 'hit', 0.9); s(AT.G + OFF, 'lamp', 1.4);

/* ---------- H: the statement ---------- */
live('H', (t) => { const q = part(t, 0.02, 0.5); css($('#mics'), {transform: `translateY(${(980 * (1 - back(q, 0.9))).toFixed(1)}px) rotate(${(2.5 * (1 - out(q))).toFixed(2)}deg)`, transformOrigin: '50% 100%'}); });
s(AT.H, 'boom', 1); s(AT.H, 'paper-slide', 1); s(AT.H + 0.06, 'whoosh', 0.7); s(AT.H + 0.42, 'hit', 1.1); s(AT.H + 0.42, 'stamp', 0.8);

/* ---------- I: mediation hangs by a thread, and the thread breaks ---------- */
const SNAP = 1.8, TY = 685, drawI = ink('thI'), FALL = 0.43, HX = [865, 268];
live('I', (t) => {
  const g = drawI(), a = t - SNAP, hang = part(t, 0.72, 0.3), word = $('#fall'), pull = 26 * out(hang), fray = part(t, SNAP - 0.5, 0.5);
  if (a < 0) {
    const shake = 7 * ring(t - 0.75, 3.4, 3) + 3.2 * fray * Math.sin(t * 92), at = (x) => TY + pull * (x < HX[1] ? x / HX[1] : x > HX[0] ? (W - x) / (W - HX[0]) : 1) + shake * Math.sin(Math.PI * clamp(x / W)) * (0.4 + 0.6 * hang), pts = Array.from({length: 61}, (_, i) => { const x = 1130 - i * 20; return [x, at(x)]; });
    HX.forEach((x, i) => { if (hang > 0.02) thread(g, [[x, at(x)], [x, at(x) + 106 * hang]], 9, {seed: 5 + i}); }); thread(g, pts, 14); HX.forEach((x) => { if (hang > 0.3) knot(g, x, at(x), 17); });
    if (fray > 0) { g.strokeStyle = '#d2242b'; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < 16 * fray; i++) { const x = 560 + (rnd(i) - 0.5) * 60, y = at(x), k = rnd(i + 40) < 0.5 ? 1 : -1; g.moveTo(x, y + k * 4); g.quadraticCurveTo(x + k * 9, y + k * 16, x + (rnd(i + 9) - 0.5) * 60, y + k * (14 + 26 * rnd(i + 70))); } g.stroke(); }
    css(word, {transform: `translateY(${(pull - 26 + shake * 0.8).toFixed(2)}px) rotate(${(0.35 * ring(t - 0.75, 1.7, 2)).toFixed(3)}deg)`});
  } else {
    // the loose ends swing down at both sides
    for (const k of [0, 1]) { const L = 560, sw = 1.42 * (1 - Math.exp(-3.4 * a) * Math.cos(5.6 * a)), curl = 2.6 * Math.exp(-3.2 * a) * Math.sin(9 * a + 0.4), pts = []; let x = k ? W + 60 : -60, y = TY, d = k ? -1 : 1; for (let i = 0; i <= 56; i++) { pts.push([x, y]); const h = sw + curl * (i / 56) ** 2 - 0.22 * (1 - i / 56); x += d * Math.cos(h) * L / 56; y += Math.sin(h) * L / 56; } thread(g, pts, 14, {seed: 2 + k}); }
    const q = clamp(a / FALL), drop = 440 * q * q, land = a - FALL, rot = -7.5 * q ** 1.6, hop = land > 0 && land < 0.2 ? -26 * Math.sin(Math.PI * land / 0.2) : 0; css(word, {transform: `translate(${(-14 * q).toFixed(1)}px,${(drop + hop).toFixed(1)}px) rotate(${(rot + (land > 0 ? 1.6 * ring(land, 4.5, 7) : 0)).toFixed(2)}deg)`});
  }
});
s(AT.I + 0.2, 'hit', 0.5); s(AT.I + 0.72, 'hit', 0.9); s(AT.I + 0.74, 'twang', 0.6); s(AT.I + SNAP - 0.5, 'strain', 1); s(AT.I + SNAP, 'snap', 1.3); s(AT.I + SNAP + FALL, 'impact', 0.8); s(AT.I + SNAP + FALL, 'thud', 1.2); s(AT.I + 2.48, 'hit', 0.6);

/* ---------- J: the door ---------- */
const doorF = film('door', 'Fdoor');
live('J', (t) => { doorF((t - 0.45) * 30); css($('#jwhite'), {opacity: into(part(t, 2.5, 0.5), 3).toFixed(3)}); });
s(AT.J + 0.1, 'hit', 0.5); s(AT.J + 0.45, 'creak', 1); s(AT.J + 0.62, 'hit', 0.6); s(AT.J + 0.9, 'shine', 0.9); s(AT.J + 2.4, 'riser', 0.7);

/* ---------- K: twelve years, twelve knots; the thread grows until all is red ---------- */
const drawK = ink('thK'), YR = Array.from({length: 12}, (_, i) => 1.1 + i * 0.085);
live('K', (t) => {
  css($('#k12'), {opacity: out(part(t, 0.3, 0.3), 2).toFixed(3), filter: t < 0.6 ? `blur(${(26 * (1 - out(part(t, 0.3, 0.3), 2))).toFixed(1)}px)` : 'none', transform: `scale(${mix(1.1, 1, out(part(t, 0.3, 0.6), 3)).toFixed(4)})`, backgroundPosition: `${mix(18, 62, part(t, 0, 3)).toFixed(2)}% 50%`});
  const g = drawK(), q = out(part(t, 0.7, 0.5), 2), fat = into(part(t, 2.42, 0.56), 5), w = mix(13, 3300, fat); if (q > 0) thread(g, [[1130, 1368], [mix(1130, -50, q), 1368]], w, {sh: w < 60 ? 1 : 0});
  if (w < 200) YR.forEach((u, i) => { const k = back(part(t, u, 0.14), 2.4); if (t > u) knot(g, 1005 - i * 84.5, 1368, 19 * k); });
  css($('#kred'), {opacity: part(t, 2.9, 0.09).toFixed(3)});
});
s(AT.K, 'boom', 0.7); s(AT.K + 0.32, 'hit', 1); s(AT.K + 0.7, 'rope', 0.7); YR.forEach((u, i) => s(AT.K + u, 'tick', 0.9 + 0.03 * i)); s(AT.K + 1.15, 'hit', 0.7); s(AT.K + 2.3, 'swell', 1);

/* ---------- L: why now; the days fly back ---------- */
const backAt = [21, 20, 19, 18, 17, 16].map((d, i) => [d - 1, 0.95 + i * 0.13]);
live('L', (t) => {
  const q = part(t, 0.4, 0.42); css($('#kl'), {transform: `translateY(${(1250 * (1 - back(q, 0.8))).toFixed(1)}px) scale(.62) rotate(${(4 * (1 - out(q)) + 0.5 * ring(t - 1.75, 3, 5)).toFixed(2)}deg)`});
  css($('#kl21'), {zIndex: 1}); backAt.forEach(([d, u], i) => { const e = $('#kl' + d), a = 1 - part(t, u, 0.2), k = i % 2 ? 1 : -1; css(e, {zIndex: 2 + i, filter: lift(a * 1.4), visibility: t >= u ? 'inherit' : 'hidden', transformOrigin: k > 0 ? '8% 19%' : '94% 19%', transform: a > 0 ? `translate(${(k * 300 * a).toFixed(1)}px,${(1500 * a * a).toFixed(1)}px) rotate(${(k * 46 * a).toFixed(2)}deg)` : 'none'}); });
});
s(AT.L, 'boom', 1); s(AT.L + 0.22, 'hit', 1); s(AT.L + 0.45, 'hit', 1); s(AT.L + 0.5, 'whoosh', 0.7); s(AT.L + 0.9, 'rewind', 1); backAt.forEach(([, u]) => s(AT.L + u + 0.18, 'paper-flick', 0.9)); s(AT.L + 1.8, 'stamp', 1.1); s(AT.L + 1.8, 'hit', 0.8);

/* ---------- M: three brigades turn to dust ---------- */
const drawM = ink('dust'), CELL = 4, NW = 470, NH = 260, goAt = [1.35, 1.75, 2.15];
let brig = null; const makeBrig = () => [45, 46, 47].map((n, k) => {
  const c = document.createElement('canvas'); c.width = NW; c.height = NH; const g = c.getContext('2d', {willReadFrequently: true}); g.font = '1000 296px Cairo'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(String(n), NW / 2, 222); const px = g.getImageData(0, 0, NW, NH).data, dots = [];
  for (let y = 0; y < NH; y += CELL) for (let x = 0; x < NW; x += CELL) if (px[((y + 2) * NW + x + 2) * 4 + 3] > 6) { const i = y * 7 + x + k * 999; dots.push([x, y, 0.42 * x / NW + 0.16 * rnd(i) + 0.05 * Math.sin(y / 17), rnd(i + 1), rnd(i + 2), rnd(i + 3)]); }
  const [full, w] = [0, 1].map(() => { const e = document.createElement('canvas'), h = e.getContext('2d'); e.width = Math.round(NW * RES); e.height = Math.round(NH * RES); h.setTransform(RES, 0, 0, RES, 0, 0); return e; }), f = full.getContext('2d'); f.font = g.font; f.textAlign = 'center'; f.fillStyle = '#fff'; f.fillText(String(n), NW / 2, 222); return {c: full, dots, w, g: w.getContext('2d')}; });
live('M', (t) => {
  brig ??= makeBrig(); const dg = drawM();
  brig.forEach((b, i) => {
    const inn = out(part(t, 0.78 + i * 0.1, 0.26), 2), a = t - goAt[i], X0 = 195, Y0 = 935 + i * 250 - 222; if (inn <= 0) return;
    b.g.globalCompositeOperation = 'source-over'; b.g.clearRect(0, 0, NW, NH); b.g.drawImage(b.c, 0, 0, NW, NH); if (a > 0) for (const p of b.dots) if (a > p[2]) b.g.clearRect(p[0] - 2, p[1] - 2, CELL + 4, CELL + 4);
    if (a < 0.62) { dg.save(); dg.globalAlpha = inn; dg.shadowColor = 'rgba(255,255,255,.28)'; dg.shadowBlur = 34 * RES; if (inn < 1) dg.filter = `blur(${((1 - inn) * 26 * RES).toFixed(1)}px)`; dg.drawImage(b.w, X0, Y0, NW, NH); dg.restore(); }
    if (a > 0) for (const p of b.dots) { const u = (a - p[2]) / (0.55 + 0.5 * p[3]); if (u <= 0 || u >= 1) continue; const e = 1 - (1 - u) ** 1.7, x = X0 + p[0] + e * (120 + 420 * p[4]) + 14 * Math.sin(u * 7 + p[5] * 6), y = Y0 + p[1] - e * (150 * p[5] - 20) + 60 * u * u, z = CELL * (1.15 - 0.8 * u), hot = clamp(1.25 - u * 1.4); dg.globalAlpha = (1 - u) ** 1.3; dg.fillStyle = u < 0.1 ? '#fff' : hot > 0.4 ? '#e3272e' : '#8f1015'; dg.fillRect(x, y, z, z); }
    dg.globalAlpha = 1; css($('#mb' + i), {opacity: (1 - 0.72 * part(t, goAt[i] + 0.3, 0.4)).toFixed(3)});
  });
});
s(AT.M + 0.1, 'hit', 0.5); s(AT.M + 0.4, 'hit', 1); [0, 1, 2].forEach((i) => { s(AT.M + 0.78 + i * 0.1, 'tick', 1); s(AT.M + goAt[i], 'dust', 1); s(AT.M + goAt[i], 'hit', 0.8); });

/* ---------- N: the tank, then a long pan to the visit ---------- */
live('N', (t, T) => {
  css($('#panN'), {transform: `translateX(${panAt(T)[0].toFixed(1)}px)`}); css($('#band'), {transform: `translateX(${(-1250 * (1 - out(part(t, 0.02, 0.6), 4))).toFixed(1)}px)`});
  const a = part(t, 0.06, 0.8); css($('#tank'), {transform: `translate(${(-1500 * (1 - out(a, 4)) + 34 * t).toFixed(1)}px,${(1.3 * Math.sin(t * 61)).toFixed(2)}px)`});
  const u = t - PAN; css($('#visit'), {transformOrigin: '50% 100%', transform: `translateX(${(-420 * (1 - out(part(u, -0.2, 0.7), 3))).toFixed(1)}px) scale(${(1 + 0.012 * Math.max(0, u)).toFixed(4)})`});
}, 0.35, 0.05);
s(AT.N, 'boom', 0.8); s(AT.N + 0.05, 'rumble', 1.2); s(AT.N + 0.42, 'hit', 1); s(AT.N + 0.42, 'stamp', 1); s(AT.N + 0.72, 'hit', 0.6); s(AT.N + PAN - 0.3, 'whoosh', 1.2); s(AT.N + PAN + 0.1, 'hit', 1); s(AT.N + PAN + 0.1, 'stamp', 0.9); s(AT.N + PAN + 0.8, 'hit', 0.6);

/* ---------- Q: the word "response" echoes away ---------- */
const drawQ = ink('echo');
live('Q', (t) => {
  const g = drawQ(), a = part(t, 0.6, 0.26), go = out(part(t, 0.66, 1.1), 4), beat = 0.5 + 0.5 * Math.cos(2 * Math.PI * (t - 0.6) / 0.6); if (a <= 0) return; g.textAlign = 'center';
  for (let i = 9; i >= 0; i--) { const k = i * go, z = 0.885 ** k, y = 1130 - 104 * (1 - 0.885 ** k) / 0.115 * 0.62, c = i ? [Math.round(150 * 0.72 ** i + 14), Math.round(12 * 0.7 ** i + 3), Math.round(16 * 0.7 ** i + 4)] : [205, 24, 31]; if (i && go <= 0) continue; g.save(); g.globalAlpha = out(a, 2); const bl = (i ? i * 0.55 : 0) + (1 - out(a, 2)) * 40; if (bl > 0.4) g.filter = `blur(${(bl * RES).toFixed(1)}px)`; g.translate(540, y); g.scale(z * (1 + (i ? 0 : 0.012 * beat)), z * (1 + (i ? 0 : 0.012 * beat))); g.font = '1000 720px Cairo'; g.fillStyle = `rgb(${c})`; g.fillText('رد', 0, 0); g.restore(); }
});
s(AT.Q, 'hit', 0.7); s(AT.Q, 'boom', 0.8); s(AT.Q + 0.6, 'impact', 1); s(AT.Q + 0.6, 'hit', 1); [1, 2, 3].forEach((i) => s(AT.Q + 0.6 + i * 0.3, 'hit', 0.6 / i));

/* ---------- R: the thread draws the border ---------- */
const MZ = 0.62, MX = 540 - 500 * MZ, MY = 768, border = pathPts(MAP.d, 420).map(([x, y]) => [MX + x * MZ, MY + y * MZ]), city = [MX + MAP.pts.baghdad[0] * MZ, MY + MAP.pts.baghdad[1] * MZ], drawR = ink('thR'), iraq = new Path2D(MAP.d);
live('R', (t) => {
  const g = drawR(), q = both(part(t, 0.12, 1.25) * 0.5 + 0.25) * 1 , e = clamp((q - 0.03125) / 0.9375), full = part(t, 1.38, 0.35); g.save(); g.translate(MX, MY); g.scale(MZ, MZ); g.fillStyle = `rgba(20,19,19,${(0.10 * out(full)).toFixed(3)})`; g.fill(iraq); g.restore();
  if (e > 0) thread(g, upTo(border, e), 10); if (t > 1.38) { const z = 1 + 0.5 * (1 - out(full)); knot(g, border[0][0], border[0][1], 13 * back(part(t, 1.38, 0.2), 2.4)); knot(g, city[0], city[1], 19 * back(part(t, 1.38, 0.2), 2.4)); }
  if (full > 0 && t < 2.6) for (const u of [0, 0.35]) { const r = part(t, 1.4 + u, 0.8); if (r > 0 && r < 1) { g.strokeStyle = `rgba(200,22,29,${(0.8 * (1 - r)).toFixed(3)})`; g.lineWidth = 5; g.beginPath(); g.arc(city[0], city[1], 20 + 120 * out(r), 0, 7); g.stroke(); } }
});
s(AT.R + 0.1, 'hit', 0.8); s(AT.R + 0.12, 'rope', 1); s(AT.R + 0.65, 'hit', 1); s(AT.R + 0.65, 'stamp', 0.8); s(AT.R + 1.38, 'knot', 1.1); s(AT.R + 1.38, 'hit', 0.8);

/* ---------- S and U: a coincidence, or a message? ---------- */
const diceF = film('dice', 'Fdice'); live('S', (t) => diceF(Math.max(0, t) * 30)); s(AT.S, 'hit', 1); s(AT.S, 'boom', 0.7); [0.05, 0.32, 0.58, 0.95, 1.3].forEach((u, i) => s(AT.S + u, 'dice', 1 - i * 0.12));
live('U', (t) => { css($('#sU'), {filter: t < 0.12 ? `brightness(${(1.9 - 0.9 * part(t, 0, 0.12)).toFixed(3)})` : 'none'}); }); s(AT.U, 'thud', 1.4); s(AT.U, 'impact', 0.8); s(AT.U + 0.3, 'hit', 1); s(AT.U + 1.7, 'riser', 0.8);

/* ---------- V: write to me ---------- */
const bub = pathPts('M860 440H220Q100 440 100 560V1040Q100 1160 220 1160H700L800 1262V1160H860Q980 1160 980 1040V560Q980 440 860 440', 260), drawV = ink('thV');
live('V', (t) => { const g = drawV(), q = part(t, 0.1, 1.0), e = q < 0.5 ? 2 * q * q : 1 - (2 - 2 * q) ** 2 / 2; if (e > 0) thread(g, upTo(bub, e), 15, {tone: 'ivory'}); if (t > 1.08) knot(g, bub[0][0], bub[0][1], 21 * back(part(t, 1.08, 0.2), 2.4), {tone: 'ivory'}); });
s(AT.V, 'boom', 1); s(AT.V, 'hit', 0.8); s(AT.V + 0.12, 'rope', 1); s(AT.V + 0.45, 'hit', 1); s(AT.V + 0.75, 'hit', 0.7); s(AT.V + 1.08, 'knot', 1); s(AT.V + 1.2, 'pop', 1);

const clock = {t: 0}, paint = () => P.forEach((f) => f(clock.t)), tl = gsap.timeline({paused: true});
tl.fromTo(clock, {t: 0}, {t: DUR, duration: DUR, ease: 'none', immediateRender: true, onUpdate: paint}, 0); paint();
document.fonts?.ready.then(() => { brig = null; paint(); });
window.__timelines['main'] = tl;
