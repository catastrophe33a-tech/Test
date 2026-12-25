// "شمعة أنتَ": a paper collage driven by the voice and the music. draw(t) is a pure function of time.
const W = 1080, H = 1920, TAU = Math.PI * 2;
const cv = document.getElementById('c'), g = cv.getContext('2d');
const C = { night: '#1A1C30', ink: '#12131F', blue: '#23436F', red: '#C2372B', deep: '#7C2226', orange: '#E27A2C', ochre: '#EDB043', cream: '#F1E6CC', edge: '#F7F1E3', pencil: '#23222B' };
const load = (f) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'assets/' + f; });
const [meta, au] = await Promise.all(['meta', 'audio'].map((f) => fetch(`assets/${f}.json`).then((r) => r.json())));
const I = {}; await Promise.all(Object.keys(meta).map(async (k) => { I[k] = await load(k + (k.startsWith('ink_') ? '.png' : '.webp')); })); const paper = await load('paper.jpg');
export const DUR = au.dur;

// ---- helpers
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, p) => a + (b - a) * p;
const P = (t, a, d) => cl((t - a) / d);
const io = (p) => p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2, out = (p) => 1 - (1 - p) ** 3;
const back = (p, s = 1.7) => 1 + (s + 1) * (p - 1) ** 3 + s * (p - 1) ** 2;
const at = (arr, t) => { const i = cl(t * 30, 0, arr.length - 1.001), k = Math.floor(i); return mix(arr[k], arr[k + 1], i - k); };
const env = (t) => at(au.env, t), kick = (t) => at(au.kick, t);
const h = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const step = (t) => Math.floor(t * 12); // hand-made jitter runs at 12 poses a second
const mk = (w, hh) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(hh); return [c, c.getContext('2d')]; };
const torn = (c, w, hh, amp, seed, x = 0, y = 0) => {
  let n = 0; const j = () => h(seed, n++) * amp, st = 13; c.beginPath();
  for (let i = 0; i < w; i += st) c.lineTo(x + i, y + j()); for (let i = 0; i < hh; i += st) c.lineTo(x + w - j(), y + i);
  for (let i = w; i > 0; i -= st) c.lineTo(x + i, y + hh - j()); for (let i = hh; i > 0; i -= st) c.lineTo(x + j(), y + i); c.closePath(); };
const texture = (c, x, y, w, hh, a = 1) => { c.save(); c.globalCompositeOperation = 'multiply'; c.globalAlpha = a; c.drawImage(paper, 0, 0, Math.min(1180, w), Math.min(2020, hh), x, y, w, hh); c.restore(); };
const shadow = (c, b = 16, dy = 12, a = .4) => { c.shadowColor = `rgba(8,6,14,${a})`; c.shadowBlur = b; c.shadowOffsetY = dy; };

// ---- prepared pieces
// a handwritten word on its own torn scrap; w = ink width on screen
const scrap = (name, w, bg, ink, seed, ruled = false) => {
  const im = I['ink_' + name], hh = w * im.height / im.width, px = 34, py = 26, m = 30, [c, x] = mk(w + 2 * (px + m), hh + 2 * (py + m)), bw = w + 2 * px, bh = hh + 2 * py;
  x.save(); shadow(x); x.fillStyle = C.edge; torn(x, bw, bh, 9, seed, m, m); x.fill(); x.restore();
  x.save(); torn(x, bw - 9, bh - 9, 8, seed + 9, m + 4.5, m + 4.5); x.clip(); x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
  if (ruled) { x.strokeStyle = 'rgba(60,70,110,.35)'; x.lineWidth = 2; for (let y = m + 24; y < c.height; y += 46) { x.beginPath(); x.moveTo(0, y); x.lineTo(c.width, y + 3); x.stroke(); } }
  texture(x, 0, 0, c.width, c.height); x.restore();
  const [k, z] = mk(w, hh); z.drawImage(im, 0, 0, w, hh); z.globalCompositeOperation = 'source-in'; z.fillStyle = ink; z.fillRect(0, 0, w, hh); x.drawImage(k, px + m, py + m); return c; };
