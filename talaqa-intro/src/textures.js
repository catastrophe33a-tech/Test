import * as THREE from 'three';
import { rng, clamp, lerp } from './rng.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tex = (c, srgb, rep) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = 8; return t; };

function noise(size, cells, r) { // ضوضاء ناعمة تتكرر بلا حافة
  const g = Array.from({ length: cells * cells }, r), out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = x / size * cells, fy = y / size * cells, ix = fx | 0, iy = fy | 0;
    let u = fx - ix, v = fy - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = g[iy * cells + ix], b = g[iy * cells + (ix + 1) % cells], c = g[((iy + 1) % cells) * cells + ix], d = g[((iy + 1) % cells) * cells + (ix + 1) % cells];
    out[y * size + x] = lerp(lerp(a, b, u), lerp(c, d, u), v);
  }
  return out;
}

export function paper() {
  const S = 2048, r = rng(5), h = new Float32Array(S * S);
  for (const [c, a] of [[6, .3], [40, .12], [160, .12], [512, .2], [1024, .26]]) { const n = noise(S, c, r); for (let i = 0; i < h.length; i++) h[i] += n[i] * a; }
  const cc = canvas(S, S), bc = canvas(S, S), x = cc.getContext('2d'), b = bc.getContext('2d');
  const ci = x.createImageData(S, S), bi = b.createImageData(S, S);
  for (let i = 0; i < h.length; i++) {
    const k = 0.93 + h[i] * 0.12;
    ci.data.set([222 * k, 221 * k, 216 * k, 255], i * 4);
    const q = 70 + h[i] * 120; bi.data.set([q, q, q, 255], i * 4);
  }
  x.putImageData(ci, 0, 0); b.putImageData(bi, 0, 0);
  // ألياف
  for (let i = 0; i < 1500; i++) {
    const px = r() * S, py = r() * S, a = r() * 7, l = 6 + r() * 22;
    x.strokeStyle = r() < .5 ? 'rgba(90,86,80,.13)' : 'rgba(255,255,255,.25)'; x.lineWidth = .7 + r() * .7;
    x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l, py + Math.sin(a) * l, px + Math.cos(a + .8) * l * 1.4, py + Math.sin(a + .8) * l * 1.4); x.stroke();
  }
  // طيّات
  for (let i = 0; i < 9; i++) {
    let px = r() * S, py = r() * S; const a = r() * Math.PI; const n = 14 + r() * 20;
    for (const [w, al, col] of [[26, .10, 0], [9, .22, 255]]) {
      let X = px, Y = py, A = a; b.strokeStyle = `rgba(${col},${col},${col},${al})`; b.lineWidth = w; b.lineJoin = 'round'; b.beginPath(); b.moveTo(X, Y);
      const q = rng(i * 31 + 3); for (let k = 0; k < n; k++) { A += (q() - .5) * .35; X += Math.cos(A) * 34; Y += Math.sin(A) * 34; b.lineTo(X, Y); } b.stroke();
    }
  }
  return { map: tex(cc, true, true), bump: tex(bc, false, true) };
}

export function paint() { // صبغ أزرق بفرشة، وبيه خطوط الشعر
  const S = 1024, r = rng(9), c = canvas(S, S), b = canvas(S, S), x = c.getContext('2d'), y = b.getContext('2d');
  x.fillStyle = '#1c43c4'; x.fillRect(0, 0, S, S); y.fillStyle = '#808080'; y.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) {
    const px = r() * S, py = r() * S, l = 160 + r() * 420, w = 22 + r() * 44, a = -1.25 + (r() - .5) * .5, t = r();
    for (let k = 0; k < 16; k++) {
      const o = (k / 16 - .5) * w, dx = -Math.sin(a) * o, dy = Math.cos(a) * o, s = r() * 40, e = l - r() * 60, v = r();
      x.strokeStyle = t < .5 ? `rgba(${12 + v * 14},${40 + v * 16},${150 + v * 30},.16)` : `rgba(${50 + v * 30},${95 + v * 35},${225 + v * 25},.15)`;
      y.strokeStyle = v < .5 ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.14)';
      for (const g of [x, y]) for (const ox of [0, -S, S]) { g.lineWidth = 1 + v * 2.4; g.beginPath(); g.moveTo(px + dx + Math.cos(a) * s + ox, py + dy + Math.sin(a) * s); g.lineTo(px + dx + Math.cos(a) * e + ox, py + dy + Math.sin(a) * e); g.stroke(); }
    }
  }
  return { map: tex(c, true, true), bump: tex(b, false, true) };
}

export function plaster() {
  const S = 512, r = rng(13), c = canvas(S, S), x = c.getContext('2d'), d = x.createImageData(S, S), n1 = noise(S, 90, r), n2 = noise(S, 256, r);
  for (let i = 0; i < S * S; i++) { const k = 120 + 120 * (n1[i] * .55 + n2[i] * .45); d.data.set([k, k, k, 255], i * 4); }
  x.putImageData(d, 0, 0); return tex(c, false, true);
}

