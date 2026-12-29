// The solid itself: a rounded cube whose faces can be pulled inward, its volume and its STL file.
// No page code here, so the tests run the same file.
(function (root) {
  'use strict';
  // Faces are numbered like a dice: opposite faces add up to 7. Axes: x right, y down, z away from you.
  const FACES = [null, [2, -1], [0, 1], [1, -1], [1, 1], [0, -1], [2, 1]];
  const FLOOR = 0.15, WALL = 0.1;       // thinnest floor and wall that stay, in half-sides of the cube
  const THROUGH = 1.93, MAX_DEPTH = 2;  // pulled further than this, the face comes out of the other side
  const POCKET_ROUND = 0.76;            // rounder than this leaves no flat face to pull
  const none = () => [0, 0, 0, 0, 0, 0, 0];
  const radius = round => { const r = round * 0.92; return r < 0.01 ? 0 : r; };
  const flat = round => 1 - radius(round);
  const mouth = round => flat(round) * 0.72; // half the width of the opening

  // The depths that are really built: no paper-thin wall between two neighbours, and no paper-thin floor.
  function resolve(round, depth) {
    const w = mouth(round), d = none(), thin = 1 - w - WALL, joined = 1 - w + 0.02;
    for (let i = 1; i < 7; i++) { const v = Math.min(MAX_DEPTH, Math.max(0, depth[i] || 0)); d[i] = v < 0.04 ? 0 : v; }
    for (let i = 1; i < 7; i++) {
      const near = [1, 2, 3, 4, 5, 6].some(j => j !== i && j !== 7 - i && d[j] > thin);
      if (near && d[i] > thin && d[i] < joined) d[i] = d[i] < 1 - w - 0.04 ? thin : joined;
    }
    for (let i = 1; i < 4; i++) {
      const j = 7 - i, big = d[i] >= d[j] ? i : j, left = 2 - d[i] - d[j];
      if (!d[i] && !d[j]) continue;
      if (left < 2 - THROUGH) d[i] = d[j] = 1; else if (left < FLOOR) d[big] -= FLOOR - left;
    }
    return d;
  }
  const isThrough = (d, i) => d[i] === 1 && d[7 - i] === 1;

  // quads: pieces of the surface, each with its outward direction n. lines: the edges worth drawing.
  function build(round, depth, N) {
    N = N || 7;
    const r = radius(round), k = 1 - r, w = mouth(round), d = resolve(round, depth || none());
    const quads = [], lines = [], faces = [];
    const vec = (a, va, b, vb, c, vc) => { const p = [0, 0, 0]; p[a] = va; p[b] = vb; p[c] = vc; return p; };
    // Grid lines of the hollow, shared by all of it so that the pieces meet corner to corner.
    const cuts = [0, 1, 2].map(a => {
      const v = [-1, -w, w, 1];
      for (let i = 1; i < 7; i++) if (d[i] && FACES[i][0] === a) v.push(FACES[i][1] * (1 - d[i]));
      return v.sort((x, y) => x - y).filter((x, i, l) => !i || x - l[i - 1] > 1e-9);
    });
    for (let i = 1; i < 7; i++) {
      const [a, s] = FACES[i], b = (a + 1) % 3, c = (a + 2) % 3, n = vec(a, s, b, 0, c, 0);
      const sq = h => [[-h, -h], [h, -h], [h, h], [-h, h]], at = ([u, v]) => vec(a, s, b, u, c, v), p = sq(k).map(at);
      faces[i] = { p, n, hole: d[i] ? sq(w).map(at) : null, depth: d[i] };
      for (let e = 0; e < 4; e++) lines.push({ p: [p[e], p[(e + 1) % 4]], n });
      if (!d[i]) { quads.push({ p, n, face: i }); continue; }
      for (let e = 0; e < 4; e++) {
        const f = (e + 1) % 4, A = sq(k)[e], B = sq(k)[f], a1 = sq(w)[e], b1 = sq(w)[f], along = A[0] === B[0] ? 1 : 0;
        const mid = cuts[along ? c : b].filter(t => t > -w + 1e-9 && t < w - 1e-9).map(t => along ? [a1[0], t] : [t, a1[1]]);
        if (a1[along] < b1[along]) mid.reverse(); // from B back to A
        quads.push({ p: [A, B, b1, ...mid, a1].map(at), n, face: i });
      }
    }
    if (d.some(Boolean)) hollow();
    function hollow() {
      const size = cuts.map(l => l.length - 1), mid = (a, i) => (cuts[a][i] + cuts[a][i + 1]) / 2, id = c => c[0] + ',' + c[1] + ',' + c[2];
      const empty = new Set(), cells = [];
      for (let x = 0; x < size[0]; x++) for (let y = 0; y < size[1]; y++) for (let z = 0; z < size[2]; z++) {
        const cell = [x, y, z], m = cell.map((v, a) => mid(a, v)); cells.push(cell);
        for (let i = 1; i < 7; i++) {
          const [a, s] = FACES[i];
          if (d[i] && m[a] * s > 1 - d[i] && Math.abs(m[(a + 1) % 3]) < w && Math.abs(m[(a + 2) % 3]) < w) { empty.add(id(cell)); break; }
        }
      }
      const step = (cell, a, s) => { const n = cell.slice(); n[a] += s; return n; }, inside = c => c.every((v, a) => v >= 0 && v < size[a]);
      // A middle that nothing holds any more would fall out, so it goes too.
      const held = new Set(), todo = [[0, 0, 0]]; held.add('0,0,0');
      while (todo.length) { const c = todo.pop(); for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const n = step(c, a, s); if (inside(n) && !empty.has(id(n)) && !held.has(id(n))) { held.add(id(n)); todo.push(n); } } }
      for (const c of cells) if (!held.has(id(c))) empty.add(id(c));
      const inner = [], edges = new Map(), key = p => p.map(v => v.toFixed(5)).join();
      for (const c of cells) if (empty.has(id(c))) for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
        const o = step(c, a, s); if (!inside(o) || empty.has(id(o))) continue;
        const b = (a + 1) % 3, e = (a + 2) % 3, at = cuts[a][s > 0 ? c[a] + 1 : c[a]], B = cuts[b], C = cuts[e];
        const p = [[B[c[b]], C[c[e]]], [B[c[b] + 1], C[c[e]]], [B[c[b] + 1], C[c[e] + 1]], [B[c[b]], C[c[e] + 1]]].map(([u, v]) => vec(a, at, b, u, e, v));
        inner.push({ p, n: vec(a, -s, b, 0, e, 0), inner: true });
      }
      for (const q of inner) q.p.forEach((p, i) => { const o = q.p[(i + 1) % 4], id2 = [key(p), key(o)].sort().join('|'); (edges.get(id2) || edges.set(id2, []).get(id2)).push({ p: [p, o], n: q.n }); });
      for (const e of edges.values()) if (e.length === 1 || key(e[0].n) !== key(e[1].n)) lines.push(...e);
      quads.push(...inner);
    }
    if (r) {
      for (let a = 0; a < 3; a++) {
        const b = (a + 1) % 3, c = (a + 2) % 3;
        for (const sb of [-1, 1]) for (const sc of [-1, 1]) for (let i = 0; i < N; i++) {
          const at = t => { const g = t * Math.PI / 2 / N; return [Math.cos(g) * sb, Math.sin(g) * sc]; };
          const pt = ([u, v], e) => vec(a, e, b, k * sb + r * u, c, k * sc + r * v), A = at(i), B = at(i + 1), M = at(i + 0.5), n = vec(a, 0, b, M[0], c, M[1]);
          quads.push({ p: [pt(A, -k), pt(A, k), pt(B, k), pt(B, -k)], n });
          for (const e of [-k, k]) lines.push({ p: [pt(A, e), pt(B, e)], n });
        }
      }
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
        const nm = (i, j) => { const f = i * Math.PI / 2 / N, t = j * Math.PI / 2 / N; return [sx * Math.cos(f) * Math.cos(t), sy * Math.cos(f) * Math.sin(t), sz * Math.sin(f)]; };
        const pt = n => [k * sx + r * n[0], k * sy + r * n[1], k * sz + r * n[2]];
        for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) quads.push({ p: [nm(i, j), nm(i + 1, j), nm(i + 1, j + 1), nm(i, j + 1)].map(pt), n: nm(i + 0.5, j + 0.5) });
      }
    }
    return { quads, lines, faces, depth: d };
  }

  // Turns the cube so that a face looks at you (or, for the printer, lies on the bed).
  function faceTurn(i) {
    return p => { const [x, y, z] = p; return [null, [x, y, z], [z, y, -x], [x, -z, y], [x, z, -y], [-z, y, x], [-x, y, -z]][i]; };
  }

  // Triangles in millimetres, standing on the bed on face `down`, Z up.
  function triangles(round, depth, mm, down) {
    const turn = faceTurn(down || 4), out = [], h = mm / 2, same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-7;
    for (const q of build(round, depth, 16).quads) {
      const p = q.p.filter((v, i) => !same(v, q.p[(i + 1) % q.p.length]));
      for (let i = 1; i + 1 < p.length; i++) {
        let [a, b, c] = [p[0], p[i], p[i + 1]];
        const u = b.map((v, j) => v - a[j]), v = c.map((t, j) => t - a[j]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        if (x[0] * q.n[0] + x[1] * q.n[1] + x[2] * q.n[2] < 0) [b, c] = [c, b];
        out.push([a, b, c].map(t => { const g = turn(t); return [g[0] * h, g[1] * h, (g[2] + 1) * h]; }));
      }
    }
    return out;
  }
  const volume = tris => tris.reduce((s, [a, b, c]) => s + (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6, 0);
  function stl(tris) {
    const buf = new ArrayBuffer(84 + tris.length * 50), v = new DataView(buf);
    [...'hand cube, millimetres, Z up'].forEach((c, i) => v.setUint8(i, c.charCodeAt(0)));
    v.setUint32(80, tris.length, true);
    tris.forEach((t, i) => {
      let at = 84 + i * 50; const [a, b, c] = t, u = b.map((x, j) => x - a[j]), w = c.map((x, j) => x - a[j]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
      for (const x of [...n.map(x => x / l), ...a, ...b, ...c]) { v.setFloat32(at, x, true); at += 4; }
    });
    return buf;
  }
  // How it should lie on the bed: with as few hollows as possible opening sideways or down.
  const hanging = (d, down) => [1, 2, 3, 4, 5, 6].filter(i => d[i] && i !== 7 - down && !(i === down && isThrough(d, i))).length;
  function bestDown(round, depth) { const d = resolve(round, depth); return [4, 6, 5, 2, 1, 3].reduce((a, b) => hanging(d, b) < hanging(d, a) ? b : a); }
  const needsSupport = (round, depth, down) => hanging(resolve(round, depth), down) > 0 || round > 0.15;

  root.CubeShape = { FACES, none, build, resolve, isThrough, mouth, flat, faceTurn, triangles, volume, stl, bestDown, needsSupport, POCKET_ROUND, MAX_DEPTH };
})(typeof window !== 'undefined' ? window : globalThis);