const disc = (r, col, seed) => { const m = 34, [c, x] = mk(2 * (r + m), 2 * (r + m)); const path = (rr, s) => { x.beginPath(); for (let i = 0; i < 150; i++) { const a = i / 150 * TAU, q = rr - h(s, i) * 9; x.lineTo(r + m + Math.cos(a) * q, r + m + Math.sin(a) * q); } x.closePath(); };
  x.save(); shadow(x, 20, 10, .35); x.fillStyle = C.edge; path(r, seed); x.fill(); x.restore(); x.save(); path(r - 7, seed + 3); x.clip(); x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); texture(x, 0, 0, c.width, c.height); x.restore(); return c; };
const slab = (w, hh, col, seed, ruled) => { const m = 30, [c, x] = mk(w + 2 * m, hh + 2 * m); x.save(); shadow(x, 18, 10, .35); x.fillStyle = C.edge; torn(x, w, hh, 16, seed, m, m); x.fill(); x.restore(); x.save(); torn(x, w - 12, hh - 12, 14, seed + 5, m + 6, m + 6); x.clip(); x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
  if (ruled) { x.strokeStyle = 'rgba(50,60,100,.4)'; x.lineWidth = 2; for (let y = m + 40; y < c.height; y += 44) { x.beginPath(); x.moveTo(0, y); x.lineTo(c.width, y); x.stroke(); } } texture(x, 0, 0, c.width, c.height); x.restore(); return c; };
const ground = (fn) => { const [c, x] = mk(W + 120, H + 120); fn(x, c.width, c.height); texture(x, 0, 0, c.width, c.height); return c; };
const flat = (col) => ground((x, w, hh) => { x.fillStyle = col; x.fillRect(0, 0, w, hh); });
const star = (r) => { const [c, x] = mk(2 * r + 40, 2 * r + 40), p = (R) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - TAU / 4, q = i % 2 ? R * .45 : R; x.lineTo(r + 20 + Math.cos(a) * q, r + 20 + Math.sin(a) * q); } x.closePath(); }; x.save(); shadow(x, 8, 6); x.fillStyle = C.edge; p(r); x.fill(); x.restore(); x.fillStyle = C.ochre; p(r * .8); x.fill(); return c; };

const G = { night: flat(C.night), blue: flat(C.blue), red: flat(C.red), ochre: flat('#DD9A35'), cream: flat('#DCCBA6') };
const D = { a: disc(800, C.deep, 1), b: disc(620, C.red, 2), c: disc(450, C.orange, 3), d: disc(290, C.ochre, 4), ink: disc(372, C.ink, 5), half: disc(430, C.red, 8), blue: disc(400, C.blue, 9) };
const ST = [star(46), star(34), star(56)];
const hills = [slab(1300, 700, '#16223C', 21), slab(1300, 560, C.ink, 22)];
const bits = { r1: slab(430, 300, C.cream, 31, true), r2: slab(360, 420, C.cream, 32, true), o: slab(420, 260, C.ochre, 33), b: slab(420, 380, C.blue, 34), d: slab(1240, 420, C.deep, 35) };
const rays = (() => { const R = 1500, [c, x] = mk(2 * R, 2 * R); x.fillStyle = '#A62A26'; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; x.beginPath(); x.moveTo(R, R); x.arc(R, R, R, a, a + TAU / 28); x.fill(); } return c; })();
const [pageC] = (() => { const [c, x] = mk(860, 1420), m = 30; x.save(); shadow(x, 34, 20, .5); x.fillStyle = '#EFE5C9'; x.fillRect(m, m, 800, 1350); x.restore(); x.strokeStyle = 'rgba(40,40,60,.55)'; x.lineWidth = 2; for (let y = 112; y < 1360; y += 54) { x.beginPath(); x.moveTo(m + 50, y); x.lineTo(m + 725, y); x.stroke(); } x.strokeRect(m + 50, 58, 675, 1296); texture(x, m, m, 800, 1350, .9);
  for (const y of [150, 330, 510, 890, 1070, 1250]) { x.fillStyle = C.ink; x.beginPath(); x.arc(m + 764, y, 17, 0, TAU); x.fill(); } return [c]; })();

