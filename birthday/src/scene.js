// The cake in 3D, drawn with plain WebGL 2.
// The cake's light was baked in Blender (model/cake.py): each point knows how much it gets from
// the left candle, the right candle and daylight. This file mixes those three, and adds the parts
// that change: number candles, flames, smoke, the piped name, reflections and confetti.
// Axes: y is up, the front of the cake faces +z. One unit is the radius of the cake.
const Scene = (() => {
  const MAX = 7;                                      // most candles at once
  const DIGIT = 0.62, DEEP = 0.15;                    // number candles
  const NAME = { arc: 2.0, low: 0.135, high: 0.635 }; // where the name is piped: radians, bottom, top

  const COMMON = `#version 300 es
  precision highp float; precision highp int;                    // phones refuse a program whose two halves read a value with different precision
  const float TOP = 1.016;
  uniform vec3 uEye; uniform float uDay, uTime; uniform int uCount; uniform vec4 uFlame[${MAX}];
  const vec3 WARM = vec3(1., .47, .15);
  vec3 srgb(vec3 c) { c = max(c, 0.); return mix(12.92 * c, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
  vec3 soft(vec3 c) { return mix(c, .68 + .32 * tanh((c - .68) / .32), step(.68, c)); }
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float window(vec3 d, vec3 c, vec2 size, float edge) {          // a window with four panes, seen in a reflection
    vec3 t = normalize(cross(vec3(0, 1, 0), c)), b = cross(c, t); float k = dot(d, c); if (k <= 0.) return 0.;
    vec2 q = vec2(dot(d, t), dot(d, b)) / k, w = smoothstep(size + edge, size - edge, abs(q));
    vec2 bar = smoothstep(vec2(.012), vec2(.012 + edge), abs(q)); return w.x * w.y * mix(1., bar.x * bar.y, .75); }
  const vec3 KEY = vec3(-.55, .70, .46), RIM = vec3(.63, .60, -.49);
  `;
  const ROOM = `
  uniform vec3 uWall, uNightWall; uniform vec2 uGlow, uCandle; uniform float uUnit;
  vec3 room() {                                                  // the wall by candlelight
    vec2 d = (gl_FragCoord.xy - uGlow) / uUnit * vec2(.80, 1.); float r2 = dot(d, d), both = (uCandle.x + uCandle.y) * .5;
    return uNightWall + vec3(.40, .10, .07) * WARM * both * (.17 / (1. + r2 * 1.5) + .17 * exp(-r2 * .75));
  }`;

  // ------------------------------------------------------------ cake, stand and table
  const CAKE_V = COMMON + `
  layout(location=0) in vec3 aPos; layout(location=1) in float aPart; layout(location=2) in vec3 aNor; layout(location=3) in vec3 aLight;
  uniform vec3 uLo, uHi, uLightMax; uniform mat4 uView; uniform float uMirror;
  out vec3 vP, vN, vL; flat out int vPart;
  void main() { vP = mix(uLo, uHi, aPos); vN = aNor; vL = aLight * aLight * uLightMax; vPart = int(aPart + .5);
    vec3 p = vP; if (uMirror > .5) p.y = 2. * TOP - p.y; gl_Position = uView * vec4(p, 1.); }`;
  const CAKE_F = COMMON + ROOM + `
  in vec3 vP, vN, vL; flat in int vPart; out vec4 o;
  uniform vec3 uCol[8], uIcing; uniform vec2 uSize; uniform float uMirror; uniform vec4 uFoot[${MAX}];
  uniform sampler2D uName, uReflect;
  void main() {
    if (uMirror > .5 && vP.y < TOP + .004) discard;
    vec3 N = normalize(vN), V = normalize(uEye - vP), base = uCol[vPart];
    float candle = vL.r * uCandle.x + vL.g * uCandle.y, day = vL.b, both = uCandle.x + uCandle.y, shade = 1., gloss = 0.;

    if (vPart == 7) {                                           // the table is the page colour, darkened by shadow
      float r = length(vP.xz), fade = 1. - smoothstep(3.4, 8.6, r);
      vec3 lit = uWall * mix(1., min(day, 1.03), fade);
      vec3 dark = mix(room(), uNightWall * mix(.35, 1., clamp(day, 0., 1.)) + vec3(.40, .10, .10) * WARM * candle * .55, fade);
      o = vec4(srgb(mix(dark, lit, uDay)) + (hash(gl_FragCoord.xy) - .5) / 255., 1.); return;
    }
    if (vPart == 0) {                                           // frosting: a scraped surface with the name piped on it
      float a = atan(vP.x, vP.z), comb = noise(vec2(a * 3., vP.y * 70.)) + .5 * noise(vec2(a * 9. + 7., vP.y * 150.));
      shade *= .955 + .06 * comb;
      vec2 uv = vec2(a / ${NAME.arc.toFixed(3)} + .5, (vP.y - ${NAME.low.toFixed(3)}) / ${(NAME.high - NAME.low).toFixed(3)});
      if (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) {
        vec4 t = texture(uName, uv); vec2 e = vec2(1. / 1024., 1. / 256.) * 1.5;
        vec2 g = vec2(texture(uName, uv + vec2(e.x, 0)).g - texture(uName, uv - vec2(e.x, 0)).g,
                      texture(uName, uv + vec2(0, e.y)).g - texture(uName, uv - vec2(0, e.y)).g);
        N = normalize(N - (g.x * vec3(cos(a), 0, -sin(a)) + g.y * vec3(0, 1, 0)) * 2.6 * t.r);
        float form = .72 + .42 * max(dot(N, KEY), 0.) + .16 * N.y + .30 * (1. - uDay);
        base = mix(base, uIcing, t.r); shade = mix(shade * (1. - .42 * t.b), form, t.r); gloss = .55 * t.r;
      }
    }
    if (vPart == 1) {                                           // the glaze is wet: candles darken and mirror in it
      gloss = 1.;
      if (N.y > .8) for (int i = 0; i < uCount; i++) {
        vec4 f = uFoot[i]; vec2 d = max(abs(vP.xz - f.xy) - f.zw, 0.), c = max(abs(vP.xz - f.xy - vec2(.13, -.10)) - f.zw, 0.);
        shade *= 1. - .55 * exp(-length(d) * 22.); day *= 1. - .38 * exp(-length(c) * 9.) * uDay;
      }
    }
    if (vPart == 3) gloss = 1.; if (vPart == 6) gloss = .7; if (vPart == 4) gloss = .25;

    float bounce = both * day * mix(.022, .095, smoothstep(-.5, .95, vP.y));
    vec3 warm = WARM * (candle + bounce) * 1.15, cool = vec3(.34, .13, .20) * .30 * day;
    vec3 light = mix(warm + cool, vec3(1.02, .985, .94) * day * .72, uDay);
    vec3 c = base * light * shade;
    if (vPart == 2 || vPart == 0) c += base * vec3(.10, .035, .02) * light * pow(1. - max(dot(N, V), 0.), 2.);   // light inside the cream

    if (gloss > 0.) {
      vec3 R = reflect(-V, N); float F = .045 + .955 * pow(1. - max(dot(N, V), 0.), 5.), open = smoothstep(.04, .45, day);
      float edge = vPart == 1 ? .07 : .035;
      vec3 sky = mix(uWall * .55, vec3(.95), smoothstep(-.1, .7, R.y)) * .55;
      vec3 shine = (window(R, KEY, vec2(.25, .32), edge) * 5.5 + window(R, RIM, vec2(.22, .16), edge) * 2.2) * vec3(1., .97, .92);
      float top = vPart == 1 ? smoothstep(.93, .995, N.y) : 0.;
      vec3 far = sky;
      if (top > 0. && uMirror < .5) {
        vec2 s = gl_FragCoord.xy / uSize + vec2(N.x, -N.z) * .05, k = vec2(.9, 1.6) / uSize * 3.;
        vec3 m = texture(uReflect, s).rgb * .34 + texture(uReflect, s + k).rgb * .165 + texture(uReflect, s - k).rgb * .165
               + texture(uReflect, s + vec2(k.x, -k.y)).rgb * .165 + texture(uReflect, s - vec2(k.x, -k.y)).rgb * .165;
        m *= m; far = mix(mix(vec3(0), sky, uDay), m, top); F = mix(F, max(F, .20), top);
      }
      c = mix(c, c * .82 + far * open, F * gloss * mix(top, 1., uDay)) + shine * (F + .012) * open * uDay * gloss;
      if (uDay < 1.) for (int i = 0; i < uCount; i++) {
        vec3 L = uFlame[i].xyz - vP; float d2 = dot(L, L);
        c += WARM * vec3(1., 1.35, 1.9) * pow(max(dot(R, L / sqrt(d2)), 0.), 260.) * uFlame[i].w / (.35 + d2) * 2.4 * smoothstep(.01, .08, candle) * gloss * (1. - uDay);
      }
    }
    o = vec4(uMirror > .5 ? sqrt(max(soft(c), 0.)) : srgb(soft(c)) + (hash(gl_FragCoord.xy) - .5) / 255., 1.);
  }`;

  // ------------------------------------------------------------ candles
  const WAX_V = COMMON + `
  layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aInfo;
  uniform mat4 uView; uniform float uMirror; out vec3 vP, vN; out vec4 vI;
  void main() { vP = aPos; vN = aNor; vI = aInfo; vec3 p = aPos; if (uMirror > .5) p.y = 2. * TOP - p.y; gl_Position = uView * vec4(p, 1.); }`;
  const WAX_F = COMMON + `
  in vec3 vP, vN; in vec4 vI; out vec4 o;
  uniform vec3 uWaxA, uWaxB, uGlaze, uWall; uniform float uMirror, uEmber[${MAX}];
  void main() {
    if (uMirror > .5 && vP.y < TOP) discard;
    vec3 N = normalize(vN), V = normalize(uEye - vP), base; int me = int(vI.x + .5); float kind = vI.y;
    if (kind < .5) base = mix(uWaxB, uWaxA, smoothstep(.90, .97, abs(N.z)));                         // number: coloured face, pale edge
    else if (kind < 1.5) base = mix(uWaxA, uWaxB, smoothstep(.42, .5, abs(fract(vI.z + vI.w * 2.6) - .5) * 2.)); // stick: twisted stripe
    else base = vec3(.035, .022, .018);
    float h = vP.y - TOP, foot = smoothstep(-.02, .20, h);
    vec3 up = mix(uGlaze * .8, vec3(.62), N.y * .5 + .5) * mix(.55, 1., foot);
    vec3 dayLight = up + vec3(1., .97, .92) * .82 * max((dot(N, KEY) + .18) / 1.18, 0.) * mix(.7, 1., foot);
    vec3 night = vec3(.05, .017, .024) * (.6 + .4 * N.z) + uGlaze * WARM * .10 * (1. - foot);
    for (int i = 0; i < uCount; i++) {
      vec3 L = uFlame[i].xyz - vP; float d = length(L); L /= d;
      if (i == me) night += (WARM * 2.6 * exp(-d * 5.2) + vec3(1., .22, .05) * .62 * exp(-d * 2.1)) * uFlame[i].w;  // wax lets its own light through
      else night += WARM * .20 * max(dot(N, L) + .25, 0.) / (.12 + d * d) * uFlame[i].w;
    }
    vec3 c = base * mix(night, dayLight, uDay);
    vec3 R = reflect(-V, N); float F = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.);
    if (kind < 1.5) c += window(R, KEY, vec2(.3, .4), .2) * (F + .02) * 1.6 * uDay + F * .25 * mix(uWall, vec3(1), .5) * uDay;
    else c += vec3(1.4, .22, .03) * uEmber[me] * smoothstep(.55, 1., vI.w);
    o = vec4(uMirror > .5 ? sqrt(max(soft(c), 0.)) : srgb(soft(c)), 1.);
  }`;

  // ------------------------------------------------------------ flames and their halo
  const FIRE_V = COMMON + `
  uniform mat4 uView; uniform float uMirror, uLean; out vec2 vQ; flat out int vI; flat out float vHalo;
  void main() {
    int i = gl_InstanceID % ${MAX}; vHalo = gl_InstanceID >= ${MAX} ? 1. : 0.; vI = i;
    vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec4 f = uFlame[i];
    if (i >= uCount || f.w < .004) { gl_Position = vec4(2.); return; }
    vec3 right = normalize(cross(vec3(0, 1, 0), uEye - f.xyz)), p; float size = .55 + .45 * min(f.w, 1.);
    if (vHalo > .5) { vQ = c * 2. - 1.; p = f.xyz + vec3(0, .10, 0) + (right * vQ.x + vec3(0, 1, 0) * vQ.y) * .62; }
    else { vQ = vec2(c.x * 2. - 1., c.y); p = f.xyz + vec3(0, -.035, 0) + right * vQ.x * .135 + vec3(0, 1, 0) * vQ.y * .345 * size; }
    if (uMirror > .5) p.y = 2. * TOP - p.y; gl_Position = uView * vec4(p, 1.);
    gl_Position.z -= .002 * gl_Position.w;
  }`;
  const FIRE_F = COMMON + `
  in vec2 vQ; flat in int vI; flat in float vHalo; out vec4 o; uniform float uLean, uMirror;
  void main() {
    float power = uFlame[vI].w; vec3 c;
    if (vHalo > .5) { float r = length(vQ); c = WARM * vec3(1., .75, .7) * (.045 * pow(max(1. - r, 0.), 1.7) + .16 * pow(max(1. - r, 0.), 6.)) * power; }
    else {
      float y = vQ.y, x = vQ.x, s = float(vI) * 7.3;
      x += uLean * pow(y, 1.5) * .95 + (noise(vec2(y * 2.4 - uTime * 2.6, s)) - .5) * (.42 + abs(uLean) * .8) * y;
      float w = .82 * pow(max(y, 0.), .48) * pow(max(1. - y, 0.), 1.02) + .0001, d = abs(x) / w;
      float body = smoothstep(1., .35, d) * smoothstep(0., .05, y);
      float core = smoothstep(1., .1, length(vec2(x / (w * .8), (y - .30) / .27)));
      c = vec3(1.5, .34, .035) * body + vec3(1.2, .92, .35) * pow(body, 2.2) + vec3(.9, .85, .7) * core;
      c *= mix(vec3(.30, .34, .9), vec3(1.), smoothstep(.02, .20, y)) * min(power * 1.4, 1.2);
    }
    o = vec4((uMirror > .5 ? sqrt(c) * .9 : srgb(c)) * (1. - uDay), 0.);
  }`;

  // ------------------------------------------------------------ smoke, wall and confetti
  const SMOKE_V = COMMON + `
  uniform mat4 uView; uniform float uSmoke[${MAX}]; out vec2 vQ; flat out int vI;
  void main() { int i = gl_InstanceID; vI = i; vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    if (uSmoke[i] < 0. || uSmoke[i] > 1.) { gl_Position = vec4(2.); return; }
    vec3 f = uFlame[i].xyz, right = normalize(cross(vec3(0, 1, 0), uEye - f)); vQ = vec2(c.x * 2. - 1., c.y);
    gl_Position = uView * vec4(f + right * vQ.x * .42 + vec3(0, vQ.y * 1.35 - .03, 0), 1.); }`;
  const SMOKE_F = COMMON + `
  in vec2 vQ; flat in int vI; out vec4 o; uniform float uSmoke[${MAX}];
  void main() {
    float t = uSmoke[vI], y = vQ.y, s = float(vI) * 3.7, a = 0., clock = t * 9.;
    for (float k = 0.; k < 2.; k++) {
      float x = vQ.x + sin(y * 5.5 - clock * .9 + s + k * 2.1) * .20 * y + sin(y * 12. - clock * 1.5 + s * 2.) * .10 * y * y + (noise(vec2(y * 3. - clock * .6, s + k)) - .5) * .5 * y * y;
      float w = .028 + .16 * y * (1. + k); a += exp(-x * x / (w * w)) * (.55 - .2 * k);
    }
    float rise = smoothstep(y - .02, y + .28, t * 2.6), end = 1. - smoothstep(.45, 1., t);
    a *= rise * end * (1. - smoothstep(.45, 1., y)) * smoothstep(0., .03, y) * mix(.55, .5, uDay);
    o = vec4(mix(vec3(.52, .42, .44), vec3(1.), uDay) * a, a);
  }`;
  const WALL_V = COMMON + `void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., .9999, 1.); }`;
  const WALL_F = COMMON + ROOM + `
  out vec4 o; uniform float uMirror;
  void main() {
    vec3 c = mix(room(), uWall, uDay);
    o = vec4(uMirror > .5 ? sqrt(c * mix(1., .75, uDay)) : srgb(c) + (hash(gl_FragCoord.xy) - .5) / 255., 1.);
  }`;
  const BITS_V = COMMON + `
  uniform float uBits, uAspect, uPx; uniform vec3 uPaper[5]; out vec2 vQ; out vec3 vC; flat out float vKind;
  float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  void main() {
    float i = float(gl_InstanceID), a = h1(i), b = h1(i + 71.), c = h1(i + 143.), d = h1(i + 211.), e = h1(i + 307.);
    vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vQ = q; vKind = floor(e * 3.);
    float side = a < .5 ? -1. : 1., t = max(uBits - c * .35, 0.), drag = 1. - exp(-2.6 * t);
    vec2 from = vec2(side * 1.12, -.55 - .3 * d), speed = vec2(-side * (.5 + 2.5 * b) / max(uAspect, .8), 2.3 + 2.6 * d);
    vec2 p = from + speed * drag / 2.6 * vec2(1.9, 1.) + vec2(sin(t * (1.5 + d) + i) * .05 / uAspect, -.17 * t * t / (1. + .28 * t));
    float spin = t * (2. + 5. * b) + i, flip = cos(t * (4. + 5. * c) + i), size = (9. + 9. * d) * uPx;
    q *= vec2(1., (vKind > 1.5 ? .38 : .8) * (abs(flip) * .9 + .1)); q = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * q;
    vC = uPaper[gl_InstanceID % 5] * (flip > 0. ? 1. : .72);
    gl_Position = vec4(p + q * size * vec2(1. / uAspect, 1.), -.9, 1.); if (t <= 0.) gl_Position = vec4(2.);
  }`;
  const BITS_F = COMMON + `
  in vec2 vQ; in vec3 vC; flat in float vKind; out vec4 o;
  void main() { if (vKind < .5 && dot(vQ, vQ) > 1.) discard; if (vKind > .5 && vKind < 1.5 && abs(vQ.x) > (1. - vQ.y) * .55 + .02) discard; o = vec4(srgb(vC), 1.); }`;

  // ------------------------------------------------------------ helpers
  const linear = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  const flat = (list) => new Float32Array(list.flat());
  const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const times = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };

  // The cake is a file beside the page. In the one-file version build.mjs puts it inside the page instead, zipped.
  async function load() {
    if (typeof Model === 'undefined') return (await fetch('model.json')).json();
    const zipped = Uint8Array.from(atob(Model), (c) => c.charCodeAt(0));
    return new Response(new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  }

  // The first line of model.json says what its numbers mean. Here every point becomes 16 bytes for the graphics card.
  function unpack([head, ...parts]) {
    const total = (size) => parts.reduce((n, p) => n + size(p), 0), index = new Uint32Array(total((p) => p.triangles.length)), mesh = new DataView(new ArrayBuffer(total((p) => p.x.length) * 16));
    const each = (list, put) => { for (let k = 0, v = 0; k < list.length; k++) put(k, v += list[k]); };
    let first = 0, at = 0;
    parts.forEach((p, number) => {
      const start = first * 16, corner = at;
      [p.x, p.y, p.z].forEach((list, c) => each(list, (k, v) => mesh.setUint16(start + k * 16 + c * 2, v, true)));
      p.normal.forEach((list, c) => each(list, (k, v) => mesh.setInt8(start + k * 16 + 8 + c, v)));
      p.light.forEach((list, c) => each(list, (k, v) => mesh.setUint8(start + k * 16 + 12 + c, v)));
      for (let k = 0; k < p.x.length; k++) mesh.setUint8(start + k * 16 + 6, number);
      const point = first; each(p.triangles, (k, v) => { index[corner + k] = point + v; });
      first += p.x.length; at += p.triangles.length;
    });
    return { head, index, mesh: mesh.buffer };
  }

  // Turns a digit's outline into a thick candle with rounded edges.
  function extrude(digit, x0, scale, me, out) {
    const points = [], ringOf = [], bevel = Digits.bevel * scale;
    for (const l of digit.loops) {
      const n = l.length / 2, P = (i) => [l[((i + n) % n) * 2] * scale, l[((i + n) % n) * 2 + 1] * scale];
      const edge = (i) => { const [a, b] = [P(i), P(i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]; };
      const start = points.length;
      for (let i = 0; i < n; i++) {
        const a = edge(i - 1), b = edge(i), c = a[0] * b[0] + a[1] * b[1], k = 1 / Math.max(1 + c, 0.25);
        points.push({ p: P(i), miter: [(a[0] + b[0]) * k, (a[1] + b[1]) * k], a, b, sharp: c < 0.8 });
      }
      ringOf.push([start, n]);
    }
    const push = (p, inset, z, nx, ny, nz) => { out.v.push(x0 + p.p[0] - p.miter[0] * inset, TOPY + p.p[1] - p.miter[1] * inset, z, nx, ny, nz, me, 0, 0, 0); return out.v.length / 10 - 1; };
    const half = DEEP / 2, rings = [];
    for (let s = -1; s <= 1; s += 2) for (let j = 0; j < 4; j++) { const a = (s < 0 ? 3 - j : j) / 3 * Math.PI / 2; rings.push([s * (half - bevel + bevel * Math.sin(a)), bevel * (1 - Math.cos(a)), Math.cos(a), s * Math.sin(a)]); }
    for (const [start, n] of ringOf) for (let i = 0; i < n; i++) {
      const p = points[start + i], q = points[start + ((i + 1) % n)];
      const smooth = (v, e) => { const m = v.sharp ? e : norm([v.a[0] + v.b[0], v.a[1] + v.b[1], 0]); return m; };
      const np = smooth(p, p.b), nq = smooth(q, p.b); let last = null;
      for (const [z, inset, side, face] of rings) {
        const now = [push(p, inset, z, np[0] * side, np[1] * side, face), push(q, inset, z, nq[0] * side, nq[1] * side, face)];
        if (last) out.i.push(last[0], last[1], now[1], last[0], now[1], now[0]);
        last = now;
      }
    }
    for (const s of [-1, 1]) { const base = out.v.length / 10; for (const p of points) push(p, bevel, s * half, 0, 0, s); for (const t of digit.tris) out.i.push(base + t); }
  }

  function tube(x, z, y0, y1, radius, me, kind, bend, out, sides = 18, rows = 2) {
    const base = out.v.length / 10;
    for (let r = 0; r <= rows + 1; r++) { const cap = r > rows, k = Math.min(r / rows, 1);
      for (let s = 0; s <= sides; s++) { const a = s / sides * Math.PI * 2, q = cap ? 0 : radius;
        out.v.push(x + Math.cos(a) * q + bend * k * k, y0 + (y1 - y0) * k + (cap ? radius * 0.35 : 0), z + Math.sin(a) * q, Math.cos(a) * (cap ? 0 : 1), cap ? 1 : 0, Math.sin(a) * (cap ? 0 : 1), me, kind, s / sides, k); } }
    for (let r = 0; r <= rows; r++) for (let s = 0; s < sides; s++) { const a = base + r * (sides + 1) + s, b = a + sides + 1; out.i.push(a, b, b + 1, a, b + 1, a + 1); }
  }

  let TOPY = 1.016;

  // ------------------------------------------------------------ the scene itself
  // hooks.flames(lit, all) runs when a candle goes out, hooks.lost() if the graphics card gives up or draws nothing.
  // Resolves to null where the browser cannot show it.
  async function create(canvas, stage, hooks) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!gl) return null; canvas.style.visibility = 'hidden';                 // an empty canvas is black, so it waits for its first picture (see step)
    const { head, index, mesh } = unpack(await load());
    TOPY = head.top;

    const program = (vs, fs) => {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), name = a.name.replace('[0]', ''), at = gl.getUniformLocation(p, a.name);
        u[name] = (v) => { const T = gl; switch (a.type) { case T.FLOAT: v.length ? gl.uniform1fv(at, v) : gl.uniform1f(at, v); break; case T.INT: case T.SAMPLER_2D: gl.uniform1i(at, v); break;
          case T.FLOAT_VEC2: gl.uniform2fv(at, v); break; case T.FLOAT_VEC3: gl.uniform3fv(at, v); break; case T.FLOAT_VEC4: gl.uniform4fv(at, v); break; case T.FLOAT_MAT4: gl.uniformMatrix4fv(at, false, v); } }; }
      return { use(values) { gl.useProgram(p); for (const k in values) u[k]?.(values[k]); } };
    };
    const cakeP = program(CAKE_V, CAKE_F), waxP = program(WAX_V, WAX_F), fireP = program(FIRE_V, FIRE_F),
      smokeP = program(SMOKE_V, SMOKE_F), wallP = program(WALL_V, WALL_F), bitsP = program(BITS_V, BITS_F);

    const buffers = (vertices, indices, layout, stride) => {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); if (vertices) gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); if (indices) gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      layout.forEach(([size, type, normal, offset], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, type, normal, stride, offset); });
      gl.bindVertexArray(null); return { vao, vb, ib, count: indices ? indices.length : 0 };
    };
    const cake = buffers(mesh, index, [[3, gl.UNSIGNED_SHORT, true, 0], [1, gl.UNSIGNED_BYTE, false, 6], [3, gl.BYTE, true, 8], [3, gl.UNSIGNED_BYTE, true, 12]], 16);
    const wax = buffers(null, null, [[3, gl.FLOAT, false, 0], [3, gl.FLOAT, false, 12], [4, gl.FLOAT, false, 24]], 40);
    const none = gl.createVertexArray();

    const texture = (filter) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const nameTex = texture(gl.LINEAR_MIPMAP_LINEAR), mirrorTex = texture(gl.LINEAR), mirrorDepth = gl.createRenderbuffer(), mirror = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, nameTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.generateMipmap(gl.TEXTURE_2D);

    const state = { day: 0, dayTo: 0, bits: -1, wind: 0, lean: 0, yaw: 0, yawTo: 0, turn: 0, pitch: 0.25, pitchTo: 0.25, calm: false, dead: false, dirty: true };
    let sharp = 1, slow = 0, candles = [], colours = null, W = 0, HT = 0, px = 1, unit = 1, cx = 0, cy = 0, foot = new Float32Array(MAX * 4);

    // -------- candles: the age as numbers, or five sticks when no age is known
    function setCandles(text) {
      const out = { v: [], i: [] }, list = [...text].map((c) => Digits[c]).filter(Boolean); foot = new Float32Array(MAX * 4); candles = [];
      if (list.length) {
        const gap = 0.075, wide = list.reduce((s, d) => s + d.w, 0) + gap * (list.length - 1) / DIGIT, scale = Math.min(DIGIT, 0.98 / wide);
        let x = -wide * scale / 2;
        list.slice(0, 3).forEach((d, i) => {
          extrude(d, x, scale, i, out);
          const wx = x + d.wick * scale, top = TOPY + d.h * scale;
          tube(wx, 0, top - 0.012, top + 0.062, 0.0085, i, 2, 0.012, out, 7, 4);
          candles.push({ x: wx + 0.012, y: top + 0.058, z: 0 });
          foot.set([x + d.w * scale / 2, 0, d.w * scale / 2 - 0.02, DEEP / 2 - 0.01], i * 4); x += d.w * scale + gap;
        });
      } else {
        for (let i = 0; i < 5; i++) {
          const x = (i - 2) * 0.205, z = [0.10, -0.08, 0.05, -0.10, 0.09][i], top = TOPY + [0.47, 0.53, 0.56, 0.52, 0.48][i];
          tube(x, z, TOPY - 0.01, top, 0.031, i, 1, 0, out, 22, 1);
          tube(x, z, top, top + 0.066, 0.0075, i, 2, 0.012, out, 7, 4);
          candles.push({ x: x + 0.012, y: top + 0.060, z }); foot.set([x, z, 0.018, 0.018], i * 4);
        }
      }
      candles.forEach((c, i) => Object.assign(c, { life: +!state.dayTo, lit: !state.dayTo, out: -1, seed: i * 5.3, tough: 0.72 + ((i * 7) % candles.length) / candles.length * 0.75 }));
      gl.bindVertexArray(wax.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, wax.vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out.v), gl.STATIC_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(out.i), gl.STATIC_DRAW); gl.bindVertexArray(null); wax.count = out.i.length; state.dirty = true;
    }

    // -------- the name: red holds the letters, green their height, blue the shadow they cast
    function setName(text, font, weight) {
      const w = 1024, h = 256, cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), c = cv.getContext('2d', { willReadFrequently: true });
      let size = 240; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      const measure = () => { c.font = `${weight} ${size}px ${font}`; const m = c.measureText(text); return { l: m.actualBoundingBoxLeft, r: m.actualBoundingBoxRight, a: m.actualBoundingBoxAscent, d: m.actualBoundingBoxDescent }; };
      let m = measure(); size = Math.max(24, Math.min(size, size * (w - 90) / (m.l + m.r), size * (h - 36) / (m.a + m.d))); m = measure();
      const x = w / 2 + (m.l - m.r) / 2, y = h / 2 + (m.a - m.d) / 2, line = weight === 400 ? size * 0.05 : size * 0.022;
      const pass = (blur, dx, dy, grow) => { c.clearRect(0, 0, w, h); c.save(); c.lineJoin = c.lineCap = 'round'; c.fillStyle = c.strokeStyle = '#000'; c.lineWidth = line + grow;
        const off = blur ? 4000 : 0; if (blur) { c.shadowColor = '#000'; c.shadowBlur = blur * 2; c.shadowOffsetX = off + dx; c.shadowOffsetY = dy; }
        c.fillText(text, x - off, y); c.strokeText(text, x - off, y); c.restore(); return c.getImageData(0, 0, w, h).data; };
      const ink = pass(0, 0, 0, 0), height = pass(Math.max(2.4, size * 0.026), 0, 0, 0), shadow = pass(6, 3, 6, 2), data = new Uint8Array(w * h * 4);
      for (let row = 0; row < h; row++) for (let col = 0; col < w; col++) { const s = (row * w + col) * 4, d = ((h - 1 - row) * w + col) * 4; data[d] = ink[s + 3]; data[d + 1] = height[s + 3]; data[d + 2] = shadow[s + 3]; data[d + 3] = 255; }
      gl.bindTexture(gl.TEXTURE_2D, nameTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); gl.generateMipmap(gl.TEXTURE_2D); state.dirty = true;
    }

    function setColours(c) {
      const parts = ['frosting', 'glaze', 'cream', 'cherry', 'stem', 'nut', 'plate', 'wall'].map((k) => linear(c[k]));
      colours = { parts: flat(parts), icing: linear(c.icing), wall: linear(c.wall), night: linear(c.night), a: linear(c.wax), b: linear(c.waxEdge), glaze: linear(c.glaze), paper: flat(c.paper.map(linear)) };
      state.dirty = true;
    }

    // -------- size: the cake is fitted into the stage element, wherever the layout puts it
    function resize() {
      const box = canvas.getBoundingClientRect(), s = stage.getBoundingClientRect(); if (!box.width || !box.height) return;
      px = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.4e6 / (box.width * box.height))) * sharp;
      const w = Math.round(box.width * px), h = Math.round(box.height * px);
      if (w !== W || h !== HT) {
        W = canvas.width = w; HT = canvas.height = h;
        gl.bindTexture(gl.TEXTURE_2D, mirrorTex); const mw = Math.ceil(w / 2), mh = Math.ceil(h / 2);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, mw, mh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindRenderbuffer(gl.RENDERBUFFER, mirrorDepth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, mw, mh);
        gl.bindFramebuffer(gl.FRAMEBUFFER, mirror); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mirrorTex, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, mirrorDepth); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      unit = Math.min(s.width / 3.0, s.height / 2.78) * px;
      cx = (s.left - box.left + s.width / 2) * px; cy = (s.top - box.top + s.height / 2) * px + 0.05 * unit; state.dirty = true;
    }

    function camera() {
      const far = 8.4, look = [0, 0.62, 0], yaw = state.yaw + state.turn, p = state.pitch;
      const eye = [look[0] + far * Math.sin(yaw) * Math.cos(p), look[1] + far * Math.sin(p), look[2] + far * Math.cos(yaw) * Math.cos(p)];
      const z = norm([eye[0] - look[0], eye[1] - look[1], eye[2] - look[2]]), x = norm(cross([0, 1, 0], z)), y = cross(z, x), near = 2, end = 40;
      const v = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
      const m = [2 * unit * far / W, 0, 0, 0, 0, 2 * unit * far / HT, 0, 0, -(2 * cx / W - 1), -(1 - 2 * cy / HT), -(end + near) / (end - near), -1, 0, 0, -2 * end * near / (end - near), 0];
      return { eye, view: times(m, v), lift: Math.cos(p) };
    }

    // -------- drawing
    function draw(now) {
      const t = state.calm ? 3.1 : now / 1000, cam = camera(), n = candles.length, flames = new Float32Array(MAX * 4), smoke = new Float32Array(MAX).fill(-1), ember = new Float32Array(MAX);
      let left = 0, right = 0;
      candles.forEach((c, i) => {
        const wave = state.calm ? 1 : 0.93 + 0.07 * Math.sin(t * 9 + c.seed) * Math.sin(t * 5.3 + c.seed * 2) - 0.04 * Math.sin(t * 21 + c.seed);
        const power = c.life > 0 ? (0.25 + 0.75 * c.life) * wave * (1 - Math.min(1, Math.abs(state.lean)) * 0.35) : 0;
        flames.set([c.x, c.y, c.z, power], i * 4); const side = Math.min(1, Math.max(0, 0.5 - c.x / 0.54)); left += power * side * 2 / n; right += power * (1 - side) * 2 / n;
        if (c.out >= 0) { const age = (now - c.out) / 1000; smoke[i] = state.calm ? -1 : age / 4.6; ember[i] = Math.max(0, 1 - age / 1.6); }
      });
      const glow = [cx, HT - cy + (TOPY + 0.75 - 0.62) * cam.lift * unit];

      const pass = (mirrored) => {
        const s = mirrored ? 0.5 : 1;
        const shared = { uEye: cam.eye, uView: cam.view, uMirror: +mirrored, uDay: state.day, uTime: t, uCount: n, uFlame: flames, uCandle: [left, right],
          uWall: colours.wall, uNightWall: colours.night, uGlow: glow.map((v) => v * s), uUnit: unit * s };
        gl.bindFramebuffer(gl.FRAMEBUFFER, mirrored ? mirror : null); gl.viewport(0, 0, Math.ceil(W * s), Math.ceil(HT * s));
        gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); gl.disable(gl.BLEND); gl.depthMask(true);
        gl.bindVertexArray(none); gl.disable(gl.DEPTH_TEST);
        wallP.use(shared); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.enable(gl.DEPTH_TEST);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, nameTex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mirrored ? null : mirrorTex); gl.activeTexture(gl.TEXTURE0);
        gl.bindVertexArray(cake.vao);
        cakeP.use({ ...shared, uLo: head.lo, uHi: head.hi, uLightMax: head.light, uCol: colours.parts, uIcing: colours.icing, uSize: [W, HT], uFoot: foot, uName: 0, uReflect: 1 });
        gl.drawElements(gl.TRIANGLES, cake.count, gl.UNSIGNED_INT, 0);
        gl.bindVertexArray(wax.vao); waxP.use({ ...shared, uWaxA: colours.a, uWaxB: colours.b, uGlaze: colours.glaze, uEmber: ember });
        gl.drawElements(gl.TRIANGLES, wax.count, gl.UNSIGNED_INT, 0);
        gl.bindVertexArray(none); gl.enable(gl.BLEND); gl.depthMask(false);
        if (state.day < 1 && left + right > 0) { gl.blendFunc(gl.ONE, gl.ONE); fireP.use({ ...shared, uLean: state.lean }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, MAX * 2); }
        if (!mirrored && smoke.some((v) => v >= 0 && v <= 1)) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); smokeP.use({ ...shared, uSmoke: smoke }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
        gl.depthMask(true);
      };
      pass(true); pass(false);
      if (state.bits >= 0) { gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(none);
        bitsP.use({ uBits: state.bits, uAspect: W / HT, uPx: 2 * px / HT, uPaper: colours.paper }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 190); }
    }

    // Some graphics cards accept everything and still draw nothing. No wall is ever pure black, so a black column down the middle means that.
    function blank() {
      const dots = new Uint8Array(HT * 4).fill(1); gl.readPixels(W >> 1, 0, 1, HT, gl.RGBA, gl.UNSIGNED_BYTE, dots);
      let black = 0; for (let i = 0; i < dots.length; i += 4) black += !(dots[i] || dots[i + 1] || dots[i + 2]); return black > HT / 4;
    }

    // -------- time
    let last = 0, request = 0, seen = true, moving = false;
    const busy = () => state.day !== state.dayTo || state.bits >= 0 || state.wind > 0 || Math.abs(state.lean) > 0.002 || Math.abs(state.yaw - state.yawTo) + Math.abs(state.pitch - state.pitchTo) > 0.0005
      || candles.some((c) => (c.lit && !state.calm && state.day < 1) || (c.out >= 0 && !state.calm && performance.now() - c.out < 4800));
    function step(now) {
      request = 0; const dt = moving ? Math.min(0.25, (now - last) / 1000) : 0.016; last = now; moving = false;    // after a pause, time goes on from where it stopped
      if (state.dead || !W || !colours) return;
      slow = dt > 0.042 ? slow + dt : Math.max(0, slow - dt);       // below 24 frames a second the picture gets softer, because even movement matters more
      if (slow > 1.2 && sharp > 0.5) { sharp = Math.max(0.5, sharp * (dt > 0.12 ? 0.6 : 0.8)); slow = 0; resize(); }
      const ease = 1 - Math.exp(-dt * 6), goal = state.wind > 0 ? 0.55 + state.wind * 0.65 : 0;
      state.lean += (goal - state.lean) * (1 - Math.exp(-dt * (goal ? 10 : 5))); state.yaw += (state.yawTo - state.yaw) * ease; state.pitch += (state.pitchTo - state.pitch) * ease;
      let changed = false;
      for (const c of candles) if (c.lit) {
        c.life += state.wind > 0 ? -dt * state.wind / c.tough : dt * 0.22;
        if (c.life <= 0) { c.life = 0; c.lit = false; c.out = now; changed = true; } else c.life = Math.min(1, c.life);
      }
      if (state.day !== state.dayTo) { const d = state.calm ? 1 : dt / (state.dayTo ? 1.15 : 0.5); state.day = state.dayTo ? Math.min(1, state.day + d) : Math.max(0, state.day - d); }
      if (state.bits >= 0) { state.bits += dt; if (state.bits > 8) state.bits = -1; }
      const eased = state.day; state.day = eased * eased * (3 - 2 * eased); draw(now); state.day = eased; state.dirty = false;
      if (canvas.style.visibility) { if (blank()) { state.dead = true; hooks.lost(); return; } canvas.style.visibility = ''; }
      if (changed) hooks.flames(candles.filter((c) => c.lit).length, candles.length);
      wake(); moving = !!request;
    }
    const wake = () => { if (!request && seen && !document.hidden && (state.dirty || busy())) request = requestAnimationFrame(step); };

    gl.clearColor(0, 0, 0, 1); gl.depthFunc(gl.LEQUAL);
    const watch = new ResizeObserver(() => { resize(); wake(); }); watch.observe(canvas); watch.observe(stage);
    let shown = {};
    new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; wake(); }).observe(canvas);
    document.addEventListener('visibilitychange', wake);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); state.dead = true; hooks.lost(); });
    resize();

    return {
      show(next) {                                                  // { candles, name, font, weight, colours }
        if (next.colours !== shown.colours) setColours(next.colours);
        if (next.candles !== shown.candles) setCandles(next.candles);
        if (next.name !== shown.name || next.font !== shown.font) setName(next.name, next.font, next.weight);
        shown = next; wake();
      },
      get burning() { return candles.filter((c) => c.lit).length; },
      wind(v) { state.wind = v; wake(); },
      // Straight to candlelight or daylight.
      set(night) {
        for (const c of candles) Object.assign(c, { life: +night, lit: night, out: -1 });
        Object.assign(state, { day: +!night, dayTo: +!night, bits: -1, wind: 0, dirty: true }); wake();
      },
      dawn() { state.dayTo = 1; if (!state.calm) state.bits = 0; state.dirty = true; wake(); },
      relight() { for (const c of candles) Object.assign(c, { life: 0.4, lit: true, out: -1 }); Object.assign(state, { dayTo: 0, bits: -1, dirty: true }); wake(); },
      // The one view moves between the opening and the form, so the cake is only ever drawn once.
      mount(home, area, night) { home.prepend(canvas); watch.unobserve(stage); stage = area; watch.observe(stage); state.turn = 0; this.set(night); resize(); wake(); },
      calm(v) { state.calm = v; if (v) { state.yawTo = state.yaw = 0; state.pitchTo = state.pitch = 0.25; state.bits = -1; } state.dirty = true; wake(); },
      look(x, y) { if (state.calm) return; state.yawTo = x * 0.13; state.pitchTo = 0.25 + y * 0.035; wake(); },
      get turned() { return state.turn; },
      turn(v) { state.turn = Math.max(-0.75, Math.min(0.75, v)); state.dirty = true; wake(); }
    };
  }

  // The same controls over two pictures, for browsers that cannot show the 3D cake.
  function still(home, hooks) {
    const box = document.createElement('div'); box.className = 'still'; box.setAttribute('role', 'img'); box.append(document.getElementById('still').content.cloneNode(true)); home.append(box);
    let lit = 0, wind = 0, timer = 0;
    const blow = () => { timer = 0; if (!wind || !lit) return; hooks.flames(--lit, 5); if (lit) timer = setTimeout(blow, 300); };
    const show = (night) => { lit = night ? 5 : 0; box.classList.toggle('day', !night); };
    return { show() {}, get burning() { return lit; }, wind(v) { wind = v; if (v && !timer) timer = setTimeout(blow, 500); }, set: show, dawn() { box.classList.add('day'); }, relight() { show(true); },
      mount(to, area, night) { area.append(box); show(night); }, calm() {}, look() {}, turned: 0, turn() {}, picture: box };
  }
  return { create, still };
})();
