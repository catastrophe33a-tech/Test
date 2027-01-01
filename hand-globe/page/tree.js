// A Christmas tree made of plain triangles: needles, balls, lights, a star, a trunk and presents.
// It fits in a ball of radius 1, as the Earth does, so that both are moved and sized the same way.
self.TreeMesh = function (gl, build, SPAN) {
  let seed = 20261224; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, mix = (a, b, k) => a + (b - a) * k;
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], minus = (a, b) => a.map((v, i) => v - b[i]);
  const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  const solid = [], glow = []; // solid: place, normal, colour, shine. glow: place, corner, colour, size, phase
  const vert = (p, n, c, shine) => solid.push(...p, ...n, ...c, shine);
  const tri = (a, b, c, col, shine = 0) => { const n = unit(cross(minus(b, a), minus(c, a))); for (const p of [a, b, c]) vert(p, n, col, shine); };
  const hex = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2);

  /* ---------- needles ---------- */
  const LOW = -0.66, TOP = 0.74, TIERS = 7;
  // Half-width of the tree at a height: skirts that overlap, wide at the foot.
  const wide = y => { const k = (y - LOW) / (TOP - LOW), t = k * TIERS, f = t - Math.floor(t); return (1 - k) ** 0.9 * 0.6 * (1.12 - 0.36 * f) + 0.015; };
  const DARK = hex('#0b3a22'), GREEN = hex('#1f7a3f'), LIGHT = hex('#5fae52'), SNOW = hex('#f3f8ff');
  for (let i = 0; i < 26; i++) for (let s = 0; s < 18; s++) { // a dark body inside, so that nothing shows through
    const y = k => mix(LOW, TOP, k / 26), at = (yy, q) => { const a = q / 18 * 2 * Math.PI, r = wide(yy) * 0.66; return [Math.cos(a) * r, yy, Math.sin(a) * r]; };
    const a = at(y(i), s), b = at(y(i), s + 1), c = at(y(i + 1) - 1e-4, s), d = at(y(i + 1) - 1e-4, s + 1); tri(a, c, b, DARK); tri(b, c, d, DARK);
  }
  for (let i = 0; i < 4600; i++) {
    const k = 1 - Math.sqrt(1 - rnd() * 0.9995), y = mix(LOW, TOP, k), a = i * 2.39996 + rnd() * 0.3, r = wide(y) * mix(0.62, 0.86, rnd());
    const out = [Math.cos(a), 0, Math.sin(a)], side = [-out[2], 0, out[0]], long = mix(0.09, 0.16, rnd()) * mix(1, 0.6, k), w = long * 0.17, sway = (rnd() - 0.5) * 0.9, fall = mix(0.05, 0.6, rnd());
    const dir = unit([out[0] + side[0] * sway, -fall, out[2] + side[2] * sway]), foot = [out[0] * r, y, out[2] * r], tip = foot.map((v, j) => v + dir[j] * long), over = unit(cross(dir, cross([0, 1, 0], dir)));
    const across = unit(cross(dir, over)), l = foot.map((v, j) => v + dir[j] * long * 0.35 + across[j] * w), q = foot.map((v, j) => v + dir[j] * long * 0.35 - across[j] * w);
    const n = unit(out.map((v, j) => v * 0.8 + over[j] * 0.75)), base = GREEN.map((v, j) => mix(v, DARK[j], rnd() * 0.6)), end = rnd() < 0.2 ? SNOW : LIGHT.map((v, j) => mix(base[j], v, 0.4 + rnd() * 0.6));
    vert(foot, n, DARK, 0); vert(l, n, base, 0); vert(tip, n, end, 0); vert(foot, n, DARK, 0); vert(tip, n, end, 0); vert(q, n, base, 0);
  }

  /* ---------- balls and lights ---------- */
  function ball(c, r, col, shine, fine = 12) {
    const at = (i, j) => { const u = i / fine * 2 * Math.PI, v = j / (fine / 2) * Math.PI; return [Math.cos(u) * Math.sin(v), Math.cos(v), Math.sin(u) * Math.sin(v)]; };
    for (let i = 0; i < fine; i++) for (let j = 0; j < fine / 2; j++) for (const n of [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]) vert(n.map((v, q) => c[q] + v * r), n, col, shine);
  }
  const halo = (c, col, size, phase) => { for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, -1], [1, 1], [-1, 1]]) glow.push(...c, x, y, ...col, size, phase); };
  const BALLS = ['#d8232f', '#f0b429', '#d8232f', '#2f6fd0', '#e9edf2', '#c2348a'].map(hex);
  for (let i = 0; i < 44; i++) {
    const k = 1 - Math.sqrt(1 - (i + 0.5) / 44 * 0.93), y = mix(LOW, TOP, k), a = i * 2.39996 + 0.7, r = wide(y) * 0.97, size = mix(0.05, 0.028, k);
    ball([Math.cos(a) * r, y - 0.02, Math.sin(a) * r], size, BALLS[i % BALLS.length], 1);
  }
  const LAMPS = ['#ffd27a', '#ffd27a', '#ff6a5a', '#ffd27a', '#7fc4ff', '#8dff9a'].map(hex);
  for (let i = 0; i < 84; i++) { // a string of lights that winds from foot to top
    const k = 1 - Math.sqrt(1 - (i + 0.5) / 84 * 0.97), y = mix(LOW + 0.03, TOP - 0.03, k), a = Math.sqrt(k) * 7.5 * 2 * Math.PI, r = wide(y) * 1.03, c = [Math.cos(a) * r, y, Math.sin(a) * r], col = LAMPS[i % LAMPS.length];
    ball(c, 0.011, col.map(v => mix(v, 1, 0.5)), 2, 6); halo(c, col, 0.075, i * 1.7);
  }

  /* ---------- star, trunk, presents ---------- */
  const GOLD = hex('#ffc93c'), star = q => { const a = q * Math.PI / 5, r = q % 2 ? 0.055 : 0.135; return [Math.sin(a) * r, 0.835 + Math.cos(a) * r, 0]; };
  for (let q = 0; q < 10; q++) for (const z of [0.04, -0.04]) { const a = star(q), b = star(q + 1), m = [0, 0.835, z]; z > 0 ? tri(m, b, a, GOLD, 1.5) : tri(m, a, b, GOLD, 1.5); }
  halo([0, 0.835, 0], hex('#ffcf66'), 0.36, -1);
  const WOOD = hex('#5a3a22');
  for (let i = 0; i < 12; i++) { const at = (q, y) => { const a = q / 12 * 2 * Math.PI; return [Math.cos(a) * 0.065, y, Math.sin(a) * 0.065]; }, a = at(i, -0.88), b = at(i + 1, -0.88), c = at(i, -0.6), d = at(i + 1, -0.6); tri(a, c, b, WOOD); tri(b, c, d, WOOD); }
  function box(x, z, w, h, turn, col, tie) {
    const c = Math.cos(turn), s = Math.sin(turn), slab = (hx, y0, y1, hz, col) => {
      const p = (a, b, e) => [x + a * hx * c - e * hz * s, b ? y1 : y0, z + a * hx * s + e * hz * c];
      const face = (a, b, d, e) => { tri(a, b, d, col, 0.3); tri(a, d, e, col, 0.3); };
      face(p(-1, 1, -1), p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1)); face(p(-1, 0, -1), p(1, 0, -1), p(1, 0, 1), p(-1, 0, 1));
      face(p(-1, 0, 1), p(1, 0, 1), p(1, 1, 1), p(-1, 1, 1)); face(p(1, 0, -1), p(-1, 0, -1), p(-1, 1, -1), p(1, 1, -1));
      face(p(1, 0, 1), p(1, 0, -1), p(1, 1, -1), p(1, 1, 1)); face(p(-1, 0, -1), p(-1, 0, 1), p(-1, 1, 1), p(-1, 1, -1));
    };
    slab(w, -0.88, -0.88 + h, w, col); slab(w * 0.17, -0.881, -0.875 + h, w * 1.02, tie); slab(w * 1.02, -0.881, -0.875 + h, w * 0.17, tie);
    for (const e of [-1, 1]) ball([x + e * w * 0.24 * c, -0.86 + h, z + e * w * 0.24 * s], w * 0.24, tie, 0.3, 8);
  }
  const RED = hex('#c81e2c'), WHITE = hex('#f6f1e6');
  [[0.24, 0.2, 0.1, 0.17, 0.4, RED, GOLD], [-0.25, 0.17, 0.12, 0.13, -0.3, WHITE, RED], [0.03, 0.33, 0.075, 0.1, 0.9, hex('#2a63b8'), WHITE], [-0.17, -0.26, 0.11, 0.16, 0.6, GOLD, RED], [0.2, -0.24, 0.1, 0.12, 0.1, hex('#2f8f55'), WHITE]].forEach(b => box(...b));

  /* ---------- drawing ---------- */
  // Every uniform is read by the vertex shader only, for the same reason as in globe.js.
  const PLACE = `precision highp float; precision highp int;
  uniform vec4 turn; uniform vec3 roll;
  vec3 out_(vec3 m){
    vec3 v = vec3(turn.x * m.x - turn.y * m.z, m.y, turn.y * m.x + turn.x * m.z);
    v = vec3(v.x, turn.z * v.y - turn.w * v.z, turn.w * v.y + turn.z * v.z);
    return vec3(v.x * roll.x + v.y * roll.y, v.y * roll.x - v.x * roll.y, v.z);
  }
  vec4 seen(vec3 v){ float w = 4. - v.z; return vec4(v.xy * 4. / ${SPAN.toFixed(3)}, (w - 4.) / 1.6 * w, w); }`;
  const BODY = build(`#version 300 es
  ${PLACE}
  layout(location=0) in vec3 at; layout(location=1) in vec3 normal; layout(location=2) in vec3 tint; layout(location=3) in float shine;
  out vec3 vN; out vec3 vC; out float vS;
  void main(){ vN = out_(normal); vC = tint; vS = shine; gl_Position = seen(out_(at)); }`, `#version 300 es
  precision highp float; precision highp int;
  in vec3 vN; in vec3 vC; in float vS; out vec4 color;
  void main(){
    vec3 n = normalize(vN), sun = vec3(-.45, .55, .70); float d = dot(n, sun);
    vec3 c = vC * (.30 + 1.05 * max(0., d * .75 + .25)) + vC * max(0., dot(n, vec3(.7, -.2, .5))) * vec3(.30, .18, .10);
    float s = max(0., dot(reflect(-sun, n), vec3(0., 0., 1.)));
    if (vS > .2 && vS < 1.9) c += (pow(s, 40.) * .9 + pow(1. - abs(n.z), 3.) * .18) * min(vS, 1.);
    if (vS > 1.2) c = vS > 1.9 ? vC * 1.3 : c * 1.25 + vC * .15;
    color = vec4(sqrt(clamp(c, 0., 1.)), 1.);
  }`);
  const HALO = build(`#version 300 es
  ${PLACE}
  uniform float time;
  layout(location=0) in vec3 at; layout(location=1) in vec2 corner; layout(location=2) in vec3 tint; layout(location=3) in vec2 kind;
  out vec2 vP; out vec3 vC;
  void main(){
    float on = kind.y < 0. ? .62 + .1 * sin(time * 1.3) : .25 + .75 * smoothstep(-.35, .5, sin(time * 2.1 + kind.y));
    vec3 v = out_(at); v.z += .03; v.xy += corner * kind.x; vP = corner; vC = sqrt(tint) * on; gl_Position = seen(v);
  }`, `#version 300 es
  precision highp float; precision highp int;
  in vec2 vP; in vec3 vC; out vec4 color;
  void main(){ float r = max(0., 1. - length(vP)); color = vec4(vC * (r * r * .75 + pow(r, 8.) * .8), r * r * .12); }`);
  function mesh(data, sizes) {
    const vao = gl.createVertexArray(), step = sizes.reduce((a, b) => a + b); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    sizes.reduce((from, n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, step * 4, from * 4); return from + n; }, 0);
    return { vao, count: data.length / step };
  }
  const body = mesh(solid, [3, 3, 3, 1]), lights = mesh(glow, [3, 2, 3, 2]);
  return function (yaw, pitch, roll, time) {
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (const [u, m] of [[BODY, body], [HALO, lights]]) {
      gl.useProgram(u.prog); gl.bindVertexArray(m.vao);
      gl.uniform4f(u.turn, Math.cos(yaw), -Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)); gl.uniform3f(u.roll, Math.cos(roll), Math.sin(roll), 0);
      if (m === lights) { gl.uniform1f(u.time, time % 6000); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
      gl.drawArrays(gl.TRIANGLES, 0, m.count);
    }
    gl.depthMask(true);
  };
};
