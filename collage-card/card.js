/* Interactive greeting card for one person. A paper Ferris wheel is the year: every 45° click is one month and
   adds one piece of paper, and after 12 clicks (540°) that person's cabin stands at the top.
   The stage is drawn here at run time; the photos come from pieces.js (sources: CREDITS.md). */
(() => {
'use strict';

/* The card itself. Empty fields fall back: the sign says «أنت», the note has no signature, the message comes from the occasion. */
const CARD = {
  to: '',
  from: '',
  occasion: 'ny', // ny: New Year, fitr: Eid al-Fitr, adha: Eid al-Adha, bday: birthday
  message: ''
};

const NOW = new Date(), YEAR = NOW.getFullYear() + (NOW.getMonth() > 5 ? 1 : 0);
const digits = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const GREG = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];
const HIJRI = [
  'محرّم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
  'رجب', 'شعبان', 'رمضان', 'شوّال', 'ذو القعدة', 'ذو الحجة'
];
const EID = 'دار الدولاب ورجع العيد، وعساك من عوّاده.';
/* fields: the five sheets of sky, one per season. you: the only cabin in that colour. halo: what slides in behind the wheel at the end. */
const O = {
  ny: {
    months: GREG, first: 0, end: digits(YEAR), stamp: ['سنة', 'سعيدة'],
    message: `دار الدولاب ووصلنا ${digits(YEAR)}. عسى كل شهر بيها يجيب لك خبر زين.`,
    fields: ['#3A35A8', '#7A2F9B', '#C9347C', '#F2604B', '#FFBE2E'], wheel: '#12A594', you: '#FF4B2E',
    tubs: ['#F8C8D8', '#FFD23F', '#98C5D3', '#68C74E', '#FFFEF6', '#A67EB1', '#FF9A3D'], halo: 'sun', haloCols: ['#F2452E', '#FFFEF6', '#FF7A2F']
  },
  fitr: {
    months: HIJRI, first: 9, end: 'العيد', stamp: ['عيد فطر', 'مبارك'], message: EID,
    fields: ['#2FA79B', '#2A8DB8', '#F0934A', '#D6457A', '#47298A'], wheel: '#EE4B2B', you: '#FFD02E',
    tubs: ['#F8C8D8', '#98C5D3', '#68C74E', '#FF8A3D', '#A67EB1', '#FFFEF6', '#E43E39'], halo: 'moon', lit: .3, haloCols: ['#FFF3C4']
  },
  adha: {
    months: HIJRI, first: 11, end: 'العيد', stamp: ['عيد أضحى', 'مبارك'], message: EID,
    fields: ['#F2B63A', '#EE8434', '#C9406B', '#5C3A97', '#0E6254'], wheel: '#FF7A2F', you: '#F03A3A',
    tubs: ['#F8C8D8', '#98C5D3', '#68C74E', '#FFD23F', '#A67EB1', '#FFFEF6', '#F8C8D8'], halo: 'moon', lit: .84, haloCols: ['#FFF3C4'] // the 10th night: nearly full
  },
  bday: {
    months: GREG, first: NOW.getMonth(), end: 'يومك', stamp: ['ميلاد', 'سعيد'],
    message: 'دار الدولاب ورجع يومك. عسى كل سنة تلقاك بخير وأحبابك حولك.',
    fields: ['#5CB8CF', '#4B8FE0', '#8A6FD6', '#E05FA0', '#F2456C'], wheel: '#2B50C8', you: '#FFD02E',
    tubs: ['#F8C8D8', '#98C5D3', '#68C74E', '#FF8A3D', '#A67EB1', '#FFFEF6', '#E43E39'], halo: 'flower', haloCols: ['#FF8A3D', '#FFFEF6', '#FFD02E']
  }
}[CARD.occasion];
const NAME = CARD.to || 'أنت', WORDS = ['كل', 'عام', 'وأنت', 'بخير'];

/* h: height as a share of the wheel radius. sink: how much of it stands inside the cabin. foot: how much hides behind the ground. */
const RIDERS = [
  { key: 'hippo', h: .45, sink: .16, foot: .04 },
  { key: 'cat', h: .52, sink: .12, foot: .03 },
  { key: 'camel', h: .56, sink: .22, foot: .07 },
  { key: 'rooster', h: .5, sink: .06, foot: .03 },
  { key: 'gazelle', h: .44, sink: .12, foot: .04 },
  { key: 'lion', h: .52, sink: .2, foot: .03 },
  { key: 'gift', h: .46, sink: .1, foot: .03 } // drawn below; it takes the seat next to the name
];

const TAU = Math.PI * 2, STEP = 45, CLICKS = 12, SEATS = 8;
const PAPER = '#FFFEF6', CREAM = '#FFF8E6', INK = '#15120F', RED = '#E43E39', LAMP = '#FFE27A';
const $ = s => document.querySelector(s);
const mod = (a, n) => ((a % n) + n) % n;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const still = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- paper ---------- */
let dpr = 2, grainTile;

/* same seed, same cuts: a resize never reshuffles the edges */
function rng(seed) {
  let h = 1779033703;
  for (const c of String(seed)) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = h << 13 | h >>> 19; }
  return () => {
    h = h + 0x6D2B79F5 | 0;
    let t = Math.imul(h ^ h >>> 15, 1 | h);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
  c.style.width = w + 'px'; c.style.height = h + 'px';
  c.w = w; c.h = h; c.x = c.getContext('2d'); c.x.scale(dpr, dpr);
  return c;
}

function makeGrain() {
  const n = 256, c = document.createElement('canvas'), x = c.getContext('2d'), q = rng('grain');
  c.width = c.height = n;
  const im = x.createImageData(n, n), low = Float32Array.from({ length: n * n / 4 }, () => q() - .5);
  for (let i = 0; i < n * n; i++) {
    const v = (q() - .5) * .8 + low[(i / n >> 1) * (n / 2) + (i % n >> 1)] * .7;
    im.data.fill(v > 0 ? 255 : 0, i * 4, i * 4 + 3);
    im.data[i * 4 + 3] = Math.abs(v) * 22;
  }
  x.putImageData(im, 0, 0);
  for (let i = 0; i < 40; i++) { // loose fibres
    const X = q() * n, Y = q() * n, a = q() * TAU, l = 6 + q() * 13, dx = Math.cos(a) * l, dy = Math.sin(a) * l;
    x.strokeStyle = q() > .5 ? 'rgba(255,255,255,.11)' : 'rgba(0,0,0,.07)';
    x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + dx / 2 + 3, Y + dy / 2, X + dx, Y + dy); x.stroke();
  }
  return c;
}
function addGrain(c) {
  const x = c.x;
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-atop';
  x.fillStyle = x.createPattern(grainTile, 'repeat'); x.fillRect(0, 0, c.width, c.height); x.restore();
}

/* outline -> scissor strokes: long edges are split and every corner moves a hair */
function snip(pts, q, amp = .7, len = 30) {
  const out = [];
  pts.forEach(([ax, ay], i) => {
    const [bx, by] = pts[(i + 1) % pts.length], k = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / len));
    for (let j = 0; j < k; j++) out.push([lerp(ax, bx, j / k) + (q() - .5) * 2 * amp, lerp(ay, by, j / k) + (q() - .5) * 2 * amp]);
  });
  return outline(out);
}
function outline(pts) {
  const p = new Path2D();
  pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y));
  p.closePath(); return p;
}
const polar = (r, a, x = 0, y = 0) => [x + Math.cos(a) * r, y + Math.sin(a) * r];
const circle = (r, n) => Array.from({ length: n }, (_, i) => polar(r, i / n * TAU));
const arc = (r, n, a0, a1, x = 0, y = 0) => Array.from({ length: n }, (_, i) => polar(r, lerp(a0, a1, i / (n - 1)), x, y));