export function metal() { // خدوش وبصمات، حتى الدوران يبين
  const W = 2048, H = 1024, r = rng(21), c = canvas(W, H), b = canvas(W, H), x = c.getContext('2d'), y = b.getContext('2d');
  x.fillStyle = 'rgb(255,62,255)'; x.fillRect(0, 0, W, H); y.fillStyle = '#808080'; y.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) { const px = r() * W, py = r() * H, R = 40 + r() * 150, g = x.createRadialGradient(px, py, 0, px, py, R); g.addColorStop(0, `rgba(255,${120 + r() * 70 | 0},255,.55)`); g.addColorStop(1, 'rgba(255,120,255,0)'); x.fillStyle = g; x.fillRect(px - R, py - R, 2 * R, 2 * R); }
  for (let i = 0; i < 520; i++) {
    const px = r() * W, py = r() * H, a = r() < .6 ? (r() - .5) * .5 : r() * 6.3, l = 8 + r() * r() * 190;
    x.strokeStyle = `rgba(255,${130 + r() * 90 | 0},255,${.25 + r() * .5})`; y.strokeStyle = `rgba(0,0,0,${.1 + r() * .35})`;
    for (const g of [x, y]) { g.lineWidth = .8 + r() * 1.6; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); g.stroke(); }
  }
  for (let i = 0; i < 16; i++) { const px = r() * W, py = r() * H, R = 14 + r() * 34, g = y.createRadialGradient(px, py, 0, px, py, R); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); y.fillStyle = g; y.fillRect(px - R, py - R, 2 * R, 2 * R); }
  return { rough: tex(c, false, true), bump: tex(b, false, true) };
}

export function puff() {
  const S = 256, r = rng(3), n = noise(S, 7, r), m = noise(S, 22, r), c = canvas(S, S), x = c.getContext('2d'), d = x.createImageData(S, S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = j * S + i, R = Math.hypot(i - S / 2, j - S / 2) / (S / 2); const a = clamp((1 - R) * 1.5) * clamp(n[k] * .9 + m[k] * .6 - .28); d.data.set([255, 255, 255, 255 * a * clamp((1 - R) * 4)], k * 4); }
  x.putImageData(d, 0, 0); return tex(c, false);
}

