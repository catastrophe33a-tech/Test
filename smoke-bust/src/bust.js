// createBustModel() returns a THREE.Group. One unit is roughly 10 cm; +Y is up, +Z is the way the face looks.
import * as THREE from 'three';
import { capsule, clamp, ellipsoid, gradient, march, meshSDF, mix, rng, smax, smin, smooth } from './sdf.js';
import { createMaterials } from './materials.js';

const lin = hex => new THREE.Color(hex).toArray();
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const norm = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

/* ---------- head ---------- */
export function headSDF(x, y, z) {
  const a = Math.abs(x);
  let d = ellipsoid(a, y, z, 0, 0.36, -0.12, 0.76, 0.84, 0.97);                 // cranium
  d = smin(d, ellipsoid(a, y, z, 0, -0.2, 0.22, 0.6, 0.84, 0.63), 0.22);        // face mass
  d = smin(d, capsule(a, y, z, 0.43, -0.5, 0.04, 0.14, -0.97, 0.5, 0.13, 0.15), 0.3); // jaw
  d = smin(d, ellipsoid(a, y, z, 0, -1.0, 0.6, 0.2, 0.15, 0.17), 0.18);         // chin
  d = smin(d, ellipsoid(a, y, z, 0.41, -0.2, 0.52, 0.17, 0.15, 0.2), 0.24);     // cheekbone
  d = smin(d, capsule(a, y, z, 0.08, 0.17, 0.77, 0.52, 0.2, 0.55, 0.085), 0.16); // brow ridge
  d = smax(d, -ellipsoid(a, y, z, 0.31, 0.0, 0.93, 0.2, 0.12, 0.17), 0.13);     // eye socket
  d = smin(d, ellipsoid(a, y, z, 0.31, -0.01, 0.64, 0.155, 0.115, 0.13), 0.04); // closed lid
  d = smin(d, capsule(a, y, z, 0, 0.12, 0.8, 0, -0.33, 1.03, 0.062, 0.088), 0.12); // nose bridge
  d = smin(d, ellipsoid(a, y, z, 0, -0.365, 1.02, 0.095, 0.082, 0.1), 0.07);    // nose tip
  d = smin(d, ellipsoid(a, y, z, 0.105, -0.4, 0.92, 0.062, 0.056, 0.085), 0.06); // wing
  d = smax(d, -ellipsoid(a, y, z, 0.062, -0.475, 0.985, 0.032, 0.04, 0.05), 0.03); // nostril
  d = smin(d, ellipsoid(a, y, z, 0, -0.64, 0.66, 0.32, 0.2, 0.2), 0.16);        // mouth mound
  d = smin(d, ellipsoid(a, y, z, 0.045, -0.662, 0.838, 0.14, 0.032, 0.05), 0.05); // upper lip
  d = smin(d, ellipsoid(a, y, z, 0, -0.762, 0.822, 0.13, 0.042, 0.058), 0.055);   // lower lip
  d = smax(d, -ellipsoid(a, y, z, 0, -0.711, 0.91, 0.12, 0.016, 0.1), 0.025);   // parted mouth
  d = smin(d, capsule(a, y, z, 0, -0.55, -0.22, 0, -2.0, -0.42, 0.5, 0.56), 0.2); // neck
  d = smin(d, capsule(a, y, z, 0.36, -1.0, -0.12, 0.1, -1.75, 0.16, 0.06, 0.08), 0.2); // neck tendon
  // ear, in its own leaning frame
  const ex = a - 0.8, ey = y + 0.1, ez = z + 0.1;
  if (Math.hypot(ex, ey, ez) < 0.75) {
    const u = ez * 0.92 - ey * 0.18 - ex * 0.45, w = ex * 0.88 + ez * 0.42, v = ey * 0.98 + ez * 0.18;
    let e = ellipsoid(w, v, u, 0, 0, 0, 0.06, 0.29, 0.18);
    e = smax(e, -ellipsoid(w, v, u, 0.07, -0.02, 0.03, 0.06, 0.19, 0.1), 0.035);
    const taper = 1 - 0.25 * smooth(0, -0.3, v), ring = Math.hypot(Math.hypot(v / (0.27 * taper), u / (0.17 * taper)) * 0.2 - 0.2, w - 0.045) - 0.03;
    if (!(v < -0.12 && u > 0)) e = smin(e, ring, 0.04);
    e = smin(e, ellipsoid(w, v, u, 0.02, -0.24, 0.02, 0.05, 0.075, 0.075), 0.05);
    d = smin(d, e, 0.07);
  }
  return d;
}

