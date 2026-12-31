// Hands to globe. No drawing and no camera here, so it can be tested alone.
//
// Lengths are in camera heights, measured from the middle of the picture, already mirrored:
// x to the right on the screen, y down. Times are in milliseconds.
self.GlobeControl = function () {
  const HOLD = 0.35, FREE = 0.50;      // pinch: gap between thumb and index over the palm. One reading decides.
  const TOGETHER = 1.25, APART = 1.75; // hands meet, then part, in palms: works near the camera and far from it
  const GRACE = 260;                   // a hand the tracker drops for a moment is still held
  const DRAG = 0.45, FRICTION = 0.18, SPIN = 1.2, FASTEST = 9;
  const MIN = 0.16, MAX = 2.2;         // diameter
  const HOME = { yaw: -44 * Math.PI / 180, pitch: 0.42 }; // Iraq faces the camera
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // One Euro filter: still when the hand is still, quick when it is quick. Keeps the speed for the step ahead.
  function smooth() {
    let v = null, d = 0, last = 0; const k = (hz, dt) => 1 / (1 + 1 / (2 * Math.PI * hz * dt));
    return {
      put(x, t) {
        const dt = (t - last) / 1000;
        if (v === null || dt > 0.4) { v = x; d = 0; last = t; return; }
        if (dt <= 0) return;
        d += k(4, dt) * ((x - v) / dt - d); v += k(0.8 + 16 * Math.abs(d), dt) * (x - v); last = t;
      },
      // Where it is by now. The reading is always a little old, so carry the speed on, but not far.
      at(t) { return v + d * clamp(t - last, 0, 110) / 1000 * 0.75; }
    };
  }
  const slot = () => ({ seen: -1e9, pinch: false, gap: 1, palm: 0.2, wrist: null, pts: null, up: 0, x: smooth(), y: smooth() });

  const g = { visible: false, x: 0, y: 0, d: 0.5, yaw: HOME.yaw, pitch: HOME.pitch, roll: 0, spin: 0, solo: false, one: null, armed: -1e9, holding: false, spinning: false, born: 0, slots: [slot(), slot()] };
  let wheel = null, turn = null, way = 1, poseAt = -1e9, heldFrom = 0;

  function shape(p) {
    const palm = Math.max(far(p[0], p[9]), 1.25 * far(p[5], p[17]), 0.02); // the width stands in when the palm is tipped away
    const long = (tip, joint) => far(p[tip], p[0]) > 1.08 * far(p[joint], p[0]);
    const up = (tip, joint) => long(tip, joint) && p[tip].y < p[joint].y - 0.03 * palm;
    return { palm, gap: far(p[4], p[8]) / palm, two: up(8, 6) && up(12, 10), folded: !long(16, 14) };
  }
  function put(s, p, t) {
    const m = shape(p);
    if (t - s.seen > GRACE) { s.pinch = false; s.up = 0; s.x = smooth(); s.y = smooth(); }
    const was = s.pinch; s.pinch = m.gap < (was ? FREE : HOLD); if (s.pinch && !was) s.pinchAt = t; s.gap = m.gap; s.palm = m.palm; s.wrist = p[0]; s.pts = p; s.seen = t;
    // Two readings start the two-finger pose, and two in a row that miss it end it. A folded ring finger is asked for only at the start.
    s.up = m.two && !s.pinch && (m.folded || s.up >= 2) ? Math.min(4, s.up + (s.up >= 2 ? 2 : 1)) : Math.max(0, s.up - 1);
    s.x.put((p[4].x + p[8].x) / 2, t); s.y.put((p[4].y + p[8].y) / 2, t);
  }

  // How far something has turned since it was taken hold of, in either direction.
  const since = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const tilt = s => Math.atan2(s.pts[9].x - s.wrist.x, s.wrist.y - s.pts[9].y); // clockwise on the screen
  const between = t => { const a = p2(g.slots[0], t), b = p2(g.slots[1], t); return Math.atan2(b.y - a.y, b.x - a.x); };

  // A reading: hands as lists of 21 points, and the time their picture was taken.
  g.read = function (hands, t) {
    hands = hands.filter((h, i) => !hands.slice(0, i).some(o => g.same(h, o))).slice(0, 2); // one hand seen twice
    const [a, b] = g.slots, away = (s, h) => t - s.seen < 700 ? far(s.wrist, h[0]) : 0.6;
    // Hands are told apart by where they were: the tracker mixes up left and right when they meet.
    let flip = false;
    if (hands.length === 2) flip = away(a, hands[1]) + away(b, hands[0]) < away(a, hands[0]) + away(b, hands[1]);
    else if (hands.length) flip = away(b, hands[0]) < away(a, hands[0]);
    hands.forEach((h, i) => put(g.slots[flip ? 1 - i : i], h, t)); decide(t);
  };
  // A reading of one hand, by the helper that follows that hand.
  g.readHand = function (i, h, t) { if (h) put(g.slots[i], h, t); decide(t); };
  g.same = (h, o) => far(o[0], h[0]) + far(o[9], h[9]) < 0.5 * shape(h).palm;

  function decide(t) {
    const [a, b] = g.slots;
    const on = g.slots.filter(s => t - s.seen < GRACE), held = on.filter(s => s.pinch);
    if (held.length === 2) {
      const gap = far(p2(a, t), p2(b, t)), palm = Math.max(a.palm, b.palm);
      g.spin = 0; turn = null; poseAt = -1e9;
      if (!g.visible) {
        if (gap < TOGETHER * palm) g.armed = t;
        else if (t - g.armed < 1500 && gap > APART * palm) { g.visible = true; g.born = t; heldFrom = -1e9; Object.assign(g, target(t)); g.d *= 0.5; }
      }
      if (!g.holding) heldFrom = g.visible && g.born === t ? -1e9 : t;
      g.holding = g.visible; g.one = null;
      if (g.solo) { const w = between(t); if (wheel) g.rollTo = wheel.roll + (wheel.sum += since(w, wheel.last)); else wheel = { roll: g.roll, sum: 0 }; wheel.last = w; }
    } else { g.holding = false; wheel = null; }
    spinBy(on, held, t);
    // In solo use (the tree) it is there from the start and is held by one hand too: it moves with the pinch, and turns with the wrist.
    const s = g.solo && g.visible && held.length === 1 && !g.spinning ? held[0] : null;
    if (!s) g.one = null;
    else if (!g.one || g.one.s !== s) {
      const p = p2(s, t); g.one = { s, x: g.x - p.x, y: g.y - p.y, roll: g.roll, sum: 0, last: tilt(s) }; g.rollTo = g.roll;
      if (s.pinchAt === t) g.spin = 0;
    } else if (s.seen === t) { const w = tilt(s); g.one.sum += since(w, g.one.last); g.one.last = w; g.rollTo = g.one.roll + g.one.sum; }
  }
  const p2 = (s, t) => ({ x: s.x.at(t), y: s.y.at(t) });
  function target(t) {
    const a = p2(g.slots[0], t), b = p2(g.slots[1], t);
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: clamp(far(a, b) * (g.solo ? 1.5 : 0.85), MIN, MAX) };
  }

  // One hand holds and two raised fingers of the other turn it, the way they move. Held still, they keep it turning.
  function spinBy(on, held, t) {
    const hand = g.visible && held.length === 1 ? on.find(s => s !== held[0] && s.up >= 2) : null;
    if (!hand) { if (t - poseAt > 200) turn = null; if (held.length !== 1 || t - poseAt > 200) g.spinning = false; return; }
    poseAt = t; g.spinning = true;
    if (hand.seen !== t) return;
    const x = (hand.pts[8].x + hand.pts[12].x) / 2;
    if (turn && turn.s === hand && t > turn.t && t - turn.t < 250) {
      const v = (x - turn.x) / (t - turn.t) * 1000, w = clamp(4 * v, -FASTEST, FASTEST), same = w * g.spin >= 0;
      if (same ? Math.abs(v) > 0.12 && Math.abs(w) > Math.abs(g.spin) : Math.abs(v) > 0.4) g.spin += (w - g.spin) * 0.6;
    }
    if (Math.abs(g.spin) < 0.3) g.spin = SPIN * way;
    way = Math.sign(g.spin); turn = { s: hand, x, t };
  }

  // A screen refresh.
  g.step = function (now, dt) {
    if (g.slots.some(s => now - s.seen > GRACE + 200)) g.holding = false;
    if (now - Math.max(...g.slots.map(s => s.seen)) > GRACE + 200) g.spinning = false;
    if (g.holding) {
      const to = target(now), soft = Math.exp(-(now - heldFrom) / 130), k = 1 - Math.exp(-dt / (0.026 + 0.22 * soft)); // caught gently, then followed closely
      g.x += (to.x - g.x) * k; g.y += (to.y - g.y) * k; g.d += (to.d - g.d) * k;
    }
    if (g.one && now - g.one.s.seen > GRACE) g.one = null;
    if (g.one) { const p = p2(g.one.s, now), k = 1 - Math.exp(-dt / 0.026); g.x += (p.x + g.one.x - g.x) * k; g.y += (p.y + g.one.y - g.y) * k; }
    if (g.solo && (g.one || g.holding)) g.roll += (g.rollTo - g.roll) * (1 - Math.exp(-dt / 0.07));
    if (g.spin) {
      g.yaw += g.spin * dt;
      if (!g.spinning) { const v = Math.abs(g.spin), n = v - (DRAG * v + FRICTION) * dt; g.spin = n > 0 ? Math.sign(g.spin) * n : 0; }
    }
  };
  g.point = (i, now) => { const s = g.slots[i]; return now - s.seen < GRACE + 150 ? { ...p2(s, now), gap: s.gap * s.palm, near: s.gap < 0.95, pinch: s.pinch } : null; };
  // Fingers on the glass, for use without a camera.
  g.drag = (x, y) => { const c = Math.cos(g.roll), n = Math.sin(g.roll), dx = x * c + y * n, dy = y * c - x * n; g.yaw += dx / g.d * 2; g.pitch = clamp(g.pitch + dy / g.d * 2, -1.3, 1.3); g.spin = 0; };
  g.fling = v => { g.spin = clamp(v / g.d * 2, -FASTEST, FASTEST); };
  g.size = d => { g.d = clamp(d, MIN, MAX); };
  g.show = (x, y, d) => Object.assign(g, { visible: true, holding: false, x, y, d });
  g.reset = () => {
    Object.assign(g, HOME, { visible: false, holding: false, spinning: false, spin: 0, armed: -1e9, one: null, roll: 0, rollTo: 0 }); wheel = null;
    if (g.solo) Object.assign(g, { visible: true, x: 0, y: 0, d: 0.68, yaw: 0.3, pitch: 0.16 }); g.slots.forEach(s => { s.seen = -1e9; s.pinch = false; });
  };
  return g;
};
