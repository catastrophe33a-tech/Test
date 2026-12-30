import * as THREE from 'three';
import opentype from 'opentype.js';
import pc from 'polygon-clipping';
import { Delaunay } from 'd3-delaunay';
import { rng } from './rng.js';

export const DEPTH = 0.2, Z0 = 0.05, PATH_Y = 0.47, PATH_Z = 0.23;

const wob = (x, y) => [
  0.013 * (Math.sin(x * 41 + y * 23) + Math.sin(y * 67 - x * 31 + 2) * 0.7),
  0.013 * (Math.sin(y * 43 - x * 19 + 1) + Math.sin(x * 71 + y * 29 + 4) * 0.7),
];

function contours(cmds) {
  const out = []; let c = [], x = 0, y = 0;
  const N = 10, flush = () => { c = c.filter((p, i) => !i || Math.hypot(p[0] - c[i - 1][0], p[1] - c[i - 1][1]) > 0.5); if (c.length > 1 && Math.hypot(c[0][0] - c.at(-1)[0], c[0][1] - c.at(-1)[1]) < 0.5) c.pop(); if (c.length > 2) out.push(c); c = []; };
  for (const k of cmds) {
    if (k.type === 'M') { flush(); c = [[k.x, k.y]]; }
    else if (k.type === 'L') c.push([k.x, k.y]);
    else if (k.type === 'Q') for (let i = 1; i <= N; i++) { const t = i / N, u = 1 - t; c.push([u*u*x + 2*u*t*k.x1 + t*t*k.x, u*u*y + 2*u*t*k.y1 + t*t*k.y]); }
    else if (k.type === 'C') for (let i = 1; i <= N; i++) { const t = i / N, u = 1 - t; c.push([u*u*u*x + 3*u*u*t*k.x1 + 3*u*t*t*k.x2 + t*t*t*k.x, u*u*u*y + 3*u*u*t*k.y1 + 3*u*t*t*k.y2 + t*t*t*k.y]); }
    else if (k.type === 'Z') flush();
    if (k.x !== undefined) { x = k.x; y = k.y; }
  }
  flush();
  return out;
}

// ينقص الحرف قطع: صغيرة يم مسار الطلقة وأكبر بعيد عنها
function fracture(poly, box, r) {
  const pts = [], { x0, x1, y0, y1 } = box, w = x1 - x0, h = y1 - y0;
  for (let i = 0; i < 170 * Math.max(0.8, w); i++) {
    const g = (r() + r() + r() - 1.5) * 0.36;
    pts.push([x0 + r() * w, PATH_Y + g]);
  }
  for (let i = 0; i < 80 * Math.max(0.8, w); i++) pts.push([x0 + r() * w, y0 + r() * h]);
  const vor = Delaunay.from(pts).voronoi([x0 - 0.1, y0 - 0.1, x1 + 0.1, y1 + 0.1]);
  const shards = [];
  for (let i = 0; i < pts.length; i++) {
    const cell = vor.cellPolygon(i); if (!cell) continue;
    const ring = [];
    for (let j = 0; j < cell.length - 1; j++) {
      const [a, b] = [cell[j], cell[j + 1]];
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.035));
      // نفس الترتيب للقطعتين المتجاورتين حتى تتطابق الحافة
      for (let k = 0; k < n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, d = wob(x, y); ring.push([x + d[0], y + d[1]]); }
    }
    ring.push(ring[0]);
    let res; try { res = pc.intersection(poly, [ring]); } catch { continue; }
    for (const p of res) shards.push(p);
  }
  return shards;
}

const area = (r) => { let s = 0; for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return s / 2; };

function segDist(p, segs) {
  let m = 1e9;
  for (const [a, b] of segs) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1e-9;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l));
    m = Math.min(m, Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t));
    if (m < 0.002) return m;
  }
  return m;
}

