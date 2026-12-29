// The cube, the hand gestures and the drawing. No camera and no page code here,
// so the same file also runs in the test script.
(function (root) {
  'use strict';
  const TEAL = '46,230,208', ICE = '214,255,248', PICK = '255,196,92';
  const BASE_MM = 48.4, UNIT = 0.145; // UNIT: half a side on the screen, as a part of its short side
  const Shape = root.CubeShape, FACES = Shape.FACES;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;

  /* ---------- rotation (quaternions x,y,z,w) ---------- */
  const qMul = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qInv = q => [-q[0], -q[1], -q[2], q[3]];
  const qNorm = q => { const l = Math.hypot(...q) || 1; return q.map(v => v / l); };
  const qAxis = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
  const qMix = (a, b, t) => {
    const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
    return qNorm(a.map((v, i) => mix(v, b[i] * s, t)));
  };
  function qMat(q) {
    const [x, y, z, w] = q;
    return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
      2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
      2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
  }
  function qFromAxes(X, Y, Z) { // columns of a rotation matrix
    const m00 = X[0], m10 = X[1], m20 = X[2], m01 = Y[0], m11 = Y[1], m21 = Y[2], m02 = Z[0], m12 = Z[1], m22 = Z[2];
    const t = m00 + m11 + m22; let s;
    if (t > 0) { s = Math.sqrt(t + 1) * 2; return [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4]; }
    if (m00 > m11 && m00 > m22) { s = Math.sqrt(1 + m00 - m11 - m22) * 2; return [s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
    if (m11 > m22) { s = Math.sqrt(1 + m11 - m00 - m22) * 2; return [(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s]; }
    s = Math.sqrt(1 + m22 - m00 - m11) * 2; return [(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s];
  }
  function euler(q) {
    const m = qMat(q), d = 180 / Math.PI;
    return [Math.atan2(m[7], m[8]) * d, Math.asin(clamp(-m[6], -1, 1)) * d, Math.atan2(m[3], m[0]) * d].map(Math.round);
  }

  /* ---------- steadying a shaky reading ---------- */
  // Strong while the hand is still, light while it moves ("One Euro" filter).
  // Smoothing, set by the numbers of test/lag.js. move, near, turn: how hard a still and a moving hand are held steady.
  // glide: how softly the cube follows on the screen. ahead, lead, most: how far a moving hand is carried on past its last reading.
  const T = { move: [1.4, 30], near: [1.1, 4], turn: [0.8, 8, 5], dv: 14, glide: 0.028, turnGlide: 0.028, ahead: 1, turnAhead: 0.8, turnHz: 6, lead: 0.012, most: 0.13 };
  const pull = (hz, dt) => 1 / (1 + 1 / (2 * Math.PI * hz * dt));
  function steady(still, quick) {
    return {
      v: null, dv: 0,
      set(v) { this.v = v; this.dv = 0; },
      step(v, dt) {
        if (this.v === null) { this.v = v; return v; }
        this.dv = mix(this.dv, (v - this.v) / dt, pull(T.dv, dt));
        return this.v = mix(this.v, v, pull(still + quick * Math.abs(this.dv), dt));
      }
    };
  }
  const turnBetween = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3])));

  /* ---------- state ---------- */
  function createCube() {
    return {
      x: 0.5, y: 0.42, zoom: 1, size: 1, round: 0,
      depth: Shape.none(), face: 0, nums: true, tool: 'round', paused: false, past: [],
      q: qNorm(qMul(qAxis(1, 0, 0, 0.42), qAxis(0, 1, 0, -0.42))),
      frozen: false, spin: false, swap: false,
      mode: '', born: 0, hands: [], roles: {}, show: null, drawn: {}, _mesh: null, _key: ''
    };
  }

  /* ---------- the faces ---------- */
  const spin3 = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]];
  const EYE = 5; // how far the eye is, in half-sides of the cube
  const side = i => { const n = [0, 0, 0]; n[FACES[i][0]] = FACES[i][1]; return n; };
  const facing = (m, i) => { const n = spin3(m, side(i)); return -(n[2] * EYE + 1); }; // above 0: you see it
  function place(cube, W, H) { // from the cube's own coordinates to the screen
    const S = Math.min(W, H) * UNIT * cube.size * cube.zoom, m = qMat(cube.q), cx = cube.x * W, cy = cube.y * H;
    return { S, m, at: p => { const v = spin3(m, p), k = S * EYE / (EYE + v[2]); return [cx + v[0] * k, cy + v[1] * k]; } };
  }
  function inside(pts, x, y) {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [d, e] = pts[j]; if (b > y !== e > y && x < (d - a) * (y - b) / (e - b) + a) c = !c; }
    return c;
  }
  // The visible face under a point of the screen; 0 when the point is beside the cube.
  function faceAt(cube, x, y, W, H) {
    const P = place(cube, W, H);
    for (let i = 1; i < 7; i++) {
      if (facing(P.m, i) <= 0) continue;
      const [a, s] = FACES[i], b = (a + 1) % 3, c = (a + 2) % 3;
      if (inside([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const p = [0, 0, 0]; p[a] = s; p[b] = u; p[c] = v; return P.at(p); }), x, y)) return i;
    }
    return 0;
  }
  const frontFace = cube => { const m = qMat(cube.q); return [1, 2, 3, 4, 5, 6].reduce((a, b) => facing(m, b) > facing(m, a) ? b : a); };
  // Which face a pinch takes: the one under the fingers, else the one already chosen, else the one looking at you.
  function grabFace(cube, x, y, W, H) {
    return faceAt(cube, x, y, W, H) || (cube.face && facing(qMat(cube.q), cube.face) > 0 ? cube.face : frontFace(cube));
  }
  const toMm = (cube, part) => part * BASE_MM * cube.size / 2;
  function setDepth(cube, i, v) {
    cube.depth = cube.depth.slice(); cube.depth[i] = clamp(v, 0, Shape.MAX_DEPTH);
    if (v < 0.1 && Shape.isThrough(Shape.resolve(cube.round, cube.depth), i)) cube.depth[7 - i] = 0;
    if (cube.depth[i] > 0.02) cube.round = Math.min(cube.round, Shape.POCKET_ROUND);
  }
  function setRound(cube, v) { cube.round = clamp(v, 0, cube.depth.some(d => d > 0.02) ? Shape.POCKET_ROUND : 1); }
  // Pulling: the hand's way along the face's inward direction. Straight at you, going nearer the camera pushes in.
  function pullFace(cube, i, start, q, dx, dy, nearer, W, H) {
    const n = spin3(qMat(q), side(i)).map(v => -v), S = Math.min(W, H) * UNIT * cube.size * cube.zoom;
    setDepth(cube, i, start + (dx * n[0] + dy * n[1]) / S / Math.max(0.3, n[0] ** 2 + n[1] ** 2) + Math.max(0, n[2]) * 1.8 * nearer);
  }
  // Turns the chosen face to you, a little from the side so that its depth shows.
  const HOME = [null, [0, 0, 0, 1], qAxis(0, 1, 0, Math.PI / 2), qAxis(1, 0, 0, Math.PI / 2), qAxis(1, 0, 0, -Math.PI / 2), qAxis(0, 1, 0, -Math.PI / 2), qAxis(0, 1, 0, Math.PI)];
  function showFace(cube, i) { cube.face = i; cube.spin = false; cube.q = qNorm(qMul(qMul(qAxis(1, 0, 0, 0.4), qAxis(0, 1, 0, -0.4)), HOME[i])); regrip(cube); }
  // After a change that did not come from the hand, a hand that is holding on starts afresh from here.
  function regrip(cube) { cube.mode = null; }

  /* ---------- undo ---------- */
  const KEEP = ['x', 'y', 'zoom', 'size', 'round', 'depth', 'face', 'q'];
  const snap = cube => Object.fromEntries(KEEP.map(k => [k, cube[k]]));
  function remember(cube) {
    const now = snap(cube), last = cube.past.at(-1);
    if (!last || KEEP.some(k => String(last[k]) !== String(now[k]))) cube.past.push(now);
    if (cube.past.length > 40) cube.past.shift();
  }
  function undo(cube) {
    const now = snap(cube); let was;
    do was = cube.past.pop(); while (was && KEEP.every(k => String(was[k]) === String(now[k])));
    if (was) { Object.assign(cube, was); regrip(cube); } return !!was;
  }

  /* ---------- reading a hand ---------- */
  const PALM = [0, 5, 9, 13, 17];
  const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  function readHand(lm, world, W, H) {
    const px = i => [lm[i].x * W, lm[i].y * H];
    // Size of the hand on screen, compared with its real size: how near it is, however it is turned.
    let a = 0, b = 0, cx = 0, cy = 0, wx = 0, wy = 0;
    for (const i of PALM) { const p = px(i); cx += p[0] / 5; cy += p[1] / 5; wx += world[i].x / 5; wy += world[i].y / 5; }
    for (const i of PALM) { const p = px(i); a += (p[0] - cx) ** 2 + (p[1] - cy) ** 2; b += (world[i].x - wx) ** 2 + (world[i].y - wy) ** 2; }
    const near = Math.sqrt(a / Math.max(b, 1e-6)); // pixels per metre
    const palm = Math.max(0.05, d3(world[0], world[9]));
    const t = px(4), f = px(8);
    const flat = Math.hypot(t[0] - f[0], t[1] - f[1]) / near;
    const gap = (d3(world[4], world[8]) + flat) / 2 / palm;
    // A frame fixed to the palm gives the hand's rotation.
    const sub = (i, j) => [world[i].x - world[j].x, world[i].y - world[j].y, world[i].z - world[j].z];
    const unit = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };
    const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const X = unit(sub(17, 5)), Z = unit(cross(X, sub(9, 0))), Y = cross(Z, X);
    return { lm, gap, near, rot: qNorm(qFromAxes(X, Y, Z)), x: (cx + (t[0] + f[0]) / 2) / 2, y: (cy + (t[1] + f[1]) / 2) / 2,
      px: (t[0] + f[0]) / 2, py: (t[1] + f[1]) / 2, wrist: px(0) };
  }

  const PINCH_ON = 0.38, PINCH_OFF = 0.56;
  // One reading is enough when the one before it was already on the way. A lone jump, which is
  // usually a misreading, waits for a second one.
  function pinchNow(s, gap) {
    const was = s.gap === undefined ? 1 : s.gap; s.gap = gap;
    if (s.pinch) { if (gap < PINCH_OFF) { s.n = 0; return true; } return was > 0.46 || ++s.n >= 2 ? false : true; }
    if (gap >= PINCH_ON) { s.n = 0; return false; }
    return was < 0.75 || ++s.n >= 2;
  }

  // res: what the hand tracker returned for a MIRRORED picture. It names the person's right hand "Left" there.
  function updateHands(cube, res, W, H, now) {
    const u = Math.min(W, H), seen = [];
    const L = (res && res.landmarks) || [], names = (res && (res.handedness || res.handednesses)) || [];
    for (let i = 0; i < Math.min(2, L.length); i++) {
      const h = readHand(L[i], res.worldLandmarks[i], W, H);
      h.role = (names[i] && names[i][0] && names[i][0].categoryName) === 'Left' ? 'R' : 'L';
      if (cube.swap) h.role = h.role === 'R' ? 'L' : 'R';
      seen.push(h);
    }
    // Two of the same kind: the one on the right of the mirrored picture is the right hand.
    if (seen.length === 2 && seen[0].role === seen[1].role) {
      const r = seen[0].x > seen[1].x ? 0 : 1, right = cube.swap ? 'L' : 'R';
      seen[r].role = right; seen[1 - r].role = right === 'R' ? 'L' : 'R';
    }
    // A hand that is holding something keeps its role, even if the tracker changes its mind for a moment.
    for (const role of ['R', 'L']) {
      const was = cube.roles[role];
      if (!was || !was.pinch || now - was.t > 300) continue;
      let best = null, d = u * 0.18;
      for (const h of seen) { const e = Math.hypot(h.wrist[0] - was.wrist[0], h.wrist[1] - was.wrist[1]); if (e < d) { d = e; best = h; } }
      if (best && best.role !== role) { const o = seen.find(h => h !== best); if (o) o.role = best.role; best.role = role; }
    }
    for (const role of ['R', 'L']) {
      const h = seen.find(s => s.role === role); let s = cube.roles[role];
      if (!h) { if (s && now - s.t > 300) delete cube.roles[role]; continue; }
      if (!s) s = cube.roles[role] = { pinch: false, n: 0, rot: h.rot, spin: 0, fx: steady(...T.move), fy: steady(...T.move), fn: steady(...T.near) };
      const dt = clamp(now - (s.t || now - 33), 8, 200) / 1000;
      // The first reading of a pinch is often a little off, so distance and turning count from the second.
      if (s.fresh) { s.fresh = false; s.fn.set(Math.log(h.near)); s.rot = h.rot; s.rebase = true; }
      s.x = s.fx.step(h.x / u, dt) * u; s.y = s.fy.step(h.y / u, dt) * u; s.near = Math.exp(s.fn.step(Math.log(h.near), dt));
      s.spin = mix(s.spin, turnBetween(s.rot, h.rot) / dt, pull(T.turn[2], dt));
      const rot0 = s.rot;
      s.rot = qMix(s.rot, h.rot, pull(T.turn[0] + T.turn[1] * Math.max(0, s.spin - 0.35), dt));
      const step = qMul(s.rot, qInv(rot0)), sign = step[3] < 0 ? -2 : 2; // turning speed, as an arrow along the axis
      s.whirl = (s.whirl || [0, 0, 0]).map((v, i) => mix(v, step[i] * sign / dt, pull(T.turnHz, dt)));
      const want = pinchNow(s, h.gap);
      if (want !== s.pinch) { s.pinch = want; s.n = 0; s.fresh = want; if (want) { s.x = h.x; s.y = h.y; s.near = h.near; s.rot = h.rot; s.spin = 0; s.whirl = [0, 0, 0]; s.fx.set(h.x / u); s.fy.set(h.y / u); s.fn.set(Math.log(h.near)); } }
      s.wrist = h.wrist; s.px = h.px; s.py = h.py; s.t = now; h.pinch = s.pinch;
    }
    cube.hands = seen; cube.readAt = now;
    applyGrip(cube, W, H, u);
  }

  function applyGrip(cube, W, H, u) {
    const R = cube.roles.R, L = cube.roles.L, r = !!(R && R.pinch), l = !!(L && L.pinch);
    const mode = cube.frozen || cube.paused ? '' : r && l ? 'size' : r ? 'move' : l ? cube.tool : '';
    if (mode !== cube.mode) { // remember where everything stood when the grip began
      if (mode && cube.mode !== null) remember(cube);
      cube.mode = mode;
      if (mode === 'face') cube.face = grabFace(cube, L.px, L.py, W, H);
      cube.from = { x: cube.x, y: cube.y, zoom: cube.zoom, size: cube.size, round: cube.round, q: cube.q, depth: cube.depth[cube.face] || 0,
        R: R && { ...R }, L: L && { ...L } };
    }
    const f = cube.from;
    if (f) for (const [was, s] of [[f.R, R], [f.L, L]]) if (s && s.rebase) { s.rebase = false; if (was) { was.near = s.near; was.rot = s.rot; f.zoom = cube.zoom; f.q = cube.q; } }
    // Fingers that are just opening should not drag the cube along.
    if (r && R.n || l && L.n) return;
    if (mode === 'move') {
      cube.x = clamp(f.x + (R.x - f.R.x) / W, 0.06, 0.94);
      cube.y = clamp(f.y + (R.y - f.R.y) / H, 0.06, 0.94);
      cube.zoom = clamp(f.zoom * Math.pow(R.near / f.R.near, 1.25), 0.45, 2.4);
      cube.q = qNorm(qMul(qMul(R.rot, qInv(f.R.rot)), f.q));
    } else if (mode === 'size') {
      const now = Math.hypot(R.x - L.x, R.y - L.y), then = Math.max(u * 0.08, Math.hypot(f.R.x - f.L.x, f.R.y - f.L.y));
      cube.size = clamp(f.size * now / then, 0.4, 2.5);
      cube.x = clamp(f.x + ((R.x + L.x) - (f.R.x + f.L.x)) / 2 / W, 0.06, 0.94);
      cube.y = clamp(f.y + ((R.y + L.y) - (f.R.y + f.L.y)) / 2 / H, 0.06, 0.94);
    } else if (mode === 'round') {
      setRound(cube, f.round + (f.L.y - L.y) / (H * 0.32));
    } else if (mode === 'face') {
      pullFace(cube, cube.face, f.depth, f.q, L.x - f.L.x, L.y - f.L.y, Math.log(L.near / f.L.near), W, H);
    }
  }

  // The camera is read 15 to 30 times a second and each reading is a little late. This runs on every
  // screen refresh: it carries the last movement on to the present and glides there.
  function tick(cube, dt, now, W, H) {
    if (cube.spin && cube.mode !== 'move' && cube.mode !== 'face') cube.q = qNorm(qMul(qAxis(0, 1, 0, dt * 0.9), cube.q));
    cube.born = Math.min(1, cube.born + dt / 0.7);
    const u = Math.min(W, H), age = clamp((now - (cube.readAt || now)) / 1000, 0, T.most) + T.lead;
    const ahead = s => { // how far the hand has moved since it was read; nothing while it is still
      const v = Math.hypot(s.fx.dv, s.fy.dv), k = T.ahead * u * age * clamp((v - 0.12) / 0.35, 0, 1);
      return [s.fx.dv * k, s.fy.dv * k];
    };
    const R = cube.roles.R, to = [cube.x, cube.y]; let turned = cube.q;
    if (cube.mode === 'move' && R && R.pinch && !R.n) { const a = ahead(R); to[0] += a[0] / W; to[1] += a[1] / H;
      const speed = Math.hypot(...R.whirl), angle = Math.min(0.5, speed * age * T.turnAhead * clamp((speed - 0.5) / 1, 0, 1));
      if (angle > 0.001) turned = qNorm(qMul(qAxis(...R.whirl.map(v => v / speed), angle), cube.q));
    }
    const g = 1 - Math.exp(-dt / T.glide), gt = 1 - Math.exp(-dt / T.turnGlide), s = cube.show;
    if (!s) cube.show = { x: to[0], y: to[1], zoom: cube.zoom, size: cube.size, round: cube.round, q: cube.q, depth: cube.depth.slice() };
    else {
      s.x = mix(s.x, to[0], g); s.y = mix(s.y, to[1], g);
      for (const k of ['zoom', 'size', 'round']) s[k] = mix(s[k], cube[k], g);
      s.q = qMix(s.q, turned, gt); s.depth = s.depth.map((v, i) => Math.abs(v - cube.depth[i]) < 0.004 ? cube.depth[i] : mix(v, cube.depth[i], g));
    }
    // The lines on the hands glide the same way, and a hand missed for a moment does not blink.
    const fast = 1 - Math.exp(-dt / 0.02);
    for (const h of cube.hands) {
      const role = cube.roles[h.role], a = role && role.fx ? ahead(role) : [0, 0], goal = h.lm.map(l => [l.x * W + a[0], l.y * H + a[1]]);
      const was = cube.drawn[h.role], near = was && Math.hypot(was.p[0][0] - goal[0][0], was.p[0][1] - goal[0][1]) < u * 0.35;
      cube.drawn[h.role] = { p: near ? was.p.map((q, i) => [mix(q[0], goal[i][0], fast), mix(q[1], goal[i][1], fast)]) : goal, pinch: !!h.pinch, role: h.role, at: now, fade: 1 };
    }
    for (const k in cube.drawn) { const d = cube.drawn[k]; if (d.at !== now) { d.fade = clamp(1 - (now - d.at - 90) / 110, 0, 1); if (!d.fade) delete cube.drawn[k]; } }
  }
  // Turning with a finger or the mouse
  function drag(cube, dx, dy) { cube.q = qNorm(qMul(qMul(qAxis(0, 1, 0, -dx * 0.009), qAxis(1, 0, 0, dy * 0.009)), cube.q)); }

  /* ---------- drawing ---------- */
  const BONES = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [0, 17, 18, 19, 20], [5, 9, 13, 17]];
  const DIGITS = '٠١٢٣٤٥٦٧٨٩';
  const ar = v => String(v).replace(/\d/g, d => DIGITS[d]).replace('.', '٫').replace('-', '−');

  function createPainter(ctx, makeCanvas) {
    const layer = () => { const c = makeCanvas(2, 2); return { c, g: c.getContext('2d') }; };
    const fx = layer(), solid = layer(), b1 = layer(), b2 = layer(), b3 = layer();
    const fit = (l, w, h) => { w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); if (l.c.width !== w || l.c.height !== h) { l.c.width = w; l.c.height = h; } else l.g.clearRect(0, 0, w, h); };

    let box = [0, 0, 1e5, 1e5]; // the part of the solid's layer that was painted last
    function drawCube(g, cube, W, H) {
      const u = Math.min(W, H), line = Math.max(1.2, u / 420), at = cube.show || cube;
      const round = Math.round(at.round * 100) / 100, depth = at.depth.map(d => Math.round(d * 100) / 100), key = round + '|' + depth;
      if (cube._key !== key) { cube._mesh = Shape.build(round, depth); cube._key = key; }
      const mesh = cube._mesh, pop = 1 - Math.pow(1 - cube.born, 3), P = place({ x: at.x, y: at.y, q: at.q, size: at.size * pop, zoom: at.zoom }, W, H);
      const m = P.m, S = P.S, cx = at.x * W, cy = at.y * H, pro = P.at, rot = p => spin3(m, p);
      const front = (n, p) => { const N = rot(n), Q = rot(p); return N[0] * Q[0] + N[1] * Q[1] + N[2] * (Q[2] + EYE) < 0; };
      const path = (c, pts) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); };
      // Only the square around the cube is cleared and copied, not the whole screen.
      const reach = S * 2.4 + line * 4, x0 = Math.max(0, Math.floor(cx - reach)), y0 = Math.max(0, Math.floor(cy - reach)), bw = Math.min(W, Math.ceil(cx + reach)) - x0, bh = Math.min(H, Math.ceil(cy + reach)) - y0;
      const all = [], s = solid.g;
      s.globalCompositeOperation = 'source-over'; s.clearRect(...box); box = [x0, y0, bw, bh];
      // Back then front. Each side is added up on its own layer, so neighbouring pieces leave no seams.
      for (const near of [false, true]) {
        s.globalCompositeOperation = 'source-over'; s.clearRect(x0, y0, bw, bh); s.globalCompositeOperation = 'lighter';
        for (const Q of mesh.quads) {
          if (front(Q.n, Q.p[0]) !== near) continue;
          const n = rot(Q.n), up = Math.max(0, -n[1] * 0.93 - n[2] * 0.3), rim = Math.pow(1 - Math.abs(n[2]), 3), chosen = Q.face && Q.face === cube.face && near;
          let al = near ? 0.2 + 0.54 * Math.pow(up, 2.2) + 0.16 * rim : 0.1 + 0.1 * Math.max(0, n[1]);
          if (Q.inner) al = near ? 0.3 + 0.3 * up : 0.06;
          const pts = Q.p.map(pro); if (near) all.push(...pts);
          path(s, pts); s.closePath(); s.fillStyle = chosen ? `rgba(${PICK},${Math.min(0.75, al + 0.12).toFixed(3)})` : `rgba(${TEAL},${al.toFixed(3)})`; s.fill();
        }
        if (bw > 0 && bh > 0) g.drawImage(solid.c, x0, y0, bw, bh, x0, y0, bw, bh);
        g.lineJoin = g.lineCap = 'round';
        g.lineWidth = near ? line * 1.25 : line * 0.8; g.strokeStyle = near ? `rgba(${ICE},.92)` : `rgba(${TEAL},.38)`;
        g.beginPath();
        for (const A of mesh.lines) if (front(A.n, A.p[0]) === near) { const p = A.p.map(pro); g.moveTo(p[0][0], p[0][1]); g.lineTo(p[1][0], p[1][1]); }
        g.stroke();
      }
      const out = hull(all);
      if (out.length > 2) { path(g, out); g.closePath(); g.lineWidth = line * 1.6; g.strokeStyle = `rgba(${ICE},.95)`; g.stroke(); }
      if (cube.nums) drawNumbers(g, cube, mesh, P, Shape.flat(round));
      if (cube.tool === 'face' && cube.face && facing(m, cube.face) > 0) drawArrow(g, cube.face, mesh, P, line);
      return { cx, cy, bottom: Math.max(...out.map(p => p[1]), cy) };
    }

    // Shows which way on the screen the chosen face goes in.
    function drawArrow(g, i, mesh, P, line) {
      const n = side(i), a = P.at(n.map(v => v * 1.6)), b = P.at(n.map(v => v * (1.02 - mesh.depth[i] + 0.35 * Math.min(1, mesh.depth[i])))), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < line * 6) return;
      const ux = dx / l, uy = dy / l, t = line * 6;
      g.strokeStyle = `rgb(${PICK})`; g.lineWidth = line * 1.8; g.beginPath(); g.moveTo(...a); g.lineTo(...b);
      g.moveTo(b[0] - (ux - uy * 0.6) * t, b[1] - (uy + ux * 0.6) * t); g.lineTo(...b); g.lineTo(b[0] - (ux + uy * 0.6) * t, b[1] - (uy - ux * 0.6) * t); g.stroke();
    }

    // Each number lies on its own face and turns with it; on a pulled face it sits on the floor of the hollow.
    function drawNumbers(g, cube, mesh, P, flat) {
      if (flat < 0.3) return;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 100px Cairo, system-ui, sans-serif';
      for (let i = 1; i < 7; i++) {
        const see = facing(P.m, i); if (see <= 0.15 || Shape.isThrough(mesh.depth, i)) continue;
        const inv = qMat(qInv(HOME[i])), n = side(i), c = n.map(v => v * (1 - mesh.depth[i])), X = spin3(inv, [1, 0, 0]), Y = spin3(inv, [0, 1, 0]), e = 0.05;
        const go = (v, t) => P.at(c.map((a, j) => a + v[j] * t)), o = P.at(c), x1 = go(X, e), y1 = go(Y, e), k = flat * 0.0092 / e;
        g.save(); g.transform((x1[0] - o[0]) * k, (x1[1] - o[1]) * k, (y1[0] - o[0]) * k, (y1[1] - o[1]) * k, o[0], o[1]);
        g.globalAlpha = clamp(see / 1.2, 0, 1) * cube.born; g.fillStyle = i === cube.face ? `rgb(${PICK})` : `rgb(${ICE})`; g.fillText(ar(i), 0, 8); g.restore();
      }
      g.globalAlpha = 1;
    }

    function drawHand(g, hand, cube, W, H) {
      const u = Math.min(W, H), line = Math.max(1.4, u / 330), p = hand.p, mx = (p[4][0] + p[8][0]) / 2, my = (p[4][1] + p[8][1]) / 2, at = cube.show || cube;
      g.globalAlpha = hand.fade;
      g.lineCap = g.lineJoin = 'round'; g.strokeStyle = `rgba(${TEAL},.95)`; g.lineWidth = line; g.beginPath();
      for (const b of BONES) b.forEach((i, n) => n ? g.lineTo(p[i][0], p[i][1]) : g.moveTo(p[i][0], p[i][1]));
      g.stroke();
      p.forEach((q, i) => {
        const tip = i % 4 === 0 && i > 0; g.fillStyle = `rgba(${tip ? ICE : TEAL},1)`;
        g.beginPath(); g.arc(q[0], q[1], line * (tip ? 2.5 : 1.7), 0, 7); g.fill();
      });
      if (hand.pinch) {
        g.lineWidth = line * 1.3; g.strokeStyle = `rgba(${ICE},.95)`; g.beginPath(); g.arc(mx, my, u * 0.032, 0, 7); g.stroke();
      } else {
        g.lineWidth = line * 0.7; g.strokeStyle = `rgba(${ICE},.75)`; g.setLineDash([line * 2, line * 3]);
        g.beginPath(); g.moveTo(...p[4]); g.lineTo(...p[8]); g.stroke(); g.setLineDash([]);
      }
      if (hand.pinch && !cube.frozen && (hand.role === 'R' || cube.mode === 'size' || cube.mode === 'face')) {
        g.lineWidth = line * 0.7; g.strokeStyle = `rgba(${TEAL},.55)`; g.setLineDash([line * 2, line * 3.5]);
        g.beginPath(); g.moveTo(mx, my); g.lineTo(at.x * W, at.y * H); g.stroke(); g.setLineDash([]);
      }
      g.globalAlpha = 1;
    }

    // live: the camera shows through from behind, so everything else stays see-through
    return function paint(cube, live, W, H) {
      const u = Math.min(W, H);
      ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, W, H);
      fit(fx, W, H); fit(solid, W, H); fit(b1, W / 4, H / 4); fit(b2, W / 12, H / 12); fit(b3, W / 30, H / 30);
      const at = drawCube(fx.g, cube, W, H);
      for (const k in cube.drawn) drawHand(fx.g, cube.drawn[k], cube, W, H);
      // The glow only reaches a little way, so only the part with the cube and the hands is worked on.
      let [l, t, r, b] = [box[0], box[1], box[0] + box[2], box[1] + box[3]];
      for (const k in cube.drawn) for (const q of cube.drawn[k].p) { l = Math.min(l, q[0]); t = Math.min(t, q[1]); r = Math.max(r, q[0]); b = Math.max(b, q[1]); }
      const pad = u * 0.12, cell = 60; // whole cells keep the small copies in line with the big picture
      l = Math.max(0, Math.floor((l - pad) / cell) * cell); t = Math.max(0, Math.floor((t - pad) / cell) * cell); r = Math.min(W, Math.ceil((r + pad) / cell) * cell); b = Math.min(H, Math.ceil((b + pad) / cell) * cell);
      const w = r - l, h = b - t;
      if (w > 0 && h > 0) {
        ctx.drawImage(fx.c, l, t, w, h, l, t, w, h);
        const part = (to, from, a, z) => { to.g.imageSmoothingEnabled = true; to.g.imageSmoothingQuality = 'medium'; to.g.drawImage(from.c, l * a.x, t * a.y, w * a.x, h * a.y, l * z.x, t * z.y, w * z.x, h * z.y); };
        const at1 = { x: 1, y: 1 }, of = c => ({ x: c.c.width / W, y: c.c.height / H }), s1 = of(b1), s2 = of(b2), s3 = of(b3);
        part(b1, fx, at1, s1); part(b2, b1, s1, s2); part(b3, b2, s2, s3);
        ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'medium';
        ctx.globalAlpha = 0.3; ctx.drawImage(b2.c, l * s2.x, t * s2.y, w * s2.x, h * s2.y, l, t, w, h);
        ctx.globalAlpha = 0.26; ctx.drawImage(b3.c, l * s3.x, t * s3.y, w * s3.x, h * s3.y, l, t, w, h);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      if (live) {
        const mm = ar((BASE_MM * (cube.show || cube).size).toFixed(1)), text = `${mm} × ${mm} × ${mm} ملم`, fs = Math.max(11, u * 0.026);
        ctx.font = `500 ${fs}px Cairo, system-ui, sans-serif`; ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const w = ctx.measureText(text).width + fs, y = Math.min(H - fs * 2, at.bottom + fs * 1.5);
        ctx.fillStyle = 'rgba(6,14,15,.72)'; ctx.fillRect(at.cx - w / 2, y - fs * 0.8, w, fs * 1.6);
        ctx.fillStyle = `rgb(${ICE})`; ctx.fillText(text, at.cx, y);
      }
    };
  }
  function hull(pts) {
    pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (pts.length < 3) return pts;
    const half = list => { const o = []; for (const p of list) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (p[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (p[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(p); } o.pop(); return o; };
    return half(pts).concat(half(pts.reverse()));
  }

  root.HandCube = { tuning: T, createCube, createPainter, updateHands, tick, drag, euler, ar, clamp, BASE_MM, toMm, faceAt, grabFace, frontFace, showFace, setDepth, setRound, pullFace, regrip, remember, undo, qMul, qAxis, qNorm };
})(typeof window !== 'undefined' ? window : globalThis);