// ---- drawing
const put = (im, x, y, s = 1, r = 0, sx = 1, a = 1) => { if (a <= 0 || s <= 0) return; g.save(); g.globalAlpha *= a; g.translate(x, y); g.rotate(r); g.scale(s * sx, s); g.drawImage(im, -im.width / 2, -im.height / 2); g.restore(); };
const jit = (id, t, a = 2) => [(h(id, step(t)) - .5) * a * 2, (h(id + 50, step(t)) - .5) * a * 2, (h(id + 99, step(t)) - .5) * .014];
// sticker by art width
const S = (n, x, y, w, t, o = {}) => { const [jx, jy, jr] = jit(n.length * 7 + n.charCodeAt(0), t); const im = I[n]; put(im, x + jx, y + jy, w / (im.width - 2 * meta[n][2]) * (o.s ?? 1), (o.r || 0) + jr, o.sx ?? 1, o.a ?? 1); };
const cache = {};
const word = (n, t0, t, x, y, w, rot, bg = C.cream, ink = C.pencil, off = 99) => { const c = cache[n] ||= scrap(n, w, bg, ink, n.length * 13 + n.charCodeAt(1), bg === C.cream); if (t < t0 - .06 || t > off + .3) return; const fall = P(t, off, .3) ** 2; const p = P(t, t0 - .06, .2), i = Object.keys(meta).indexOf('ink_' + n), [jx, jy, jr] = jit(i, t, 1.6);
  put(c, x + jx, y + jy - kick(t) * 7 + fall * 1100, mix(1.75, 1, back(p, 2.2)) * (1 + .035 * kick(t)), rot + jr + (1 - out(p)) * .22 + fall * .5, 1, cl(p * 4)); };
// a flame of stacked paper layers; its height follows the sound
const flame = (x, y, hh, t, seed = 0, edge = true) => { if (hh < 4) return; const k = step(t) + seed * 31, sway = Math.sin(t * 5.2 + seed) * .10 + (h(k, 1) - .5) * .13; g.save(); g.translate(x, y); g.lineJoin = 'round';
  const L = (s, col, d) => { const H1 = hh * s, w = hh * .25 * s, q = sway * H1 + (h(k, d) - .5) * hh * .05; g.beginPath(); g.moveTo(0, hh * .04); g.bezierCurveTo(-w * 1.5, 0, -w * 1.25, -H1 * .45, q * .6 - w * .15, -H1 * .72); g.quadraticCurveTo(q - w * .1, -H1 * .85, q * 1.25, -H1); g.bezierCurveTo(q + w * .35, -H1 * .7, w * 1.5, -H1 * .42, w * 1.15, -H1 * .16); g.quadraticCurveTo(w * .8, hh * .04, 0, hh * .04); g.fillStyle = col; };
  if (edge) { g.save(); shadow(g, 18, 8, .35); L(1, C.edge, 2); g.strokeStyle = C.edge; g.lineWidth = Math.min(14, hh * .07); g.stroke(); g.restore(); } L(1, C.red, 2); g.fill(); L(.8, C.orange, 3); g.fill(); L(.58, C.ochre, 4); g.fill(); L(.32, '#FFF3CF', 5); g.fill(); g.restore(); };