const hairline = a => 0.74 - (a > 0.2 ? 0.55 * Math.pow((a - 0.2) / 0.45, 1.25) : 0);
/** 1 where hair grows, with a soft edge. */
export function hairMask(x, y, z) {
  const a = Math.abs(x);
  const front = smooth(-0.03, 0.05, y - hairline(a));
  const burn = smooth(-0.26, -0.14, y) * smooth(0.27, 0.17, z);
  const over = smooth(0.2, 0.3, y);
  const back = smooth(-0.8, -0.6, y);
  const sideOrFront = mix(burn, front, smooth(0.12, 0.26, z));
  return mix(mix(back, over, smooth(-0.27, -0.2, z)), sideOrFront, smooth(-0.04, 0.03, z));
}

const SKIN = { base: lin('#c39a80'), warm: lin('#b5735c'), lip: lin('#a06456'), stubble: lin('#7d5a49'), scalp: lin('#15100d'), shade: lin('#a67c64') };
function skinColour(x, y, z) {
  const a = Math.abs(x);
  let c = SKIN.base;
  c = mix3(c, SKIN.warm, 0.42 * Math.exp(-(((a - 0.42) / 0.2) ** 2 + ((y + 0.27) / 0.18) ** 2)) * smooth(0.2, 0.6, z));
  c = mix3(c, SKIN.warm, 0.4 * Math.exp(-((a / 0.17) ** 2 + ((y + 0.38) / 0.14) ** 2)) * smooth(0.7, 0.95, z));
  c = mix3(c, SKIN.warm, 0.6 * smooth(0.74, 0.86, a) * smooth(-0.5, -0.35, y));
  const beard = smooth(-0.42, -0.62, y) * smooth(-1.32, -1.12, y) * smooth(-0.05, 0.25, z) * (1 - smooth(0.02, 0.2, -y - 1.15));
  c = mix3(c, SKIN.stubble, 0.55 * beard);
  const lip = smooth(1.12, 0.86, Math.hypot(a / 0.2, (y + 0.713) / 0.082)) * smooth(0.8, 0.84, z);
  c = mix3(c, SKIN.lip, 0.85 * lip);
  c = mix3(c, SKIN.shade, 0.5 * smooth(-1.05, -1.3, y));
  return mix3(c, SKIN.scalp, 0.93 * hairMask(x, y, z));
}