/* One piece of paper. back draws its outer shape, face draws what is printed or glued on it; (ox, oy) is its own origin. */
function sheet(w, h, ox, oy, back, face, { shadow = 1, lift = 1, cls = '' } = {}) {
  const a = canvas(w, h), c = canvas(w, h), x = c.x;
  a.x.translate(ox, oy); back(a.x);
  if (shadow) for (const [alpha, blur, dx, dy] of [[.34, 1.4, .6, 1.2], [.3, 7 * lift, 2.4 * lift, 5 * lift]]) {
    x.shadowColor = `rgba(10,4,18,${alpha * shadow})`; x.shadowBlur = blur * dpr;
    x.shadowOffsetX = dx * dpr; x.shadowOffsetY = dy * dpr; x.drawImage(a, 0, 0, w, h);
  }
  x.shadowColor = 'transparent'; x.drawImage(a, 0, 0, w, h);
  x.translate(ox, oy); face?.(x); addGrain(c);
  c.className = 'p ' + cls; c.style.margin = `${-oy}px 0 0 ${-ox}px`; c.style.transformOrigin = `${ox}px ${oy}px`;
  return c;
}
/* cardstock with a cream keyline all round */
function card(w, h, ox, oy, paths, col, kl, face, opt) {
  return sheet(w, h, ox, oy, x => {
    x.fillStyle = x.strokeStyle = CREAM; x.lineJoin = 'round'; x.lineWidth = kl * 2;
    for (const p of paths) { x.stroke(p); x.fill(p); }
  }, x => { x.fillStyle = col; for (const p of paths) x.fill(p); face?.(x); }, opt);
}