const glow = (x, y, r, a) => { g.save(); g.globalCompositeOperation = 'screen'; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,190,90,${a})`); q.addColorStop(.4, `rgba(240,120,40,${a * .4})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); };
const embers = (x, y, t, n, spread, rise, a = 1, seed = 0) => { for (let i = 0; i < n; i++) { const life = 1.4 + h(i, seed + 1) * 1.6, p = ((t + h(i, seed + 2) * life) % life) / life, s = 5 + h(i, seed + 3) * 11; g.save(); g.globalAlpha = a * Math.sin(p * Math.PI); g.translate(x + (h(i, seed + 4) - .5) * spread * (.3 + p) + Math.sin(t * 3 + i) * 22, y - p * rise); g.rotate(t * 3 + i); g.fillStyle = [C.ochre, C.orange, C.edge, C.red][i % 4]; g.fillRect(-s / 2, -s / 2, s, s * .7); g.restore(); } };
const moth = (n, x, y, w, r, t) => S(n, x, y, w, t, { r, sx: .62 + .38 * Math.abs(Math.sin(t * 11 + w)) });
// candle: x of the wick, y of the foot, height of candle + holder. returns the wick point
const CM = meta.candle, cW = CM[0] - 2 * CM[2], cH = CM[1] - 2 * CM[2], WX = .575;
const candle = (x, foot, hh, t, r = 0) => { const s = hh / cH; put(I.candle, x + (0.5 - WX) * cW * s, foot - hh / 2, s, r); return [x, foot - hh * .985]; };
const bg = (im, t, z = 0) => g.drawImage(im, -60 + Math.sin(t * .4) * 12, -60 - z);
const halo = (x, y, t, t0, k = 1) => ['a', 'b', 'c', 'd'].forEach((n, i) => { const p = P(t, t0 + i * .07, .5); if (p > 0) put(D[n], x, y, back(p, 1.3) * k * (1 + (.03 + .022 * i) * env(t) + .03 * kick(t)), i + t * (i % 2 ? .1 : -.08)); });

// ---- scenes. words land on the recording (vocal time + 0.59 s)
const s1 = (t) => {
  const T = 1.39, lit = P(t, T, .25), up = back(P(t, -.12, .6), 1.1); bg(G.night, t);
  put(bits.b, 130, 330, 1, -.12); put(bits.r2, 960, 1560, 1, .14 + Math.sin(t * 2) * .01); put(bits.o, 120, 1640, 1, .1);
  for (let i = 0; i < 7; i++) put(ST[i % 3], 90 + h(i, 5) * 900, 160 + h(i, 6) * 640, (.7 + .3 * kick(t)) * (1 - lit), t + i);
  halo(540, 640, t, T);
  const [x, y] = candle(540, 1600 + (1 - up) * 900, 960, t, Math.sin(t * 2.2) * .008);
  if (t < 2.1) { const p = io(P(t, .55, .8)), q = P(t, 1.6, .45), mx = mix(1300, x + 14, p) + q * 700, my = mix(250, y - 30, p) - q * 300; g.save(); g.translate(mx, my); g.rotate(-.75); g.fillStyle = C.edge; g.fillRect(-14, -8, 28, 420); g.fillStyle = '#C99A5B'; g.fillRect(-8, 0, 16, 408); g.fillStyle = C.red; g.beginPath(); g.ellipse(0, 6, 17, 26, 0, 0, TAU); g.fill(); g.restore(); flame(mx, my + 6, 120, t, 3); glow(mx, my, 360, .35); }
  if (lit) { flame(x, y + 26, out(lit) * (210 + 150 * env(t)), t); glow(x, y - 60, 760, .28 + .3 * env(t)); embers(x, y - 60, t, 16, 420, 520, lit); }
  const a = t * 1.7; moth('moth2', mix(-200, x + Math.cos(a) * 330, out(P(t, .3, 1))), y - 80 + Math.sin(a) * 170, 250, Math.sin(a) * .5, t);
  word('shamaa', 1.39, t, 780, 1010, 430, .05); word('anta', 2.03, t, 265, 965, 290, -.07, C.ochre); word('bhayati', 2.27, t, 545, 1340, 640, .025, C.red, C.edge); };