/* ---------- hair strands ---------- */
class StrandBuilder {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  add(points, width, normal, colour, twist) {
    const base = this.p.length / 3, last = points.length - 1;
    for (let s = 0; s <= last; s++) {
      const q = points[s], r = points[Math.min(s + 1, last)], o = points[Math.max(s - 1, 0)];
      const t = norm([r[0] - o[0], r[1] - o[1], r[2] - o[2]]);
      const b = norm([t[1] * normal[2] - t[2] * normal[1], t[2] * normal[0] - t[0] * normal[2], t[0] * normal[1] - t[1] * normal[0]]);
      const side = norm([b[0] + normal[0] * twist, b[1] + normal[1] * twist, b[2] + normal[2] * twist]);
      const w = width * (s === last ? 0.12 : 1 - 0.55 * (s / last) ** 2), lit = 0.72 + 0.5 * (s / last);
      const dot = normal[0] * t[0] + normal[1] * t[1] + normal[2] * t[2];
      const nn = norm([normal[0] - t[0] * dot * 0.85, normal[1] - t[1] * dot * 0.85, normal[2] - t[2] * dot * 0.85]);
      for (const k of [-1, 1]) {
        this.p.push(q[0] + side[0] * w * k, q[1] + side[1] * w * k, q[2] + side[2] * w * k);
        const m = norm([nn[0] + side[0] * k * 0.45, nn[1] + side[1] * k * 0.45, nn[2] + side[2] * k * 0.45]);
        this.n.push(...m); this.c.push(colour[0] * lit, colour[1] * lit, colour[2] * lit);
      }
      if (s < last) { const v = base + s * 2; this.i.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
}

function growPath(root, n, length, flow, segments, lift0) {
  const pts = [root.slice()], p = root.slice(), step = length / segments;
  for (let s = 1; s <= segments; s++) {
    const t = s / segments, lift = lift0 * (1 - t) ** 1.4 + 0.02;
    const d = norm([n[0] * lift + flow[0] * (0.35 + t), n[1] * lift + flow[1] * (0.35 + t) - 0.35 * t * t, n[2] * lift + flow[2] * (0.35 + t)]);
    p[0] += d[0] * step; p[1] += d[1] * step; p[2] += d[2] * step;
    const h = headSDF(...p);
    if (h < 0.03) { const g = gradient(headSDF, ...p); for (let i = 0; i < 3; i++) p[i] += g[i] * (0.03 - h); }
    pts.push(p.slice());
  }
  return pts;
}
function hairStyle(p) {
  const nape = smooth(-0.35, -0.8, p[2]), top = smooth(0.42, 0.86, p[1]), fore = smooth(-0.2, 0.65, p[2]);
  const flowTop = [0.2 + p[0] * 0.5, 0.34 + 0.34 * fore, -0.85 + 0.2 * fore], flowSide = [Math.sign(p[0]) * 0.02, 0.18 * smooth(-0.3, 0.3, p[1]) - 0.3 * smooth(-0.1, -0.6, p[1]) - 0.95 * nape, -0.9 + 0.75 * nape];
  return { flow: norm(mix3(flowSide, flowTop, top)), length: mix(mix(0.12, 0.25, smooth(-0.3, 0.45, p[1])), 0.52 + 0.2 * fore, top), lift: mix(0.3, 0.88, top) };
}

function createHair(count) {
  const r = rng(11), out = new StrandBuilder(), guides = [], centre = [0, 0.3, -0.1];
  const root = () => {
    for (;;) {
      const u = r() * 2 - 1, th = r() * Math.PI * 2, s = Math.sqrt(1 - u * u), d = [s * Math.cos(th), u, s * Math.sin(th)];
      if (d[1] < -0.8) continue;
      const p = march(headSDF, [centre[0] + d[0] * 1.9, centre[1] + d[1] * 1.9, centre[2] + d[2] * 1.9], [-d[0], -d[1], -d[2]]);
      if (!p || (Math.abs(p[0]) > 0.7 && ((p[1] + 0.1) / 0.36) ** 2 + ((p[2] + 0.12) / 0.2) ** 2 < 1) || hairMask(...p) < 0.25 + r() * 0.6) continue;
      return p;
    }
  };
  const segs = 6;
  for (let i = 0; i < 640; i++) {
    const p = root(), n = gradient(headSDF, ...p), h = hairStyle(p);
    const f = norm([h.flow[0] + (r() - 0.5) * 0.4, h.flow[1] + (r() - 0.5) * 0.3, h.flow[2] + (r() - 0.5) * 0.3]);
    guides.push({ p, path: growPath(p, n, h.length * (0.85 + r() * 0.35), f, segs, h.lift) });
  }
  const dark = lin('#120d0a'), light = lin('#40302a');
  for (let i = 0; i < count; i++) {
    const p = root(), n = gradient(headSDF, ...p), h = hairStyle(p);
    let g = guides[0], best = 9;
    for (const q of guides) { const d = (q.p[0] - p[0]) ** 2 + (q.p[1] - p[1]) ** 2 + (q.p[2] - p[2]) ** 2; if (d < best) { best = d; g = q; } }
    const f = norm([h.flow[0] + (r() - 0.5) * 0.22, h.flow[1] + (r() - 0.5) * 0.22, h.flow[2] + (r() - 0.5) * 0.22]);
    const path = growPath(p, n, h.length * (0.75 + r() * 0.4), f, segs, h.lift), pull = r() < 0.12 ? 0.1 : 0.55;
    for (let s = 1; s <= segs; s++) { const k = pull * (s / segs) ** 1.2; for (let a = 0; a < 3; a++) path[s][a] = mix(path[s][a], g.path[s][a], k); }
    out.add(path, 0.006 + r() * 0.0045, n, mix3(dark, light, r() ** 2 * 0.8), (r() - 0.5) * 1.1);
  }
  return out.build();
}

function createFacialHair() {
  const r = rng(5), out = new StrandBuilder(), dark = lin('#1b110b'), mid = lin('#3a2619');
  const hair = (x, y, dir, len, w, lift = 0.25) => {
    const p = march(headSDF, [x, y, 1.6], [0, 0, -1]);
    if (!p) return;
    const n = gradient(headSDF, ...p), pts = [p], d = norm([dir[0] + (r() - 0.5) * 0.35, dir[1] + (r() - 0.5) * 0.35, 0]);
    for (let s = 1; s <= 3; s++) {
      const q = pts[s - 1], k = len / 3, m = [q[0] + d[0] * k + n[0] * k * lift, q[1] + d[1] * k + n[1] * k * lift, q[2] + d[2] * k + n[2] * k * lift];
      const h = headSDF(...m); if (h < 0.008) { const g = gradient(headSDF, ...m); for (let a = 0; a < 3; a++) m[a] += g[a] * (0.008 - h); }
      pts.push(m);
    }
    out.add(pts, w, n, mix3(dark, mid, r() * 0.7), (r() - 0.5));
  };
  for (const s of [-1, 1]) {
    for (let i = 0; i < 620; i++) { // eyebrow
      const t = r(), x = mix(0.12, 0.62, t), arch = 0.205 + 0.085 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.05)) - 0.05 * smooth(0.7, 1, t);
      hair(s * x, arch + (r() - 0.5) * mix(0.095, 0.03, t ** 1.5), [s * 1, mix(0.75, -0.25, t)], 0.085, 0.0048);
    }
    for (let i = 0; i < 1300; i++) { // moustache
      const t = r(), x = 0.245 * t, mid = -0.572 - 0.06 * t ** 2, h = mix(0.07, 0.035, t);
      hair(s * x, mid + (r() - 0.5) * h, [s * mix(0.2, 0.75, t), -0.8], 0.045, 0.0026, 0.4);
    }
    for (let i = 0; i < 2200; i++) { // chin and jaw
      const t = r(), x = mix(0, 0.46, t), y = -1.05 + 0.3 * (t ** 2) + (r() - 0.5) * 0.19;
      if (r() > mix(1, 0.35, t)) continue;
      hair(s * x, y, [s * 0.3, -0.9], 0.022, 0.0019);
    }
    for (let i = 0; i < 60; i++) hair(s * (r() - r()) * 0.07, -0.86 - (r() - r()) * 0.04, [0, -1], 0.022, 0.002); // under the lip
  }
  return out.build();
}

/* ---------- sunglasses ---------- */
function lensOutline() {
  // Square aviator: wide flat top, softer outer drop. Listed for the lens on +X, starting top inner.
  const k = [[-0.27, 0.235], [0, 0.262], [0.24, 0.235], [0.305, 0.16], [0.3, -0.02], [0.262, -0.18], [0.16, -0.262], [-0.02, -0.268], [-0.17, -0.215], [-0.262, -0.09], [-0.3, 0.07], [-0.312, 0.175]];
  return new THREE.CatmullRomCurve3(k.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal');
}
function createGlasses(m) {
  const g = new THREE.Group(); g.name = 'sunglasses';
  const tube = (pts, rad, seg = 40) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, rad, 10), m.gold);
  const outline = lensOutline(), bow = (x, y) => -0.16 * (x * x) - 0.08 * y * y;
  for (const s of [-1, 1]) {
    const side = new THREE.Group(); side.name = s < 0 ? 'lens-right' : 'lens-left';
    side.position.set(s * 0.392, -0.02, 1.0); side.rotation.set(-0.06, s * 0.13, 0);
    const pts = outline.getSpacedPoints(120).slice(0, -1).map(p => new THREE.Vector3(p.x * s, p.y, bow(p.x, p.y)));
    side.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 160, 0.0125, 10, true), m.gold));
    const pos = [0, 0, bow(0, 0)], idx = [], rings = 14, n = pts.length;
    for (let k = 1; k <= rings; k++) for (const p of pts) { const f = k / rings; pos.push(p.x * f, p.y * f, bow(p.x * f, p.y * f)); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; s > 0 ? idx.push(0, 1 + j, 1 + i) : idx.push(0, 1 + i, 1 + j);
      for (let k = 0; k < rings - 1; k++) { const a = 1 + k * n + i, b = 1 + k * n + j, c = a + n, d = b + n; s > 0 ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); } }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setIndex(idx); lg.computeVertexNormals();
    const nz = lg.attributes.normal; if (nz.getZ(0) < 0) { for (let i = 0; i < nz.count; i++) nz.setXYZ(i, -nz.getX(i), -nz.getY(i), -nz.getZ(i)); const a = lg.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } }
    const lens = new THREE.Mesh(lg, m.lens); lens.renderOrder = 2; side.add(lens);
    g.add(side);
    // hinge block with ridges, then the temple arm back to the ear
    const hinge = new THREE.Group(); hinge.position.set(s * 0.735, 0.09, 0.925); hinge.rotation.y = s * 0.5;
    hinge.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.058, 0.035), m.gold));
    for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.07, 0.045), m.gold); b.position.x = -0.034 + i * 0.022; hinge.add(b); }
    g.add(hinge);
    g.add(tube([[s * 0.775, 0.09, 0.9], [s * 0.815, 0.09, 0.8], [s * 0.835, 0.1, 0.45], [s * 0.835, 0.12, 0.08], [s * 0.83, 0.1, -0.12], [s * 0.81, -0.03, -0.3]], 0.0165, 60));
    // nose pad on a wire
    g.add(tube([[s * 0.115, 0.0, 0.985], [s * 0.1, -0.03, 0.93], [s * 0.105, -0.07, 0.91]], 0.006, 16));
    const pad = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), m.pad); pad.scale.set(0.014, 0.05, 0.028); pad.position.set(s * 0.1, -0.09, 0.905); pad.rotation.z = s * 0.25; g.add(pad);
    const screw = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), m.gold); screw.position.set(s * 0.3, 0.243, 1.0); g.add(screw);
  }
  g.add(tube([[-0.3, 0.247, 0.998], [-0.12, 0.235, 1.025], [0, 0.23, 1.03], [0.12, 0.235, 1.025], [0.3, 0.247, 0.998]], 0.0105)); // brow bar
  g.add(tube([[-0.1, 0.09, 1.005], [-0.05, 0.125, 1.03], [0, 0.135, 1.036], [0.05, 0.125, 1.03], [0.1, 0.09, 1.005]], 0.0135)); // bridge
  return g;
}