/* grayscale photo -> 45° halftone in black ink. keep holds back some of the plain photo so small pieces stay readable. */
function halftone(img, w, h, pitch, keep = .3) {
  const c = canvas(w, h), W = c.width, H = c.height, ink = [20, 16, 14], paper = [252, 248, 237];
  c.x.imageSmoothingQuality = 'high'; c.x.drawImage(img, 0, 0, w, h);
  const im = c.x.getImageData(0, 0, W, H), d = im.data, k = TAU / (pitch * dpr) * Math.SQRT1_2, soft = .62 / (pitch * dpr) + .035;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
    if (!d[i + 3]) continue;
    const v = d[i] / 255 * 1.04 + .02, screen = .5 + .25 * (Math.cos((x + y) * k) + Math.cos((x - y) * k));
    const a = clamp((screen - v) / (2 * soft) + .5, 0, 1) * (1 - keep) + clamp(1 - v, 0, 1) * keep;
    for (let j = 0; j < 3; j++) d[i + j] = lerp(paper[j], ink[j], a);
  }
  c.x.putImageData(im, 0, 0); return c;
}
/* printed dots for cardstock; size(x, y) is the ink coverage from 0 to 1 */
function dots(x, x0, y0, w, h, pitch, size, col) {
  const s = pitch * Math.SQRT1_2; x.fillStyle = col; x.beginPath();
  for (let row = 0, y = y0; y < y0 + h; y += s, row++) for (let X = x0 + row % 2 * s; X < x0 + w; X += s * 2) {
    const r = Math.sqrt(size(X, y)) * pitch / 2;
    if (r > .3) { x.moveTo(X + r, y); x.arc(X, y, r, 0, TAU); }
  }
  x.fill();
}
const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16), f = v => Math.round(v * (1 + k));
  return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`;
};

/* lettering is measured by its ink, so every word sits in the middle of its strip */
function measure(text, fs) {
  const x = document.createElement('canvas').getContext('2d');
  x.font = `400 ${fs}px Rakkas, "Noto Naskh Arabic", serif`; x.direction = 'rtl'; x.textAlign = 'center';
  const m = x.measureText(text), l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight, a = m.actualBoundingBoxAscent, d = m.actualBoundingBoxDescent;
  return { font: x.font, w: l + r, h: a + d, dx: (l - r) / 2, dy: (a - d) / 2 };
}
function letters(x, text, m, cx, cy, col = INK) {
  x.font = m.font; x.direction = 'rtl'; x.textAlign = 'center'; x.fillStyle = col; x.fillText(text, cx + m.dx, cy + m.dy);
}
/* a pasted strip: clean cut at the ends, nicked along the top and bottom */
function strip(w, h, q) {
  const n = Math.max(6, Math.round(w / 9)), sk = (q() - .5) * h * .1, nick = () => (q() - .5) * (q() > .82 ? 4 : 1.3), e = [];
  for (let i = 0; i <= n; i++) e.push([-w / 2 + w * i / n, -h / 2 + lerp(-sk, sk, i / n) + nick()]);
  for (let i = 0; i <= n; i++) e.push([w / 2 - w * i / n + (i % n ? 0 : (q() - .5) * 5), h / 2 + lerp(-sk, sk, i / n) * .6 + nick()]);
  return outline(e);
}
function pasted(text, fs, seed, minH = 0) {
  const q = rng(seed), m = measure(text, fs), w = m.w + fs * .36, h = Math.max(minH, m.h + fs * .2), p = strip(w, h, q);
  const c = sheet(w + 44, h + 48, w / 2 + 18, h / 2 + 18, x => { x.fillStyle = PAPER; x.fill(p); }, x => letters(x, text, m, 0, 0), { lift: 1.2 });
  c.sw = w; c.sh = h; return c;
}

/* ---------- layout ---------- */
let L = {}, P = {}, img = {};

function layout() {
  const el = $('#card'), W = el.clientWidth, H = el.clientHeight, wide = W / H > (W < 680 ? 1.5 : 1.12);
  let R, cx, cy, ground, head;
  if (wide) { // wheel on the left, words and note on the right
    ground = H - clamp(H * .125, 64, 116);
    R = Math.min((ground - 12) / 3.12, W * .262, 400); cx = W * .315; cy = ground - 1.36 * R;
    const x = cx + 1.5 * R;
    head = { x, y: 18, w: W - x - Math.max(20, W * .035), h: H * .6 };
  } else { // words above the wheel, note over the queue once everybody has boarded
    const words = clamp(H * .19, 108, 220); ground = H - clamp(H * .115, 70, 112);
    R = Math.min(W * .381, (ground - 12 - words) / 3.42, 340); // .381: the side cabins stay inside the screen
    const spare = Math.max(0, ground - 12 - words - 3.42 * R);
    cy = ground - 1.68 * R - spare * .28; cx = W / 2;
    head = { x: 14, y: 12, w: W - 28, h: cy - 1.76 * R - 14 };
  }
  L = { W, H, wide, R, cx, cy, ground, head, nb: wide ? Math.max(18, H * .07) : 14, queue: cx + R * (wide ? .76 : -.02), foot: 6 };
  const nw = Math.min(wide ? head.w : W - 26, 440);
  const vars = {
    '--fx': cx, '--fy': cy, '--fd': R * 2.5, '--sx': cx, '--sy': (ground + H) / 2 + 1, '--nw': nw,
    '--nx': wide ? head.x + (head.w - nw) / 2 : (W - nw) / 2, '--nb': L.nb, '--nf': clamp(R * .118, 17, 23)
  };
  for (const k in vars) el.style.setProperty(k, vars[k] + 'px');
}

/* beside the wheel, the words have to end where the note will begin */
function makeRoom() {
  if (!L.wide) return;
  const n = $('#note'), was = n.hidden; n.hidden = false;
  L.head.h = clamp(L.H - L.nb - n.offsetHeight - L.head.y - 24, 90, L.H * .6); n.hidden = was;
}

/* ---------- pieces ---------- */
function buildWheel() {
  const { R } = L, q = rng('wheel'), s = R * 1.05 + 10, kl = Math.max(3.6, R * .03), hub = R * .58;
  const rim = snip(circle(R, 80), q, .5, 60), inner = snip(circle(hub, 52), q, .5, 60), spokes = new Path2D(), truss = new Path2D();
  for (let k = 0; k < SEATS; k++) {
    const a = TAU / 4 + k * TAU / SEATS;
    spokes.moveTo(0, 0); spokes.lineTo(...polar(R, a));
    truss.moveTo(...polar(hub, a)); truss.lineTo(...polar(R, a + TAU / 16)); truss.lineTo(...polar(hub, a + TAU / 8));
  }
  const pass = (x, col, add) => {
    x.strokeStyle = col; x.lineJoin = x.lineCap = 'round';
    for (const [p, w] of [[truss, .036], [spokes, .06], [inner, .06], [rim, .095]]) { x.lineWidth = w * R + add; x.stroke(p); }
  };
  P.wheel = sheet(s * 2, s * 2, s, s, x => pass(x, CREAM, kl), x => {
    pass(x, shade(O.wheel, -.22), .8); x.translate(-.5, -.6); pass(x, O.wheel, -.6); x.translate(.5, .6);
  }, { shadow: 0, cls: 'wheel' });

  // the shadow is its own sheet: it turns with the wheel but always falls to the same side
  const flat = canvas(s * 2 + 40, s * 2 + 40), sh = P.wheelShadow = canvas(flat.w, flat.h);
  flat.x.translate(s + 20, s + 20); pass(flat.x, '#000', kl);
  sh.x.shadowColor = 'rgba(10,4,18,.42)'; sh.x.shadowBlur = 6 * dpr; sh.x.shadowOffsetX = flat.width * 2;
  sh.x.drawImage(flat, -flat.w * 2, 0, flat.w, flat.h);
  sh.className = 'p'; sh.style.margin = `${-s - 20}px 0 0 ${-s - 20}px`;

  // 24 paper lamps on the rim, two for every month
  P.lamps = Array.from({ length: 24 }, (_, i) => polar(R, TAU / 4 - (Math.floor(i / 3) * STEP + 11.25 * (i % 3 + 1)) / 360 * TAU));
  P.lamps.forEach(p => lamp(p, shade(O.wheel, -.45), 1));
}
function lamp([a, b], col, k) {
  const x = P.wheel.x, r = L.R * .03 * k;
  if (k > 1) { x.fillStyle = 'rgba(10,4,18,.35)'; x.beginPath(); x.arc(a + .6, b + 1, r, 0, TAU); x.fill(); }
  x.fillStyle = col; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill();
}
const lightMonth = n => [n * 2 - 2, n * 2 - 1].forEach(i => lamp(P.lamps[i], LAMP, 1.12));

function buildStand() {
  const { R, ground, cy } = L, h = ground - cy + 14, f = Math.min(R * .74, h * .5), q = rng('stand');
  const legs = [-1, 1].map(s => snip([[-R * .045, 0], [R * .045, 0], [s * f + R * .06, h], [s * f - R * .06, h]], q, .6, 60));
  legs.push(snip([[-f * .62, h * .6], [f * .62, h * .6], [f * .66, h * .6 + R * .07], [-f * .66, h * .6 + R * .07]], q, .6, 60));
  P.stand = card(f * 2 + 60, h + 30, f + 30, 14, legs, INK, Math.max(2.2, R * .017));
}
function buildGround() {
  const { W, H, ground } = L, q = rng('ground'), h = H - ground + 30, w = W + 60, n = Math.ceil(w / 46);
  const top = Array.from({ length: n + 1 }, (_, i) => [-w / 2 + w * i / n, (q() - .5) * 5]);
  const edge = dy => snip([...top.map(([x, y]) => [x, y + dy]), [w / 2, h], [-w / 2, h]], rng('edge'), .5, 80);
  P.ground = sheet(w, h + 24, w / 2, 20, x => { x.fillStyle = CREAM; x.fill(edge(0)); }, x => { x.fillStyle = INK; x.fill(edge(4)); }, { lift: 1.4 });
}

function buildTub(i) {
  const { R } = L, you = i === 0, w = R * (you ? .62 : .56), h = R * (you ? .27 : .25), q = rng('tub' + i), col = you ? O.you : O.tubs[i - 1];
  const half = [[.5, 0], [.475, .42], [.4, .82], [.3, 1]].map(([a, b]) => [a * w, b * h]);
  const bowl = snip([...half, ...half.map(([a, b]) => [-a, b]).reverse()], q, .5, 26);
  const edge = [[-.535 * w, -.1 * h], [.535 * w, -.1 * h], [.535 * w, .14 * h]];
  for (let k = 1; k <= 25; k++) edge.push([(.535 - 1.07 * k / 25) * w, .14 * h + Math.sin(((k - 1) % 5 + 1) / 5 * Math.PI) * .2 * h]); // five scallops
  const lip = snip(edge, q, .25, 40);
  return card(w * 1.07 + 34, h * 1.2 + 34, w * .535 + 14, h * .1 + 12, [bowl, lip], col, Math.max(2, R * .015), x => {
    x.save(); x.clip(bowl); x.fillStyle = shade(col, -.13);
    for (const u of [-.31, -.1, .11, .32]) { // printed stripes, narrowing with the bowl
      const a = u * w, b = u * w * .72;
      x.fill(outline([[a - w * .035, 0], [a + w * .035, 0], [b + w * .025, h], [b - w * .025, h]]));
    }
    x.restore();
    x.shadowColor = 'rgba(10,4,18,.3)'; x.shadowBlur = 2 * dpr; x.shadowOffsetY = 1.2 * dpr;
    x.fillStyle = col === PAPER ? INK : PAPER; x.fill(lip); x.shadowColor = 'transparent';
    const pin = R * .032; // the brass pin the cabin hangs on
    x.fillStyle = INK; x.beginPath(); x.arc(0, .1 * h, pin * 1.15, 0, TAU); x.fill();
    x.fillStyle = '#E9B44C'; x.beginPath(); x.arc(-pin * .1, .1 * h - pin * .1, pin * .85, 0, TAU); x.fill();
  }, { cls: 'tub' });
}

/* a wrapped present: printed paper, with the ribbon in the colour of the named cabin */
function buildGift(h) {
  const w = h * .84, b = h * .6, lid = h * .15, y = -b - lid, q = rng('gift'), col = O.you, dark = shade(col, -.24);
  const box = snip([[-w * .43, -b], [w * .43, -b], [w * .41, 0], [-w * .41, 0]], q, .5, 30);
  const top = snip([[-w * .5, y], [w * .5, y - 1], [w * .49, -b], [-w * .49, -b + 1]], q, .4, 30);
  const bow = [[0, .02], [.06, -.1], [.2, -.22], [.36, -.23], [.43, -.12], [.34, -.01], [.14, .02]]; // one loop, measured from the lid
  const loop = (side, k) => outline(bow.map(([a, v]) => [side * a * w * k, y + v * h * k]));
  const knot = outline([[-.08, -.06], [.08, -.05], [.07, .04], [-.07, .04]].map(([a, v]) => [a * w, y + v * h]));
  const print = (x, y0, height, from, to) => // darker towards the right, like a lit box
    dots(x, -w / 2, y0, w, height, clamp(L.R * .024, 3, 5), X => lerp(from, to, X / w + .5), INK);
  const c = card(w + 44, h + 40, w / 2 + 20, h + 16, [box, top, loop(-1, 1), loop(1, 1)], PAPER, Math.max(2, L.R * .015), x => {
    x.save(); x.clip(box); print(x, -b, b, .16, .5);
    x.fillStyle = dark; x.fillRect(w * -.09, -b, w * .18, b);
    x.fillStyle = col; x.fillRect(w * -.09, -b, w * .15, b);
    x.fillStyle = 'rgba(10,4,18,.3)'; x.fillRect(-w / 2, -b, w, h * .025); x.restore();
    x.fillStyle = PAPER; x.fill(top);
    x.save(); x.clip(top); print(x, y, lid, .05, .25);
    x.fillStyle = col; x.fillRect(w * -.1, y - 2, w * .2, lid + 4); x.restore();
    for (const side of [-1, 1]) { x.fillStyle = col; x.fill(loop(side, 1)); x.fillStyle = dark; x.fill(loop(side, .56)); }
    x.fillStyle = col; x.fill(knot); x.strokeStyle = dark; x.lineWidth = 1; x.stroke(knot);
  }, { cls: 'rider' });
  c.pw = w; return c;
}
function buildRider(r) {
  const h = r.h * L.R;
  if (r.key === 'gift') return buildGift(h);
  const piece = window.PIECES[r.key], s = h / piece.h, w = piece.w * s, m = 16, cut = [];
  for (let i = 0; i < piece.cut.length; i += 2) cut.push([piece.cut[i] * s - w / 2, piece.cut[i + 1] * s - h]);
  const print = halftone(img[r.key], w, h, clamp(L.R * .0155, 2.2, 3.6)), p = outline(cut);
  const c = sheet(w + m * 2 + h * .1, h * 1.1 + m * 2, w / 2 + m + h * .05, h * 1.05 + m,
    x => { x.fillStyle = CREAM; x.fill(p); }, x => x.drawImage(print, -w / 2, -h, w, h), { cls: 'rider' });
  c.pw = w; return c;
}

/* the name on a stick, planted in the one cabin that nobody else boards */
function buildSign() {
  const { R, W } = L, max = Math.min(R * 1.5, W * .62), q = rng('sign' + NAME);
  let fs = Math.max(24, R * .28), m = measure(NAME, fs);
  if (m.w > max) m = measure(NAME, fs *= max / m.w);
  const w = m.w + Math.max(22, fs * .9), h = Math.max(m.h + fs * .5, R * .29), y = -R * .43, st = Math.max(3, R * .034), p = strip(w, h, q);
  const stick = (x, col, width, end) => { x.strokeStyle = col; x.lineWidth = width; x.beginPath(); x.moveTo(0, -R * .02); x.lineTo(0, end); x.stroke(); };
  P.sign = sheet(w + 50, h - y + 40, w / 2 + 25, h / 2 - y + 18, x => {
    stick(x, CREAM, st + Math.max(4, R * .03), y); x.translate(0, y); x.rotate(-.035); x.fillStyle = PAPER; x.fill(p);
  }, x => { stick(x, INK, st, y + h / 2 - 1); x.translate(0, y); x.rotate(-.035); letters(x, NAME, m, 0, 0); }, { cls: 'sign' });
}

/* the greeting: four strips, in whichever arrangement lets the lettering be largest */
function buildWords() {
  const box = L.head, base = WORDS.map(w => measure(w, 100).w + 36), width = row => row.reduce((s, i) => s + base[i], 0);
  const plans = [[[0, 1], [2, 3]], [[0, 1, 2, 3]]]; if (L.wide) plans.push([[0, 1], [2], [3]]);
  const clear = rows => L.wide || rows.length > 1 ? 0 : 54; // a single row has to stop before the sound button
  const size = rows => Math.min(...rows.map(r => (box.w - clear(rows)) / width(r)), box.h / (rows.length * 106), L.wide ? 2.2 : 1.6);
  const rows = plans.reduce((a, b) => size(b) > size(a) * 1.02 ? b : a), k = size(rows), lh = 103 * k;
  const top = box.y + Math.max(0, box.h - lh * rows.length) / 2, widest = Math.max(...rows.map(width)) * k;
  const right = L.wide ? box.x + box.w : Math.min(L.W - box.x, (L.W + clear(rows) + widest) / 2);
  P.words = [];
  rows.forEach((row, r) => {
    let x = right;
    for (const i of row) {
      const c = pasted(WORDS[i], 100 * k, 'word' + i, lh), q = rng('pose' + i);
      c.at = [x - c.sw / 2, top + lh * (r + .5) + (q() - .5) * 7 * k, (q() - .5) * .12];
      x -= c.sw - 5 * k; P.words[i] = c;
    }
  });
}

/* what the person sees before touching anything */
function buildHello() {
  const { R, cx, head } = L, lines = ['وصلتك بطاقة', CARD.from && 'من ' + CARD.from].filter(Boolean);
  const fs = clamp(Math.min(head.h * .3, head.w * .15), 26, 84);
  const x = L.wide ? head.x + head.w / 2 : L.W / 2, y = L.wide ? L.H * .34 : head.y + head.h * .42;
  P.hello = lines.map((text, i) => {
    const c = pasted(text, i ? fs * .78 : fs, 'hello' + i);
    c.at = [x - i * fs * .5, y + (i - (lines.length - 1) / 2) * fs * 1.2, i ? .03 : -.035];
    return c;
  });
  // a curved arrow over the top cabin: this thing turns
  const r = R * 1.46, a0 = -TAU * .33, a1 = -TAU * .2, t = R * .035, tip = R * .1, q = rng('arrow');
  const pts = [...arc(r + t, 14, a0, a1), polar(r + tip, a1), polar(r, a1 + .16), polar(r - tip, a1), ...arc(r - t, 14, a1, a0)];
  P.arrow = card(r * 2, r + 20, r, r + 14 + tip, [snip(pts, q, .4, 40)], O.you, Math.max(2, R * .016));
  P.arrow.at = [cx, L.cy, 0];
}

/* the big paper that slides in behind the wheel at the end */
function buildHalo() {
  const { R } = L, [c0, c1, c2] = O.haloCols, box = P.halo = document.createElement('div');
  const kl = Math.max(2.4, R * .018), pitch = clamp(R * .036, 4.6, 8);
  box.className = 'p'; box.parts = [];
  const add = (el, a) => { el.at = [0, 0, a]; box.append(el); box.parts.push(el); };

  if (O.halo === 'moon') { // lit part of the disc: thin on the 1st of the month, nearly full on the 10th
    const r = R * 1.42, k = 1 - 2 * O.lit, rim = y => Math.sqrt(Math.max(1, r * r - y * y)); // k: where the shadow line crosses the middle
    const inner = arc(r, 60, TAU / 4, -TAU / 4).slice(1, -1).map(([x, y]) => [x * k, y]);
    const p = snip([...arc(r, 60, -TAU / 4, TAU / 4), ...inner], rng('moon'), .6, 40);
    const size = (x, y) => clamp((1 - (x / rim(y) - k) / (1 - k)) * .8, 0, .7);
    return add(card(r * 2 + 60, r * 2 + 60, r + 30, r + 30, [p], c0, kl * 1.4, x => {
      x.clip(p); dots(x, -r, -r, r * 2, r * 2, pitch * 1.2, size, shade(c0, -.17));
    }, { lift: 2 }), .62);
  }

  const sun = O.halo === 'sun', n = sun ? 18 : 12, core = R * 1.17;
  for (let i = 0; i < n; i++) { // long and short rays, or twelve petals
    const odd = i % 2, col = odd ? c1 : c2, q = rng('ray' + i);
    const long = R * (!sun ? 1.86 : odd ? 1.56 : 1.84), w = R * (!sun ? .76 : odd ? .3 : .38);
    const p = snip(sun
      ? [[-w / 2, -core * .9], [-w * .03, -long], [w * .03, -long], [w / 2, -core * .9]]
      : [[-w * .22, -R * .5], ...arc(w / 2, 12, Math.PI, TAU, 0, -long + w / 2), [w * .22, -R * .5]], q, .7, 34);
    const size = (x, y) => clamp(1.1 - (-y - R) / (long - R) * 1.4, 0, .75), ink = shade(col === PAPER ? '#FFD9A8' : col, -.16);
    add(card(w + 50, long - R * .4 + 40, w / 2 + 22, long + 16, [p], col, kl, x => {
      x.clip(p); dots(x, -w, -long, w * 2, long, pitch, size, ink);
    }, { shadow: .8 }), i / n * TAU);
  }
  const p = snip(circle(core, 70), rng('disc'), .5, 60), size = (x, y) => clamp((Math.hypot(x, y) / core - .45) * 1.3, 0, .78);
  add(card(core * 2 + 50, core * 2 + 50, core + 25, core + 25, [p], c0, kl, x => {
    x.clip(p); dots(x, -core, -core, core * 2, core * 2, pitch * 1.1, size, shade(c0, -.17));
  }), 0);
}

function buildHub() {
  const r = L.R * .29, q = rng('hub'), el = P.hub = document.createElement('div');
  const c = card(r * 2 + 30, r * 2 + 30, r + 13, r + 13, [snip(circle(r, 40), q, .5, 60)], CREAM, 0, x => {
    x.strokeStyle = INK; x.lineWidth = Math.max(1, r * .03); x.stroke(snip(circle(r * .88, 40), q, .3, 60));
  });
  c.className = ''; c.style.cssText += ';margin:0;left:-13px;top:-13px';
  el.className = 'p hub'; el.style.cssText = `width:${r * 2}px;height:${r * 2}px;margin:${-r}px 0 0 ${-r}px;font-size:${r * .68}px`;
  P.month = document.createElement('b'); el.append(c, P.month);
}

/* seven-sided sticker on the corner of the note */
function buildStamp() {
  const d = clamp(L.R * .6, 88, 124), r = d / 2, q = rng('stamp'), box = $('#stamp');
  const fit = Math.min(r * .62, ...O.stamp.map(t => r * 140 / measure(t, 100).w));
  const seven = k => outline(Array.from({ length: 21 }, (_, i) => // three points a side keep the corners soft
    polar(r * k * (i % 3 === 1 ? 1 : .985), Math.floor(i / 3) / 7 * TAU - .3 + (i % 3 - 1) * .11)));
  P.stamp = sheet(d + 30, d + 34, r + 13, r + 12, x => { x.fillStyle = PAPER; x.fill(seven(1)); }, x => {
    x.strokeStyle = RED; x.lineWidth = Math.max(1.6, r * .045); x.stroke(seven(.88)); x.rotate((q() - .5) * .04);
    O.stamp.forEach((t, i) => letters(x, t, measure(t, fit), 0, r * (i ? .3 : -.3), i ? RED : INK));
  });
  P.stamp.className = ''; P.stamp.style.margin = '-12px -17px -22px -13px';
  box.replaceChildren(P.stamp); box.style.width = box.style.height = d + 'px';
}

/* ---------- sound: a small music box, one note of the tune per month ---------- */
const sound = {
  on: true, ctx: null, tune: [4, 2, 3, 4, 5, 4, 3, 2, 1, 3, 2],
  wake() { // browsers only allow this from a touch, click or key
    if (!this.on) return;
    try {
      if (!this.ctx) {
        const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(), g = this.out = c.createGain();
        g.gain.value = .34; g.connect(c.createDynamicsCompressor()).connect(c.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch { this.on = false; }
  },
  get ready() { return this.on && this.ctx?.state === 'running'; },
  /* the two Eids use a Rast scale (neutral third and seventh), the others a major one */
  hz(deg) {
    const cents = O.months === HIJRI ? [0, 200, 350, 500, 700, 900, 1050] : [0, 200, 400, 500, 700, 900, 1100];
    return 523.25 * 2 ** (cents[mod(deg, 7)] / 1200 + Math.floor(deg / 7));
  },
  note(deg, gain = 1, wait = 0) {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime + wait, f = this.hz(deg);
    for (const [mult, g, len] of [[1, .5, 1.3], [2.005, .16, .7], [4.02, .07, .22], [.5, .12, .9]]) {
      const o = c.createOscillator(), v = c.createGain(); o.frequency.value = f * mult;
      v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g * gain, t + .004); v.gain.exponentialRampToValueAtTime(.0004, t + len);
      o.connect(v).connect(this.out); o.start(t); o.stop(t + len + .05);
    }
  },
  knock(ms, freq, gain) { // paper on paper
    if (!this.ready) return;
    const c = this.ctx, n = c.sampleRate * ms / 1000 | 0, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
    const s = c.createBufferSource(), v = c.createGain(), f = c.createBiquadFilter();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; v.gain.value = gain; s.connect(f).connect(v).connect(this.out); s.start();
  },
  month(n) {
    this.knock(34, 2600, .5);
    if (n < CLICKS) return this.note(this.tune[n - 1]);
    [-7, 0, 2, 4, 7].forEach((d, i) => this.note(d, .9, Math.max(0, i - 1) * .085));
  }
};

/* ---------- motion ---------- */
/* th: wheel angle in degrees, om: its speed, prog: months passed so far,
   front: first rider still in the queue, done: the name reached the top, free: the note is out and the wheel may be played with */
const S = { touched: false };
const REST = { th: 0, om: 0, sway: 0, swayV: 0, prog: 0, done: false, free: false, drag: null, auto: null, pending: [], nextAt: 0, front: 0, tick: 0 };
let seats = [], riders = [], timers = [], raf = 0, last = 0, fieldNow = -1, run = null;

const held = ms => Math.floor(ms / 1000 * 12) / 12 * 1000; // paper moves on twelves; the wheel itself follows the finger
const overshoot = u => u <= 0 ? 0 : u >= 1 ? 1 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2;
const later = (ms, f) => timers.push(setTimeout(f, still.matches ? 0 : ms));
const tf = ([x, y, r = 0], k = '') => `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${r.toFixed(4)}rad) ${k}`;
const put = (el, at, k) => { el.style.transform = tf(at, k); };
const hide = el => { el.style.visibility = 'hidden'; };
/* stepped entrance: from, then a small overshoot, then the resting pose */
function enter(el, from, over, ms, n) {
  el.style.visibility = '';
  if (!still.matches) el.animate([{ transform: from }, { transform: over, offset: .75 }, { transform: tf(el.at) }], { duration: ms, easing: `steps(${n},end)` });
}

function render() {
  dpr = clamp(window.devicePixelRatio || 1, 1.5, 2.5); grainTile ||= makeGrain(); layout(); P = {}; buildStamp(); makeRoom();
  buildHalo(); buildStand(); buildGround(); buildWheel(); buildHub(); buildSign(); buildWords(); buildHello();
  seats = Array.from({ length: SEATS }, (_, i) => ({ el: buildTub(i), pop: 1, rider: seats[i]?.rider ?? null }));
  let line = 0, prev = 0; // place in the queue, measured from its front
  riders = RIDERS.map((r, i) => {
    const el = buildRider(r), was = riders[i];
    if (i) line += (prev + el.pw) / 2 * .94 + L.R * .05;
    prev = el.pw; return { ...r, el, line, seat: was?.seat ?? was?.hop?.seat ?? null, hop: null, q: null, shown: was?.shown ?? false, jump: 0 };
  });
  P.halo.at = [L.cx, L.cy]; P.stand.at = [L.cx, L.cy]; P.hub.at = [L.cx, L.cy]; P.ground.at = [L.W / 2, L.ground];
  $('#stage').replaceChildren(P.halo, P.stand, P.ground, P.wheelShadow, P.wheel, P.hub, ...riders.map(r => r.el), ...seats.map(s => s.el), P.sign);
  $('#words').replaceChildren(...P.words, ...P.hello, P.arrow);
  for (const el of [P.halo, P.stand, P.hub, P.ground, P.arrow, ...P.words, ...P.hello, ...P.halo.parts]) put(el, el.at);
  P.wheelPop = P.signPop = 1;
}

const seatAt = i => polar(L.R, TAU / 4 + (S.th + i * STEP) / 360 * TAU, L.cx, L.cy);
const slot = r => L.queue + r.line - (riders[S.front]?.line ?? 0);

/* puts the wheel, cabins, name and riders where they belong right now; true while a rider is still moving */
function place(now) {
  const t = S.th / 360 * TAU, sw = S.sway / 360 * TAU; let busy = false;
  put(P.wheel, [L.cx, L.cy, t], `scale(${P.wheelPop})`);
  put(P.wheelShadow, [L.cx + L.R * .02 + 1, L.cy + L.R * .04 + 2, t], `scale(${P.wheelPop})`);
  seats.forEach((s, i) => put(s.el, [...seatAt(i), sw * (i ? 1 : .7)], `scale(${s.pop})`));
  put(P.sign, [...seatAt(0), sw * .7 + (Math.min(1, P.signPop) - 1) * .5], `scale(${P.signPop})`);

  for (const r of riders) {
    const sink = r.sink * r.h * L.R, sit = i => { const [x, y] = seatAt(i); return [x - Math.sin(sw) * sink, y + Math.cos(sw) * sink]; };
    let x, y, rot = 0, sx = 1, sy = 1;
    if (r.hop) { // out of the queue and up into a cabin that keeps moving
      const u = clamp(held(now - r.hop.t0) / 420, 0, 1), [tx, ty] = sit(r.hop.seat); busy = true;
      x = lerp(r.hop.x, tx, u); y = lerp(r.hop.y, ty, u) - Math.sin(u * Math.PI) * L.R * .34;
      if (u > 0 && u < 1) { rot = (u - 1) * .16; sy = 1.08; sx = .92; }
      if (u >= 1) { r.seat = r.hop.seat; r.hop = null; r.jump = now; S.swayV += 60; }
    } else if (r.seat != null) {
      [x, y] = sit(r.seat); rot = sw;
      if (r.jump) {
        const u = held(now - r.jump) / 420;
        if (u >= 1) r.jump = r.leap = 0;
        else { const k = Math.sin(u * TAU) * Math.exp(-u * 2); busy = true; sy = 1 - k * .22; sx = 1 + k * .16; if (r.leap) y -= Math.sin(u * Math.PI) * L.R * .2; }
      }
    } else { // waiting: one stepped shuffle forward whenever the front of the queue leaves
      const goal = slot(r); let hop = 0; r.q ??= goal;
      if (Math.abs(goal - r.q) > .5) {
        busy = true; r.stepAt ||= now; r.from ??= r.q;
        const u = held(now - r.stepAt) / 330; hop = Math.abs(Math.sin(u * TAU)); rot = u * 4 % 2 < 1 ? .05 : -.05;
        r.q = u >= 1 ? goal : lerp(r.from, goal, u);
      } else { r.stepAt = 0; r.from = null; r.q = goal; }
      x = r.q; y = L.ground + L.foot + r.foot * r.h * L.R - hop * L.R * .05;
    }
    r.el.style.visibility = r.shown ? '' : 'hidden';
    r.el.style.zIndex = r.hop ? 9 : r.seat != null ? 6 : 2;
    put(r.el, [x, y, rot], `scale(${sx},${sy})`);
  }
  return busy;
}

function frame(now) {
  const dt = clamp((now - last) / 1000, .001, .05); last = now; let busy = !!S.drag;
  if (S.auto != null) { // the button and the keyboard turn the wheel to a given month
    const d = S.auto - S.th; busy = true;
    S.om = lerp(S.om, Math.sign(d) * clamp(Math.abs(d) * 3.2, 26, 165), 1 - Math.exp(-7 * dt));
    if (Math.abs(d) < .4 || Math.abs(S.om * dt) >= Math.abs(d)) { S.th = S.auto; S.om = 0; S.auto = null; } else S.th += S.om * dt;
  } else if (!S.drag) { // coast, then settle into the nearest month
    const near = Math.round(S.th / STEP) * STEP, slow = Math.abs(S.om) < 130;
    if (slow) S.om += (near - S.th) * 60 * dt;
    S.om *= Math.exp(-(slow ? 6 : 1.5) * dt); S.th += S.om * dt;
    if (Math.abs(S.om) < 3 && Math.abs(near - S.th) < .25) { S.th = near; S.om = 0; } else busy = true;
  }
  const full = Math.sign(S.th) * CLICKS * STEP;
  if (S.prog < CLICKS && Math.abs(S.th) > CLICKS * STEP - 5) { // the wheel takes over for the last few degrees and stops with the name on top
    if (Math.abs(S.th) > Math.abs(full)) S.th = full;
    S.auto = full; S.drag = null;
  }

  S.swayV += ((clamp(-S.om * .055, -11, 11) - S.sway) * 90 - S.swayV * 6.5) * dt; S.sway += S.swayV * dt;
  if (still.matches || Math.abs(S.sway) < .05 && Math.abs(S.swayV) < .4) S.sway = S.swayV = 0; else busy = true;

  const passed = Math.min(CLICKS, Math.floor((Math.abs(S.th) + 5) / STEP));
  while (S.prog < passed) S.pending.push(++S.prog);
  if (S.pending.length) { busy = true; if (now >= S.nextAt) { S.nextAt = now + 95; month(S.pending.shift()); } } // a fast spin still plays month by month
  if (S.done) { const k = Math.round(S.th / STEP); if (k !== S.tick) { S.tick = k; sound.note(mod(k, 8), .5); } }
  if (place(now)) busy = true;
  raf = busy ? requestAnimationFrame(frame) : 0;
}
function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }

/* ---------- the story ---------- */
function label(n) {
  const text = n >= CLICKS ? O.end : O.months[(O.first + n) % 12], parts = text.split(' ');
  P.month.replaceChildren(...parts.flatMap((w, i) => i ? [document.createElement('br'), w] : [w]));
  P.month.style.fontSize = parts.length > 1 ? '.66em' : n >= CLICKS ? '1.15em' : text.length > 5 ? '.84em' : '';
  $('#turn').setAttribute('aria-valuenow', n); $('#turn').setAttribute('aria-valuetext', text);
}
function month(n) {
  label(n); lightMonth(n); sound.month(n);
  try { navigator.vibrate?.(7); } catch { /* not allowed here */ }
  if (!still.matches) { // the month flips over like a board at a station
    const flip = ['translateY(-.7em) scaleY(.2)', 'translateY(.12em) scaleY(1.12)', 'none'].map(transform => ({ transform }));
    P.month.animate(flip, { duration: 250, easing: 'steps(3,end)' });
  }
  if (n <= riders.length) board();
  if (n >= 8 && n < CLICKS) {
    const word = P.words[n - 8], [x, y, r] = word.at;
    enter(word, tf([x, y - 26, r - .22], 'scale(1.5)'), tf([x, y, r + .05], 'scale(.95)'), 260, 4);
  }
  if (n % 3 === 0) sky(n / 3);
  if (n === CLICKS) finale();
}
/* the next sheet of sky is pulled across behind everything */
function sky(i, instant) {
  if (i === fieldNow) return;
  const f = $('#field'), el = document.createElement('i'), drop = () => { while (f.firstChild !== el) f.firstChild.remove(); };
  fieldNow = i; sky.grain ||= grainTile.toDataURL();
  el.style.background = `${O.fields[i]} url(${sky.grain}) 0 0/${340 / dpr}px`; f.append(el);
  if (instant || still.matches) return drop();
  el.style.boxShadow = '0 0 14px rgba(10,4,18,.45)';
  el.animate([{ transform: 'translateX(-103%) rotate(-1.5deg)' }, { transform: 'none' }], { duration: 500, easing: 'steps(6,end)' })
    .finished.then(() => el.isConnected && drop(), () => {});
}
/* the first in the queue takes the cabin at the bottom, or the lowest free one if the wheel was turned back and forth */
function board() {
  const r = riders[S.front]; if (!r) return;
  const free = seats.map((_, i) => i).filter(i => i && seats[i].rider == null).sort((a, b) => seatAt(b)[1] - seatAt(a)[1]);
  seats[free[0]].rider = S.front++; r.shown = true;
  if (still.matches) r.seat = free[0]; else r.hop = { seat: free[0], t0: performance.now(), x: r.q ?? slot(r), y: L.ground + L.foot };
}
function finale() {
  S.done = true; S.tick = Math.round(S.th / STEP); $('#spin').hidden = true;
  const parts = P.halo.parts, moon = parts.length === 1; P.halo.style.visibility = ''; parts.forEach(hide);
  parts.forEach((el, i) => { // the moon rises; a sun or a flower opens, disc first and then ray by ray
    const a = el.at[2], disc = i === parts.length - 1;
    if (moon) return later(120, () => enter(el, tf([0, L.H - L.cy + L.R, a - .9]), tf([0, -L.R * .06, a + .04]), 900, 10));
    const [from, over] = disc ? ['scale(.2)', 'scale(1.06)'] : ['scaleY(.5)', 'scaleY(1.05)'];
    later(disc ? 60 : 180 + i * 50, () => enter(el, tf(el.at, from), tf(el.at, over), 300, 4));
  });
  later(420, () => { P.signPop = 1.28; place(performance.now()); });
  later(520, () => { P.signPop = 1.16; place(performance.now()); confetti(); });
  riders.forEach((r, i) => later(700 + i * 90, () => jump(r)));
  later(1150, showNote);
  $('#live').textContent = `كل عام وأنت بخير. ${$('#noteMsg').textContent} ${CARD.from && 'من ' + CARD.from}`;
}
function showNote() {
  $('#note').hidden = false; S.free = true;
  if (still.matches) return;
  $('#note').animate([
    { transform: 'translateY(130%) rotate(5deg)' },
    { transform: 'translateY(-6px) rotate(-1deg)', offset: .8 },
    { transform: 'none' }
  ], { duration: 480, easing: 'steps(6,end)' });
  const up = { transform: 'scale(2.2) rotate(-40deg)', opacity: 0 }; // the sticker is slapped on once the note lies still
  $('#stamp').animate([
    up, { ...up, offset: .7 }, { transform: 'scale(.92)', opacity: 1, offset: .9 }, { transform: 'none', opacity: 1 }
  ], { duration: 900, easing: 'steps(12,end)' });
  later(760, () => { sound.knock(90, 170, 2.4); sound.knock(30, 1500, .5); });
}
function jump(r) { if (still.matches || r.seat == null || r.jump) return; r.jump = performance.now(); r.leap = 1; wake(); }
function confetti(seat = 0) {
  if (still.matches) return;
  const cols = [O.you, LAMP, PAPER, O.wheel, ...O.tubs], q = Math.random, [x0, y0] = seatAt(seat);
  const scraps = [ // one triangle for every two slips
    [[0, -.8], [.75, .5], [-.7, .6]], [[-.7, -.4], [.7, -.5], [.6, .4], [-.6, .45]], [[-.7, -.4], [.7, -.5], [.6, .4], [-.6, .45]]
  ];
  for (let i = 0; i < 44; i++) {
    const s = L.R * (.045 + q() * .05), c = canvas(s * 2 + 6, s * 2 + 6), x = c.x;
    x.translate(s + 3, s + 3); x.fillStyle = cols[i % cols.length]; x.fill(outline(scraps[i % 3].map(([a, b]) => [a * s, b * s])));
    c.className = 'p'; c.style.zIndex = 10; $('#stage').append(c);
    const a = -TAU / 4 + (q() - .5) * 2.4, v = L.R * (.5 + q() * .9), dx = Math.cos(a) * v * 1.25, dy = Math.sin(a) * v - L.R * .2;
    const r = q() * 9 - 4.5, ms = 1900 + q() * 1300;
    c.animate([
      { transform: tf([x0, y0 - L.R * .2]), easing: 'steps(5,end)' },
      { transform: tf([x0 + dx, y0 + dy, r], 'scaleY(.5)'), offset: .24, easing: `steps(${Math.round(ms / 90)},end)` },
      { transform: tf([x0 + dx * 1.5, L.H + 40, r * 3], 'scaleY(1)') }
    ], { duration: ms, fill: 'both' }).finished.then(() => c.remove(), () => {});
  }
}

/* clears the stage, then assembles the empty fair piece by piece */
function start() {
  timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf); raf = 0; seats = []; riders = []; fieldNow = -1;
  Object.assign(S, REST, { pending: [] });
  $('#note').hidden = $('#spin').hidden = true; $('#live').textContent = '';
  render(); sky(0, true); label(0); [P.halo, P.arrow, ...P.words, ...P.hello].forEach(hide);
  if (still.matches) { // everything is simply there
    riders.forEach(r => { r.shown = true; }); $('#spin').hidden = false;
    if (!S.touched) [...P.hello, P.arrow].forEach(h => { h.style.visibility = ''; });
    return place(0);
  }

  const t0 = performance.now(), mine = run = {}, { cx, cy, W, H, ground } = L;
  const grow = (now, from, ms) => overshoot(clamp(held(now - t0 - from) / ms, 0, 1));
  P.wheelPop = P.signPop = 0; seats.forEach(s => { s.pop = 0; }); [P.ground, P.stand, P.hub].forEach(hide);
  later(60, () => enter(P.ground, tf([W / 2, H + 30, .04]), tf([W / 2, ground - 5, -.006]), 330, 4));
  later(300, () => enter(P.stand, tf([cx, H]), tf([cx, cy - 6]), 330, 4));
  later(980, () => enter(P.hub, tf([cx, cy, -.6], 'scale(.1)'), tf([cx, cy, .1], 'scale(1.12)'), 250, 3));
  if (!S.touched) {
    P.hello.forEach((_, i) => later(1900 + i * 220, () => {
      if (S.touched) return;
      const h = P.hello[i], [x, y, r] = h.at; // looked up now: a resize may have replaced it
      enter(h, tf([x, y - 20, r + .2], 'scale(1.4)'), tf([x, y, r - .03], 'scale(.96)'), 260, 4);
    }));
    later(2500, () => { if (S.touched) return; enter(P.arrow, tf([cx, cy, -.5], 'scale(.9)'), tf([cx, cy, .06]), 330, 4); });
    later(6500, nudge);
  }
  later(2150, () => {
    if (S.prog >= CLICKS) return;
    $('#spin').hidden = false;
    $('#spin').animate([
      { transform: 'translateY(90px)' }, { transform: 'translateY(-5px)', offset: .75 }, { transform: 'none' }
    ], { duration: 330, easing: 'steps(4,end)' });
  });
  (function build(now) { // the wheel, its cabins, the name and the queue, one after another
    if (run !== mine) return;
    P.wheelPop = grow(now, 560, 420); P.signPop = grow(now, 1620, 330);
    seats.forEach((s, i) => { s.pop = grow(now, 950 + i * 75, 250); });
    riders.forEach((r, i) => { if (!r.shown && now - t0 > 1500 + i * 80) { r.shown = true; r.q = W + r.el.pw; } });
    if (!raf) place(now);
    if (now - t0 < 2300) requestAnimationFrame(build); else { run = null; wake(); }
  })(t0);
}
/* one small push shows that the wheel turns */
function nudge() { if (S.touched || document.hidden) return; S.om = 95; wake(); later(5200, nudge); }
/* first touch: the hello strips are peeled off to make room for the greeting */
function touch() {
  sound.wake(); if (S.touched) return; S.touched = true;
  for (const h of [...P.hello, P.arrow]) {
    if (h.style.visibility === 'hidden' || still.matches) { hide(h); continue; }
    const [x, , r] = h.at, off = tf([x + L.W * .1, -L.H * .4, r + .5]);
    h.animate([{ transform: tf(h.at) }, { transform: off }], { duration: 330, easing: 'steps(4,end)' }).finished.then(() => hide(h), () => {});
  }
}
/* same moment in the story, new window size */
function resized() {
  const greeting = () => [...P.words, ...P.hello, P.arrow], seen = greeting().map(el => el.style.visibility);
  const played = Math.min(S.prog, CLICKS) - S.pending.length;
  run = null; render(); label(played); riders.forEach(r => { r.shown = true; });
  greeting().forEach((el, i) => { el.style.visibility = S.touched && i >= P.words.length ? 'hidden' : seen[i]; });
  for (let n = 1; n <= played; n++) lightMonth(n);
  if (S.done) P.signPop = 1.16; else hide(P.halo);
  place(performance.now()); wake();
}

/* ---------- hands ---------- */
const turn = $('#turn');
const angle = e => Math.atan2(e.clientY - L.cy, e.clientX - L.cx) * 360 / TAU;
turn.addEventListener('pointerdown', e => {
  if (e.button || S.drag || S.prog >= CLICKS && !S.free) return; // nobody pulls the name down before the note is read
  touch();
  S.drag = { id: e.pointerId, a: angle(e), x: e.clientX, y: e.clientY, moved: 0, trail: [], goal: S.auto };
  S.auto = null; S.om = 0;
  try { turn.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  wake();
});
turn.addEventListener('pointermove', e => {
  const d = S.drag; if (!d || d.id !== e.pointerId) return;
  const a = angle(e), da = mod(a - d.a + 180, 360) - 180;
  d.a = a; d.moved += Math.hypot(e.clientX - d.x, e.clientY - d.y); d.x = e.clientX; d.y = e.clientY;
  if (Math.abs(da) < 60) { S.th += da; d.trail.push([e.timeStamp, da]); } // a jump across the hub is not a turn
  d.trail = d.trail.filter(p => e.timeStamp - p[0] < 110); wake();
});
const release = e => {
  sound.wake(); const d = S.drag; if (!d || d.id !== e.pointerId) return; S.drag = null;
  if (d.moved < 8 && e.type === 'pointerup') { S.auto = d.goal; return tap(e); } // quick taps add up
  const ms = Math.max(30, e.timeStamp - (d.trail[0]?.[0] ?? e.timeStamp)), turned = d.trail.reduce((sum, p) => sum + p[1], 0);
  S.om = clamp(turned / ms * 1000, -620, 620); wake(); // the wheel keeps the speed of the hand
};
turn.addEventListener('pointerup', release); turn.addEventListener('pointercancel', release);
/* a tap on a rider makes it jump, on the present or the name throws confetti, anywhere else pushes the wheel one month */
function tap(e) {
  const near = i => {
    const [x, y] = seatAt(i);
    return Math.abs(e.clientX - x) < L.R * .3 && e.clientY < y + L.R * .24 && e.clientY > y - L.R * .55;
  };
  const r = riders.find(v => v.seat != null && near(v.seat));
  if (r) {
    sound.note(riders.indexOf(r), .8); jump(r);
    if (r.key === 'gift') confetti(r.seat);
  } else if (S.done && near(0)) { sound.note(7, .8); confetti(); } else push(1);
}
function push(k) {
  if (S.prog >= CLICKS && !S.free) return;
  S.auto = (Math.round((S.auto ?? S.th) / STEP) + (S.th < 0 && !S.done ? -k : k)) * STEP; wake();
}
function spinAll() {
  touch(); if (S.done) return;
  if (still.matches) { S.th = CLICKS * STEP; while (S.prog < CLICKS) month(++S.prog); P.signPop = 1.16; return place(0); }
  S.auto = (S.th < 0 ? -1 : 1) * CLICKS * STEP; wake();
}
turn.addEventListener('keydown', e => {
  const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key], all = ['Enter', ' ', 'End'].includes(e.key);
  if (!k && !all) return;
  e.preventDefault(); touch(); if (all && !S.done) spinAll(); else push(all ? SEATS : S.done ? k : 1);
});
$('#spin').addEventListener('click', spinAll);
$('#again').addEventListener('click', () => { sound.wake(); start(); turn.focus({ preventScroll: true }); }); // its own button is gone now
$('#mute').addEventListener('click', e => {
  sound.on = !sound.on; e.currentTarget.setAttribute('aria-pressed', sound.on);
  if (sound.on) { sound.wake(); setTimeout(() => sound.note(4, .7), 60); }
});

/* ---------- boot ---------- */
(async () => {
  $('#card').style.background = O.fields[0];
  $('#noteMsg').textContent = CARD.message || O.message; $('#noteFrom').textContent = CARD.from;
  const wait = ms => new Promise(done => setTimeout(done, ms)), el = $('#card');
  const photos = Object.entries(window.PIECES).map(([key, piece]) => {
    const i = img[key] = new Image(); i.src = piece.src; return i.decode();
  });
  let lettered = false;
  const fonts = Promise.allSettled([
    document.fonts.load('400 40px Rakkas', 'كل عام' + NAME + CARD.from),
    document.fonts.load('500 18px "Noto Naskh Arabic"', 'عام' + CARD.message)
  ]).then(() => { lettered = true; });
  await Promise.all([...photos, Promise.race([fonts, wait(2500)])]);
  while (!el.clientWidth) await wait(100); // opened in a hidden tab or pane
  start();
  if (!lettered) fonts.then(async () => { while (run) await wait(200); resized(); }); // slow connection: letter it again once the fonts are here

  const size = () => el.clientWidth + 'x' + el.clientHeight; let now = size(), timer = 0;
  new ResizeObserver(() => {
    clearTimeout(timer); timer = setTimeout(() => { if (size() !== now) { now = size(); resized(); } }, 140);
  }).observe(el);
})();
})();