const s2 = (t) => {
  bg(G.blue, t); const u = t - 3.3, r = back(P(t, 3.35, .65), 1); const mx = 420, my = mix(1500, 640, r);
  put(D.blue, mx, my, 1.12 + .05 * env(t)); S('moon', mx, my, 720, t, { r: u * .06, s: 1 + .025 * kick(t) });
  const e = io(P(t, 4.12, .75)); put(D.ink, mix(1500, mx + 105, e), my - 40, 1.0, -u * .2);
  for (let i = 0; i < 6; i++) { const sx = [95, 250, 610, 760, 905, 1010][i], L = [330, 190, 250, 420, 300, 560][i] * back(P(t, 3.4 + i * .1, .5), 1.4), w = Math.sin(t * 3.4 + i) * .09; g.save(); g.translate(sx, -10); g.rotate(w); g.strokeStyle = C.edge; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, L); g.stroke(); g.restore(); put(ST[i % 3], sx - Math.sin(w) * L, L * Math.cos(w), 1 + .25 * kick(t), Math.sin(t * 4 + i) * .3); }
  put(hills[0], 540, 1700 - 60 * out(P(t, 3.5, .5)), 1, -.05); S('owl', 830, mix(1950, 1010, back(P(t, 4.55, .5), 1.2)) - 14 * kick(t), 430, t, { r: Math.sin(t * 5.5) * .05 }); put(hills[1], 540, 1860 - 60 * out(P(t, 3.6, .5)), 1, .04);
  word('wumri', 3.75, t, 690, 395, 470, .05); word('dhulma', 4.22, t, 320, 1035, 460, -.05, C.ink, C.cream); word('layl', 4.87, t, 430, 1345, 640, .03, C.ochre); };

const s3 = (t) => {
  const fear = P(t, 6.75, .7) * (1 - P(t, 7.96, .12)), burst = P(t, 7.96, .3), hx = 540, hy = 800; bg(G.red, t); put(rays, hx, hy, 1, t * (.12 + .5 * burst)); put(D.half, hx, hy, (1.02 + .05 * kick(t)) * (1 - .35 * fear) * (1 + .15 * burst)); put(D.d, hx, hy, (.98 + .1 * env(t)) * (1 - .3 * fear) * (1 + .5 * out(burst)));
  put(bits.r1, 160, 1600, 1, -.1); put(bits.b, 960, 210, 1, .12); put(bits.d, 540, 1850, 1, -.03);
  const beat = .1 * kick(t) + .03 * Math.sin(t * 11), sh = fear * Math.sin(t * 70) * 9, a = P(t, 5.95, .3), fh = out(a) * (250 + 130 * env(t)) * (1 - .8 * fear) + 170 * out(burst);
  flame(hx + 50 + sh, hy - 230, fh, t, 1); if (burst) { flame(hx - 130, hy - 190, fh * .62, t, 5); flame(hx + 200, hy - 180, fh * .66, t, 6); }
  S('heart', hx + sh, mix(-700, hy, back(P(t, 5.5, .45), 1.1)), 560, t, { s: 1 + beat, r: -.04 });
  glow(hx, hy - 300, 700, a * (1 - fear) * (.2 + .3 * env(t)));
  if (a) embers(hx, hy - 260, t, burst ? 40 : 14, burst ? 1100 : 500, 700, 1 - fear, 3);
  if (fear > 0) { const R = mix(1500, 500, io(fear)); g.save(); g.fillStyle = 'rgba(14,13,24,.86)'; g.beginPath(); g.rect(-100, -100, W + 200, H + 200); for (let i = 0; i <= 90; i++) { const q = i / 90 * TAU, z = R - h(i % 90, step(t) >> 1) * 22; g[i ? 'lineTo' : 'moveTo'](hx + Math.cos(q) * z, hy + Math.sin(q) * z); } g.fill('evenodd'); g.restore(); }
  word('shaalat', 5.95, t, 780, 1215, 420, .04, C.cream, C.pencil, 6.72); word('ruhi', 6.51, t, 290, 1300, 420, -.05, C.ochre, C.pencil, 6.95);
  if (t < 8.08) { word('wkhift', 6.8, t, 800, 1190, 360, .04); word('ma', 7.05, t, 500, 1175, 100, -.05); word('ashillak1', 7.27, t, 330, 1425, 480, -.03, C.ink, C.cream); }
  word('ashillak2', 8.0, t, 540, 1300, 800, -.03, C.ochre); };

