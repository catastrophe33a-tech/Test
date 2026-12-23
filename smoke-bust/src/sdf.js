// Small signed-distance toolkit plus a sparse surface-nets mesher.
import * as THREE from 'three';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);

export function ellipsoid(x, y, z, cx, cy, cz, rx, ry, rz) {
  x -= cx; y -= cy; z -= cz;
  const k0 = Math.hypot(x / rx, y / ry, z / rz);
  const k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}
export function capsule(x, y, z, ax, ay, az, bx, by, bz, ra, rb = ra) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const h = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
  return Math.hypot(x - ax - dx * h, y - ay - dy * h, z - az - dz * h) - mix(ra, rb, h);
}

export function gradient(f, x, y, z, e = 0.006) {
  const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
  const l = Math.hypot(gx, gy, gz) || 1;
  return [gx / l, gy / l, gz / l];
}
/** Walks from a point along a direction until the surface is met. */
export function march(f, o, d, max = 4) {
  let t = 0;
  for (let i = 0; i < 90 && t < max; i++) {
    const v = f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t);
    if (v < 0.0015) return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    t += v * 0.7;
  }
  return null;
}

/** Meshes f = 0 inside bounds [min, max]; colour(x,y,z,n) returns linear rgb. */
export function meshSDF(f, min, max, cell, colour) {
  const N = [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / cell / 8) * 8);
  const sx = N[0] + 1, sy = N[1] + 1, sz = N[2] + 1;
  const grid = new Float32Array(sx * sy * sz).fill(9);
  const at = (i, j, k) => i + sx * (j + sy * k);
  const half = 4 * cell, reach = half * 1.7321 * 1.6;
  for (let bk = 0; bk < N[2]; bk += 8) for (let bj = 0; bj < N[1]; bj += 8) for (let bi = 0; bi < N[0]; bi += 8) {
    const c = f(min[0] + bi * cell + half, min[1] + bj * cell + half, min[2] + bk * cell + half);
    if (Math.abs(c) > reach) {
      for (let k = bk; k <= bk + 8; k++) for (let j = bj; j <= bj + 8; j++) for (let i = bi; i <= bi + 8; i++) if (grid[at(i, j, k)] === 9) grid[at(i, j, k)] = c < 0 ? -8 : 8;
      continue;
    }
    for (let k = bk; k <= bk + 8; k++) for (let j = bj; j <= bj + 8; j++) for (let i = bi; i <= bi + 8; i++) {
      const a = at(i, j, k);
      if (Math.abs(grid[a]) >= 8) grid[a] = f(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
    }
  }
  const ids = new Int32Array(sx * sy * sz).fill(-1), pos = [], nor = [], col = [], idx = [];
  for (let k = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) {
    const v = [], base = at(i, j, k);
    let neg = 0;
    for (let c = 0; c < 8; c++) { const g = grid[base + (c & 1) + (c & 2 ? sx : 0) + (c & 4 ? sx * sy : 0)]; v.push(g); if (g < 0) neg++; }
    if (!neg || neg === 8) continue;
    let px = 0, py = 0, pz = 0, n = 0;
    for (let c = 0; c < 8; c++) for (const b of [1, 2, 4]) {
      if (c & b) continue;
      const a = v[c], e = v[c | b];
      if (a < 0 === e < 0) continue;
      const t = a / (a - e);
      px += (c & 1) + (b === 1 ? t : 0); py += (c & 2 ? 1 : 0) + (b === 2 ? t : 0); pz += (c & 4 ? 1 : 0) + (b === 4 ? t : 0); n++;
    }
    let x = min[0] + (i + px / n) * cell, y = min[1] + (j + py / n) * cell, z = min[2] + (k + pz / n) * cell;
    const g = gradient(f, x, y, z, cell * 0.4);
    const d = clamp(f(x, y, z), -cell * 0.4, cell * 0.4);
    x -= g[0] * d; y -= g[1] * d; z -= g[2] * d;
    ids[base] = pos.length / 3;
    pos.push(x, y, z); nor.push(...g); col.push(...colour(x, y, z, g));
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < N[2]; k++) for (let j = 1; j < N[1]; j++) for (let i = 1; i < N[0]; i++) {
    const s = grid[at(i, j, k)] < 0;
    if (s !== grid[at(i + 1, j, k)] < 0) quad(ids[at(i, j - 1, k - 1)], ids[at(i, j, k - 1)], ids[at(i, j, k)], ids[at(i, j - 1, k)], !s);
    if (s !== grid[at(i, j + 1, k)] < 0) quad(ids[at(i - 1, j, k - 1)], ids[at(i - 1, j, k)], ids[at(i, j, k)], ids[at(i, j, k - 1)], !s);
    if (s !== grid[at(i, j, k + 1)] < 0) quad(ids[at(i - 1, j - 1, k)], ids[at(i, j - 1, k)], ids[at(i, j, k)], ids[at(i - 1, j, k)], !s);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

export function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