// وجه مصبوغ + حافة مصبوغة + كسر جبس أبيض، كل واحد مادة
function prism(poly, segs, cx, cy) {
  const V2 = (r) => r.slice(0, -1).map((p) => new THREE.Vector2(p[0], p[1]));
  let outer = V2(poly[0]); if (area(poly[0]) < 0) outer.reverse();
  const holes = poly.slice(1).map((h) => { const v = V2(h); if (area(h) > 0) v.reverse(); return v; });
  const tris = THREE.ShapeUtils.triangulateShape(outer, holes), all = [outer, ...holes].flat();
  const pos = [], nor = [], uv = [], g = [[], [], []];
  const put = (x, y, z, n, m) => { g[m].push(pos.length / 3); pos.push(x - cx, y - cy, z - DEPTH / 2); nor.push(...n); uv.push(x, y); };
  for (const t of tris) for (const i of t) put(all[i].x, all[i].y, DEPTH, [0, 0, 1], 0);
  for (const t of tris) for (const i of [t[2], t[1], t[0]]) put(all[i].x, all[i].y, 0, [0, 0, -1], 1);
  for (const r of [outer, ...holes]) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b.x - a.x, b.y - a.y); if (l < 1e-6) continue;
    const n = [(b.y - a.y) / l, -(b.x - a.x) / l, 0];
    const m = segs && segDist([(a.x + b.x) / 2, (a.y + b.y) / 2], segs) < 0.003 ? 1 : 2;
    put(a.x, a.y, 0, n, m); put(b.x, b.y, 0, n, m); put(b.x, b.y, DEPTH, n, m);
    put(a.x, a.y, 0, n, m); put(b.x, b.y, DEPTH, n, m); put(a.x, a.y, DEPTH, n, m);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(g.flat()); let o = 0;
  g.forEach((a, i) => { if (a.length) geo.addGroup(o, a.length, i); o += a.length; });
  return geo;
}

export function buildLetters(buf, word, gapFix = 0) {
  const font = opentype.parse(buf), r = rng(77);
  const ref = font.charToGlyph(word[2]).getPath(0, 0, 1000).getBoundingBox();
  const k = 1 / (ref.y2 - ref.y1), base = ref.y2 * k; // المكتبة تقرّب الأرقام، فنقرأ بحجم 1000 ونصغّر
  let pen = 0; const list = [];
  for (const ch of word) {
    const gl = font.charToGlyph(ch);
    const cs = contours(gl.getPath(0, 0, 1000).commands).map((c) => c.map(([x, y]) => [x * k + pen, base - y * k]));
    const poly = pc.xor(...cs.map((c) => [[...c, c[0]]]));
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, hit = 1e9;
    const segs = [];
    for (const p of poly) for (const ring of p) for (let i = 0; i < ring.length - 1; i++) {
      const [a, b] = [ring[i], ring[i + 1]]; segs.push([a, b]);
      x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]);
      if ((a[1] - PATH_Y) * (b[1] - PATH_Y) <= 0) hit = Math.min(hit, a[0], b[0]);
    }
    const box = { x0, x1, y0, y1 };
    // جسم كامل بحافة مدورة شوية
    const shapes = poly.map((p) => { const s = new THREE.Shape(p[0].slice(0, -1).map((q) => new THREE.Vector2(...q))); s.holes = p.slice(1).map((h) => new THREE.Path(h.slice(0, -1).map((q) => new THREE.Vector2(...q)))); return s; });
    const B = 0.012;
    const solid = new THREE.ExtrudeGeometry(shapes, { depth: DEPTH - B, bevelEnabled: true, bevelThickness: B, bevelSize: B * 0.8, bevelOffset: -B * 0.4, bevelSegments: 3 });
    const shards = fracture(poly, box, r).filter((p) => Math.abs(area(p[0])) > 2e-5).map((p) => {
      const c = p[0].reduce((s, q) => [s[0] + q[0] / p[0].length, s[1] + q[1] / p[0].length], [0, 0]);
      return { c, a: Math.abs(area(p[0])), geo: prism(p, segs, c[0], c[1]) };
    });
    list.push({ ch, poly, box, hit, solid, shards });
    pen += gl.advanceWidth * 1000 * k / font.unitsPerEm + gapFix;
  }
  const shift = list[0].box.x0, W = list.at(-1).box.x1 - shift;
  return { list, shift, W };
}