const s4 = (t) => {
  const burn = io(P(t, 10.85, 1.1)), sw = Math.sin((t - 8.7) * TAU / 1.14) * (.16 + .05 * kick(t)); bg(G.ochre, t); put(D.half, 610, 760, 1.05 + .05 * env(t)); put(bits.r2, 110, 300, 1, -.1); put(bits.b, 985, 1330, 1, .1);
  const gp = io(P(t, 9.86, .45)); S('glass', 215, mix(2300, 830, back(P(t, 8.95, .45), 1.1)), 300, t, { r: -.06 + gp * Math.PI, s: 1 + .03 * kick(t) });
  const drop = back(P(t, 8.75, .5), 1), px = 640, py = -160, L = 860 * drop; g.save(); g.translate(px, py); g.rotate(sw); g.strokeStyle = C.ink; g.lineWidth = 7; g.setLineDash([18, 9]); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, L - 380); g.stroke(); g.setLineDash([]); g.restore();
  g.save(); g.translate(px, py); g.rotate(sw); S('watch', 0, L, 520, t, { s: 1 + .03 * kick(t) }); g.restore();
  for (let i = 0; i < 3; i++) { const a = t * (1.5 + i * .3) + i * 2.1; moth(i % 2 ? 'moth2' : 'moth', mix(1400, 600 + Math.cos(a) * (360 - i * 50), out(P(t, 9.3 + i * .3, .8))), 700 + Math.sin(a * 1.3) * 330, 230 - i * 25, Math.sin(a) * .6, t); }
  word('khaf', 9.19, t, 875, 1150, 230, .06); word('sneen', 9.56, t, 560, 1265, 280, -.03); word('umri1', 9.95, t, 215, 1330, 300, .04, C.red, C.edge);
  if (burn > 0) { const y0 = mix(2100, 1330, burn); g.save(); g.globalAlpha = .5 * burn; g.globalCompositeOperation = 'multiply'; const q = g.createLinearGradient(0, 300, 0, 1500); q.addColorStop(0, '#fff'); q.addColorStop(1, '#7a1c14'); g.fillStyle = q; g.fillRect(-60, -60, W + 120, H + 120); g.restore();
    for (let r = 0; r < 4; r++) for (let i = 0; i < 7 - r; i++) flame((i + .5) * (W + 160) / (7 - r) - 80, y0 + 170 + r * 150, (330 - r * 30 + 170 * h(i, r)) * (.65 + .6 * env(t)), t, i + r * 9); g.fillStyle = C.red; g.fillRect(-60, y0 + 625, W + 120, 900); glow(540, y0 + 100, 1000, .4 * burn * (.5 + env(t))); embers(540, y0, t, 34, 1200, 1100, burn, 7); }
  word('tihtirak', 10.95, t, 735, 315, 480, .04, C.ink, C.ochre); word('bshoak', 11.75, t, 400, 600, 600, -.04, C.red, C.edge); };