/* ---------- clothes ---------- */
const FLOOR = -3.5;
function torso(x, y, z) {
  const a = Math.abs(x);
  let d = ellipsoid(a, y, z, 0, -3.1, -0.3, 1.62, 1.55, 0.86);
  d = smin(d, capsule(a, y, z, 0.2, -1.85, -0.5, 1.5, -2.32, -0.42, 0.42, 0.48), 0.4);
  d = smin(d, capsule(a, y, z, 1.68, -2.52, -0.36, 1.92, -4.4, -0.2, 0.55, 0.5), 0.3);
  d = smin(d, ellipsoid(a, y, z, 0.62, -2.75, 0.16, 0.75, 0.62, 0.42), 0.4);
  return d;
}
const wave = (x, y, z) => Math.sin(x * 5.1 + Math.sin(y * 3.7 + z) * 1.6) * Math.sin(y * 4.3 + Math.sin(x * 2.9 - z * 2.2) * 1.8);
const opening = y => mix(0.46, 0.74, smooth(-1.7, -3.4, y));
function sweaterSDF(x, y, z) {
  let d = torso(x, y, z) - 0.03 - 0.012 * wave(x * 0.8, y, z);
  d = smax(d, -capsule(x, y, z, 0, -1.2, -0.32, 0, -1.86, -0.3, 0.6, 0.6), 0.06);
  return Math.max(d, FLOOR - y);
}
function jacketSDF(x, y, z) {
  const t = torso(x, y, z), a = Math.abs(x);
  const crease = 0.03 * wave(x * 0.75, y * 0.8 + 1, z) + 0.022 * wave(x * 1.7 + 3, y * 1.6, z * 1.3) * smooth(1.1, 1.7, a);
  let d = smax(t - 0.15 - crease, -(t - 0.055), 0.05);
  d = smax(d, -capsule(x, y, z, 0, -1.0, -0.36, 0, -1.8, -0.36, 0.72, 0.72), 0.05);
  // raised collar: a leaning band around the neck, open at the front
  const cz = z + 0.36, rad = Math.hypot(x, cz), h = y + 1.86 + 0.18 * smooth(-0.2, 0.7, cz), lean = 0.8 + 0.34 * smooth(0, 0.55, h) + 0.02 * wave(x, y, z);
  let c = Math.max(Math.abs(rad - lean) - 0.045, h - 0.52 - 0.05 * smooth(0.2, 0.7, cz), -0.2 - h);
  d = smin(d, c - 0.012, 0.07);
  const front = Math.max(a - opening(y), -(z + 0.02));
  d = smax(d, -front, 0.045);
  return Math.max(d, FLOOR - y);
}
const KNIT = { a: lin('#7f7c7a'), b: lin('#605d5e'), c: lin('#aeacab') }, LEATHER = lin('#1d1814'), LEATHER_WORN = lin('#3b3029');
function createClothes(m, q) {
  const g = new THREE.Group(); g.name = 'clothes';
  const knitColour = (x, y) => mix3(mix3(KNIT.a, KNIT.b, smooth(-2.45, -2.52, y) * smooth(-2.98, -2.91, y)), KNIT.c, smooth(-2.98, -3.05, y));
  const sweater = new THREE.Mesh(meshSDF(sweaterSDF, [-1.35, -3.62, -1.4], [1.35, -1.5, 0.9], 0.04 / q, knitColour), m.knit); sweater.name = 'sweater';
  const jacket = new THREE.Mesh(meshSDF(jacketSDF, [-2.8, -3.62, -1.6], [2.8, -1.1, 0.95], 0.04 / q, (x, y, z) => mix3(LEATHER, LEATHER_WORN, clamp(0.35 + 0.35 * wave(x * 1.3, y, z), 0, 1) * 0.6)), m.leather); jacket.name = 'jacket';
  // ribbed neckline
  const seg = 640, ring = 20, R = new THREE.TorusGeometry(0.62, 0.085, ring, seg), p = R.attributes.position, v = new THREE.Vector3(), col = [];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const th = Math.atan2(v.y, v.x), rib = Math.pow(Math.abs(Math.cos(th * 44)), 0.7);
    const cx = Math.cos(th) * 0.62, cy = Math.sin(th) * 0.62, k = 0.8 + 0.24 * rib;
    p.setXYZ(i, cx + (v.x - cx) * k, cy + (v.y - cy) * k, v.z * 1.25 * k);
    col.push(...mix3(KNIT.b.map(c => c * 0.35), KNIT.a.map(c => c * 0.8), rib));
  }
  R.computeVertexNormals(); R.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const neck = new THREE.Mesh(R, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.95, sheen: 0.5, sheenColor: new THREE.Color('#9a948c') })); neck.name = 'neckline';
  neck.rotation.x = -Math.PI / 2 + 0.42; neck.position.set(0, -1.72, -0.3); g.add(sweater, jacket, neck);
  // zip teeth and tape follow each front edge
  const teeth = [];
  for (const s of [-1, 1]) for (let y = -1.72; y > FLOOR + 0.03; y -= 0.034) {
    const x = s * (opening(y) + 0.035), hit = march(jacketSDF, [x, y, 1.6], [0, 0, -1]); if (!hit) continue;
    teeth.push({ p: hit, n: gradient(jacketSDF, ...hit, 0.03) });
  }
  const zip = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.018, 0.024), m.zip, teeth.length), o = new THREE.Object3D(); zip.name = 'zip';
  teeth.forEach((t, i) => { o.position.set(...t.p); o.lookAt(t.p[0] + t.n[0], t.p[1] + t.n[1], t.p[2] + t.n[2]); o.updateMatrix(); zip.setMatrixAt(i, o.matrix); });
  g.add(zip);
  // plain diamond stitching where the photo shows a chest emblem (its lettering is not readable)
  const patch = new THREE.Group(); patch.name = 'chest-stitching';
  for (const size of [0.2, 0.165]) {
    const pts = [];
    for (let i = 0; i <= 64; i++) { const t = (i / 64) * 4, k = Math.floor(t) % 4, f = t - Math.floor(t), c = [[0, 1], [1, 0], [0, -1], [-1, 0]], A = c[k], B = c[(k + 1) % 4];
      const x = 1.22 + mix(A[0], B[0], f) * size, y = -2.62 + mix(A[1], B[1], f) * size * 0.8, h = march(jacketSDF, [x, y, 1.8], [0, 0, -1]); if (h) pts.push(new THREE.Vector3(h[0], h[1], h[2] + 0.004)); }
    if (pts.length > 8) patch.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.005, 5), m.thread));
  }
  g.add(patch);
  return g;
}