// تخطيط القلم: خطوط مهزوزة تنرسم، وثلاث نسخ تتبدل حتى "ترجف" مثل رسم الإيد
export class Sketch {
  constructor(letters, W, pathY) {
    this.x0 = -1.6; this.y0 = -1.5; this.w = W + 3.2; this.h = 4;
    this.k = 4096 / this.w; this.c = canvas(4096, Math.round(this.h * this.k)); this.g = this.c.getContext('2d');
    this.t = tex(this.c, true); this.key = '';
    const grain = canvas(512, 512), gx = grain.getContext('2d'), d = gx.createImageData(512, 512), r = rng(8);
    for (let i = 0; i < 512 * 512; i++) d.data[i * 4 + 3] = r() < .36 ? 50 + r() * 190 : 0;
    gx.putImageData(d, 0, 0); this.grain = grain;
    this.strokes = [];
    const line = (a, b, t0, t1, o = {}) => this.strokes.push({ p: [a, b], t0, t1, ...o });
    line([-.75, 0], [W + .8, .012], 0, .35); line([W + .7, 1.012], [-.6, .995], .08, .45);
    line([-1.1, .5], [W + 1.1, .505], .2, .6, { dash: true, a: .5 });
    letters.forEach((L, i) => {
      const t = .12 + i * .1;
      line([L.box.x0, -.28], [L.box.x0 + .01, 1.3], t, t + .16, { a: .42 }); line([L.box.x1, 1.25], [L.box.x1 - .012, -.22], t + .05, t + .2, { a: .42 });
      for (const p of L.poly) for (const ring of p) this.strokes.push({ p: ring, t0: t + .05, t1: t + .4, a: 1, w: 2.6, over: 2 });
    });
    // خط قياس الارتفاع، وعلامات يدوية
    line([-.95, 0], [-.95, 1], .5, .7); line([-1.03, .9], [-.95, 1], .68, .74); line([-.87, .9], [-.95, 1], .7, .76); line([-1.03, .1], [-.95, 0], .7, .76); line([-.87, .1], [-.95, 0], .72, .78);
    line([0, -.52], [W, -.5], .55, .9); line([0, -.6], [0, -.42], .5, .56); line([W, -.6], [W, -.42], .86, .92);
    const q = rng(4); for (let i = 0; i < 9; i++) line([W + .25 + i * .06, -.95 + q() * .05], [W + .42 + i * .06, -.68 + q() * .08], .8 + i * .015, .83 + i * .015, { a: .7 });
    this.pathY = pathY; this.letters = letters;
  }
  draw(prog, hatch, variant, burst, bx) {
    const key = [prog.toFixed(3), hatch.toFixed(3), variant, burst.toFixed(2)].join(); if (key === this.key) return; this.key = key;
    const { g, k } = this, X = (x) => (x - this.x0) * k, Y = (y) => this.c.height - (y - this.y0) * k;
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#3a3b40'; g.clearRect(0, 0, 4096, this.c.height); g.lineCap = 'round'; g.lineJoin = 'round';
    const pen = (pts, f, o, seed) => {
      if (f <= 0) return;
      for (let pass = 0; pass < (o.over || 1); pass++) {
        const r = rng(seed * 97 + pass * 13 + variant * 7), ph = r() * 9, off = pass * .012;
        // إعادة تقسيم الخط
        let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        const lim = L * f; let run = 0; g.strokeStyle = `rgba(${o.c || '38,40,48'},${(o.a ?? .75) * (pass ? .55 : 1)})`; g.lineWidth = (o.w || 1.5) * k / 230;
        g.setLineDash(o.dash ? [k * .07, k * .045] : []); g.beginPath();
        let first = true;
        for (let i = 1; i < pts.length && run < lim; i++) {
          const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / .06));
          for (let j = first ? 0 : 1; j <= n; j++) {
            const s = run + l * j / n; if (s > lim) break;
            const w = .0035, x = a[0] + (b[0] - a[0]) * j / n + w * Math.sin(s * 9 + ph) + (r() - .5) * .003 + off, y = a[1] + (b[1] - a[1]) * j / n + w * Math.sin(s * 11 + ph * 2) + (r() - .5) * .003 - off * .7;
            first ? g.moveTo(X(x), Y(y)) : g.lineTo(X(x), Y(y)); first = false;
          }
          run += l;
        }
        g.stroke();
      }
    };
    this.strokes.forEach((s, i) => pen(s.p, clamp((prog - s.t0) / (s.t1 - s.t0)), s, i + 1));
    if (hatch > 0) this.letters.forEach((L, i) => { // تظليل أزرق سريع، يطلع شوية برا الخط
      const f = clamp(hatch * 1.9 - i * .18); if (f <= 0) return;
      g.save(); g.beginPath(); const j = rng(60 + i);
      for (const p of L.poly) for (const ring of p) { ring.forEach((q, n) => { const X1 = X(q[0] + .012 * Math.sin(n * 1.3)), Y1 = Y(q[1] + .012 * Math.cos(n * 1.7)); n ? g.lineTo(X1, Y1) : g.moveTo(X1, Y1); }); g.closePath(); }
      g.clip('evenodd');
      const pts = []; const { x0, x1, y0, y1 } = L.box; let up = false;
      for (let u = x0 - .75; u < x1 + .1; u += .034 + j() * .016) { const a = [u + j() * .03, y0 - .05 - j() * .04], b = [u + .72 + j() * .04, y1 + .05 + j() * .04]; up ? pts.push(b, a) : pts.push(a, b); up = !up; }
      pen(pts, f, { w: 5.2, a: .95, c: '28,62,190' }, 700 + i); g.restore();
    });
    if (burst > 0) { // خطوط اصطدام مرسومة باليد
      const r = rng(500 + variant);
      for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 + (r() - .5) * .16; if (Math.abs(Math.sin(a)) < .22) continue; const R = .62 + r() * .1, l = (.22 + r() * .5) * burst; pen([[bx + Math.cos(a) * R, this.pathY + Math.sin(a) * R], [bx + Math.cos(a) * (R + l), this.pathY + Math.sin(a) * (R + l)]], 1, { w: 2.6, a: 1 }, 900 + i); }
    }
    g.setLineDash([]); g.globalCompositeOperation = 'destination-out'; g.fillStyle = g.createPattern(this.grain, 'repeat'); g.fillRect(0, 0, 4096, this.c.height);
    this.t.needsUpdate = true;
  }
}

export function smear(W) { // مسحوق أزرق يلزگ بالورقة على طول المسار
  const c = canvas(2048, 512), g = c.getContext('2d'), r = rng(17);
  for (let i = 0; i < 9000; i++) {
    const x = r() * 2048, y = 256 + (r() + r() + r() + r() - 2) * 130, blue = r() < .72;
    g.fillStyle = blue ? `rgba(28,67,196,${.1 + r() * .5})` : `rgba(255,255,255,${.3 + r() * .6})`;
    const s = .5 + r() * r() * r() * 5; g.beginPath(); g.ellipse(x, y, s * (1 + r() * 2), s, 0, 0, 7); g.fill();
  }
  return tex(c, true);
}