const s5 = (t) => {
  bg(G.cream, t); put(bits.b, 1000, 250, 1.1, .1); put(bits.d, 540, 1800, 1, .03); put(D.half, 690, 690, .82 + .04 * kick(t)); const [fx, fy] = candle(200, 1560, 960, t);
  put(D.d, fx, fy - 60, .8 + .16 * env(t), t * .2); candle(200, 1560, 960, t);
  const g2 = P(t, 13.97, .4), wx = 690, wy = mix(-600, 680, back(P(t, 12.2, .45), 1)), ww = 440, sc = ww / (I.watch.width - 92), cy = wy + 66, mv = io(P(t, 13.5, .55)), cut = P(t, 13.04, .12), A = -TAU / 4 - 1.05, B = -TAU / 4 + .05, R = 212;
  const [jx, jy] = jit(4, t); const wd = (clipIn) => { g.save(); g.beginPath(); if (clipIn) { g.moveTo(wx, cy); g.arc(wx, cy, R, A, B); g.closePath(); g.clip(); } else { g.rect(-100, -900, W + 200, H + 1000); g.moveTo(wx, cy); g.arc(wx, cy, R, A, B); g.closePath(); g.clip('evenodd'); } put(I.watch, wx + jx, wy + jy, sc * (1 + (clipIn || cut ? 0 : .03 * kick(t)))); g.restore(); };
  if (!cut) wd2(); else { wd(false); }
  function wd2() { put(I.watch, wx + jx, wy + jy, sc * (1 + .03 * kick(t))); }
  flame(fx, fy + 26, 190 + 120 * env(t) + 190 * back(g2, 2) * P(t, 13.97, .1), t); glow(fx, fy - 60, 650, .25 + .3 * env(t)); embers(fx, fy - 80, t, 14 + 20 * Math.round(g2), 460, 500, 1, 5);
  if (cut) { const ox = -mv * 235 - cut * 16, oy = -mv * 20 - Math.sin(mv * Math.PI) * 130 - cut * 16, m = (A + B) / 2; g.save(); g.translate(wx + ox, cy + oy); g.rotate(-mv * .35 + Math.sin(t * 6) * .03 * mv); g.save(); shadow(g, 18, 12); g.fillStyle = C.edge; g.beginPath(); g.moveTo(-Math.cos(m) * 14, -Math.sin(m) * 14); g.arc(0, 0, R + 8, A - .04, B + .04); g.closePath(); g.fill(); g.restore(); g.translate(-wx, -cy); wd(true); g.restore(); }
  moth('moth', mix(1300, 985 + Math.sin(t * 2) * 25, out(P(t, 12.4, .7))), 520 + Math.cos(t * 2.4) * 40, 200, -.4 + Math.sin(t * 3) * .2, t);
  word('adhmanlak', 12.51, t, 560, 285, 680, -.02); word('kimit', 13.04, t, 885, 1055, 240, .05, C.ink, C.cream); word('min', 13.44, t, 655, 1065, 130, -.05, C.ink, C.cream); word('umri2', 13.62, t, 395, 1068, 280, .03, C.ink, C.cream); word('aizillak', 13.97, t, 550, 1350, 780, -.025, C.red, C.edge); };