/** quality 1 is the default; lower it for weak devices. */
export function createBustModel({ quality = 1, strands = 26000 } = {}) {
  const m = createMaterials(), bust = new THREE.Group(); bust.name = 'bust';
  const pivot = new THREE.Group(); pivot.name = 'head-pivot'; pivot.position.set(0, -1.15, -0.3);
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.15, 0.3); pivot.add(head);
  const skin = new THREE.Mesh(meshSDF(headSDF, [-1.12, -1.95, -1.3], [1.12, 1.4, 1.3], 0.0225 / quality, skinColour), m.skin); skin.name = 'skin';
  const hair = new THREE.Mesh(createHair(Math.round(strands * Math.min(1, quality))), m.hair); hair.name = 'hair';
  const facial = new THREE.Mesh(createFacialHair(), m.hair); facial.name = 'brows-and-moustache';
  const mouth = new THREE.Object3D(); mouth.name = 'mouth-socket'; mouth.position.set(0, -0.71, 0.93);
  head.add(skin, hair, facial, createGlasses(m), mouth);
  const clothes = createClothes(m, quality); clothes.position.y = 0.27;
  bust.add(pivot, clothes);
  bust.traverse(o => { if (o.isMesh) { o.castShadow = o.material !== m.lens; o.receiveShadow = o.material !== m.lens; } });
  bust.userData = { headPivot: pivot, mouth, materials: m };
  return bust;
}