const LT = [15.34, 15.92, 16.5, 17.1, 17.66, 18.18, 18.78, 19.35, 19.92, 20.5, 21.1];
const s6 = (t) => {
  const end = io(P(t, 23.6, 1.7)), live = 1 - end; bg(G.night, t); for (let i = 0; i < 12; i++) put(ST[i % 3], 40 + h(i, 15) * 1000, 90 + h(i, 16) * 1750 - (t - 14.8) * 9, .5 + .4 * h(i, 3) + .3 * kick(t) * live, t * .5 + i, 1, .9 * live);
  halo(190, 900, t, 14.95, 1 - .75 * end); const pp = back(P(t, 14.85, .55), .9), rot = .02 * Math.sin(t * TAU / 2.28), px = 610, py = mix(2700, 845, pp);
  g.save(); g.translate(px, py); g.rotate(rot); g.scale(1 + .016 * kick(t), 1 + .016 * kick(t)); g.drawImage(pageC, -430, -710);
  for (const k in meta) if (k.startsWith('ink_')) { const [w, hh, ln, x, y] = meta[k], p = P(t, LT[ln] - .08, .42); if (!p) continue; const q = .234, gx = -330 + x * q, gy = -640 + y * q, line = [2700, 60]; const wipe = mix(line[0], line[1] - 80, io(p)); // written right to left
    const c0 = Math.max(0, wipe - x); if (c0 >= w) continue; g.drawImage(I[k], c0, 0, w - c0, hh, gx + c0 * q, gy, (w - c0) * q, hh * q); }
  g.strokeStyle = '#A9A294'; g.lineCap = 'round'; for (const y of [150, 330, 510, 890, 1070, 1250]) { g.lineWidth = 15; g.strokeStyle = '#6F6A62'; g.beginPath(); g.arc(-430 + 830, y - 712, 40, Math.PI * .98, TAU * .95); g.stroke(); g.lineWidth = 6; g.strokeStyle = '#D9D2C2'; g.beginPath(); g.arc(-430 + 830, y - 715, 40, Math.PI * 1.05, TAU * .9); g.stroke(); } g.restore();
  // the pieces of the story come back on the beat
  const pal = (n, t0, X, Y, w, dir) => { const p = P(t, t0, .4); if (p) S(n, X + dir * 500 * (1 - back(p, 1.5)), Y - 22 * kick(t), w, t, { r: Math.sin(t * TAU / 1.14 + X) * .09, s: 1 + .07 * kick(t), a: live }); };
  pal('moon', 16.5, 105, 330, 230, -1); pal('owl', 17.1, 965, 215, 190, 1); pal('heart', 18.18, 905, 1600, 250, 1); pal('watch', 18.78, 600, 1655, 190, 1);
  const up = out(P(t, 14.95, .5)), [x, y] = candle(190, 1640 + (1 - up) * 1000, 760, t);
  const a = t * 1.25; g.globalAlpha = live; moth('moth', x + 60 + Math.cos(a) * 170, y - 130 + Math.sin(a * 1.6) * 170, 200, Math.sin(a) * .5, t); moth('moth2', 570 + Math.cos(a * .8) * 170, 140 + Math.sin(a) * 50, 210, Math.cos(a) * .4, t); g.globalAlpha = 1;
  if (end) { g.fillStyle = `rgba(12,12,22,${.93 * end})`; g.fillRect(-100, -100, W + 200, H + 200); }
  flame(x, y + 24, (200 + 190 * env(t) + 60 * kick(t)) * (1 - .55 * end), t, 0); glow(x, y - 60, 820 - 300 * end, .25 + .35 * env(t) + .12 * end); embers(x, y - 80, t, 22, 460, 760, live, 9); };

const SC = [[0, s1], [3.18, s2, 'r'], [5.42, s3, 'u'], [8.58, s4, 'l'], [12.02, s5, 'd'], [14.7, s6, 'u']];
const sheet = (dir, p, k) => { const v = dir === 'u' || dir === 'd', L = v ? H : W, X = v ? W : H, e = mix(L + 90, -90, io(p)); g.beginPath(); // torn leading edge
  for (let i = -20; i <= X + 20; i += 16) { const q = e + (h(i, k) - .5) * 34 + Math.sin(i / 90 + k) * 16, s = dir === 'u' || dir === 'r' ? q : L - q; v ? g.lineTo(i, s) : g.lineTo(s, i); }
  const f = dir === 'u' || dir === 'r' ? L + 200 : -200; v ? (g.lineTo(X + 200, f), g.lineTo(-200, f)) : (g.lineTo(f, X + 200), g.lineTo(f, -200)); g.closePath(); };
export const draw = (t) => {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; let i = SC.length - 1; while (t < SC[i][0]) i--;
  const run = (j) => { const a = SC[j][0], b = SC[j + 1]?.[0] ?? DUR, z = 1 + .035 * P(t, a, b - a) + .010 * kick(t); g.save(); g.translate(W / 2, H * .47); g.scale(z, z); g.translate(-W / 2, -H * .47); SC[j][1](t); g.restore(); };
  const p = i ? P(t, SC[i][0], .42) : 1; if (p < 1) { run(i - 1); const s = { u: [0, -16], d: [0, 16], r: [-16, 0], l: [16, 0] }[SC[i][2]]; g.save(); g.translate(...s); shadow(g, 40, 0, .6); g.fillStyle = C.edge; sheet(SC[i][2], p, i); g.fill(); g.restore(); g.save(); sheet(SC[i][2], p, i); g.clip(); run(i); g.restore(); } else run(i); };
window.film = { draw, DUR }; draw(+(new URLSearchParams(location.search).get('t') || 2.6)); window.ready = true;
