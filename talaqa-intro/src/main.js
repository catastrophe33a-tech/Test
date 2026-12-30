import * as THREE from 'three';
import { buildLetters, DEPTH, Z0, PATH_Y, PATH_Z } from './letters.js';
import * as TX from './textures.js';
import { FPS, T, V, sim, realOf } from './timing.js';
import { rng, clamp, smooth, lerp } from './rng.js';

let R, scene, cam, L, sketch, bullet, key, rt, acc, post, quadCam, quadScene, addMat, outMat, chips, puffs, smearMat, W, Hh;
const v3 = (...a) => new THREE.Vector3(...a);

function envMap() { // استوديو أسود وصناديق ضوء، حتى المعدن يلمع بخطوط واضحة
  const s = new THREE.Scene(); s.background = new THREE.Color(0.035, 0.036, 0.042);
  const box = (p, sz, i, c = 0xffffff) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...sz), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  box([0, 6, 3.2], [16, 1.5, .1], 15); box([0, -1.2, 7], [14, .35, .1], 7, 0xfff0dd); box([-7, 2, 3], [1.2, 5, .1], 9); box([0, -6, 1], [14, 2.2, .1], 1.6, 0xbfd0ff); box([8, 1, 2], [.8, 6, .1], 6);
  return new THREE.PMREMGenerator(R).fromScene(s, 0.012).texture;
}

function makeBullet(env, kind) {
  const g = new THREE.Group(), m = TX.metal();
  // المقطع: [موقع على الطول من المقدمة، نصف القطر]
  const slim = { len: 1.42, r: .135, tip: [.30, .072], shell: [[0, .0], [0, .118], [.012, .130], [.045, .130], [.055, .106], [.085, .106], [.105, .131], [.115, .135], [.74, .127], [.755, .125], [.86, .083], [.88, .079], [1.02, .078], [1.03, .074]], ogive: .40, br: .0735, cannel: true };
  const stout = { len: .92, r: .15, shell: [[0, 0], [0, .135], [.012, .148], [.045, .148], [.055, .122], [.085, .122], [.105, .149], [.12, .152], [.56, .152], [.575, .148], [.58, .142]], ogive: .34, br: .141 };
  const P = kind === 'stout' ? stout : slim;
  const lathe = (pts, mat) => { // محور X، المقدمة عند x=0
    const geo = new THREE.LatheGeometry(pts.map(([x, r]) => new THREE.Vector2(r, x)), 96); const me = new THREE.Mesh(geo, mat); me.rotation.z = -Math.PI / 2; me.position.x = -P.len; me.castShadow = me.receiveShadow = true; g.add(me); };
  const dense = (pts) => { const o = []; for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const e = Math.min(.004, l * .3) / l; for (const t of [e, .5, 1 - e]) o.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); } return [pts[0], ...o, pts.at(-1)]; };
  const mk = (color, rough) => { const q = new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness: rough, roughnessMap: m.rough, bumpMap: m.bump, bumpScale: 1.1, envMap: env, envMapIntensity: 1.25, clearcoat: .25, clearcoatRoughness: .12 }); return q; };
  lathe(dense(P.shell), mk(kind === 'stout' ? 0xc08a3a : 0xe8a94a, .62));
  const s0 = P.shell.at(-1)[0] - .03, og = [];
  const s1 = P.len - P.ogive; og.push([s0, P.br]);
  for (let i = 0; i <= 40; i++) { const t = i / 40; og.push([s1 + P.ogive * t, Math.max(.0001, P.br * Math.pow(1 - Math.pow(t, 1.75), .86))]); }
  lathe(og, mk(kind === 'stout' ? 0xd9dade : 0xc9683f, .5));
  return g;
}

export async function init(o) {
  W = o.w; Hh = o.h;
  R = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); R.setSize(W, Hh, false); document.body.append(R.domElement);
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x999999);
  const env = envMap(); scene.environment = env; scene.environmentIntensity = .16;
  cam = new THREE.PerspectiveCamera(40, W / Hh, .05, 80);
  const buf = await (await fetch(o.font)).arrayBuffer();
  L = buildLetters(buf, o.word, o.gap || 0);
  // ورقة
  const pp = TX.paper(); for (const t of [pp.map, pp.bump]) t.repeat.set(5, 5);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: pp.map, bumpMap: pp.bump, bumpScale: 3.2, roughness: .95 })); wall.receiveShadow = true; wall.position.x = 2.5; scene.add(wall);
  sketch = new TX.Sketch(L.list.map((l) => ({ poly: l.poly, box: l.box })), L.W, PATH_Y);
  const flat = (t, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 1, depthWrite: false })); m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m.material; };
  flat(sketch.t, sketch.w, sketch.h, sketch.x0 + sketch.w / 2 , sketch.y0 + sketch.h / 2, .004);
  smearMat = flat(TX.smear(), L.W + 1.6, 1.15, L.W / 2 + .3, PATH_Y, .002);
  smearMat.onBeforeCompile = (s) => { s.uniforms.uX = smearMat.userData.uX = { value: 0 }; s.fragmentShader = 'uniform float uX;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a *= smoothstep(uX, uX-.05, vMapUv.x)*smoothstep(0.,.1,vMapUv.x)*.8;'); };
  // حروف
  const pt = TX.paint(), pl = TX.plaster();
  const face = new THREE.MeshStandardMaterial({ map: pt.map, bumpMap: pt.bump, bumpScale: 2.2, roughness: .52, envMapIntensity: 1.5 });
  const side = new THREE.MeshStandardMaterial({ color: 0x1a3cae, roughness: .6 });
  const core = new THREE.MeshStandardMaterial({ color: 0xf1ede4, bumpMap: pl, bumpScale: 3, roughness: .95 });
  const q = rng(31);
  L.list.forEach((l, i) => {
    l.g = new THREE.Group(); const cx = (l.box.x0 + l.box.x1) / 2; l.home = v3(cx, 0, Z0); l.tilt = (q() - .5) * .035; l.dy = (q() - .5) * .025;
    l.mesh = new THREE.Mesh(l.solid, [face, side]); l.mesh.position.x = -cx; l.g.add(l.mesh);
    l.sg = new THREE.Group(); l.sg.position.x = -cx; l.g.add(l.sg);
    l.hitS = (l.hit - L.list[0].hit) / V;
    for (const s of l.shards) {
      const m = new THREE.Mesh(s.geo, [face, side, core]); m.castShadow = m.receiveShadow = true; s.m = m; l.sg.add(m);
      const dy = s.c[1] - PATH_Y, d = Math.abs(dy), near = Math.exp(-d / .2), sg = Math.sign(dy) || 1;
      s.t0 = Math.max(l.hitS, l.hitS + (s.c[0] - l.hit) / V) + Math.max(0, d - .1) / 7 + q() * .006;
      s.v = v3((1.5 + 3.4 * q()) * near + (q() - .35) * .9, sg * (1.1 + 2.6 * q()) * (near * .9 + .18) + .5 * q(), (1.0 + 4.4 * q()) * near + .35 + .9 * q());
      s.k = .8 + q() * .9; s.ax = v3(q() - .5, q() - .5, (q() - .5) * .7).normalize(); s.w = (3 + 15 * q()) * (.35 + near);
    }
    l.mesh.castShadow = l.mesh.receiveShadow = true; scene.add(l.g);
  });
  // فتات
  const n = 230 * L.list.length, ig = new THREE.IcosahedronGeometry(1, 0); { const p = ig.attributes.position; for (let i = 0; i < p.count; i++) { const h = Math.sin(p.getX(i) * 12.9 + p.getY(i) * 78.2 + p.getZ(i) * 37.7) * .28 + 1; p.setXYZ(i, p.getX(i) * h, p.getY(i) * h * .7, p.getZ(i) * h); } ig.computeVertexNormals(); }
  chips = new THREE.InstancedMesh(ig, new THREE.MeshStandardMaterial({ roughness: .9 }), n); chips.castShadow = true; chips.frustumCulled = false; chips.d = [];
  const white = new THREE.Color(0xf1ede4), blue = new THREE.Color(0x1c43c4);
  L.list.forEach((l) => { for (let i = 0; i < 230; i++) {
    const x = lerp(l.hit, l.box.x1, Math.pow(q(), 1.3)), a = q() * 6.283, sp = 1 + 6 * q() * q();
    chips.d.push({ t0: l.hitS + (x - l.hit) / V + q() * .012, p: v3(x, PATH_Y + Math.sin(a) * .1, PATH_Z), v: v3((q() - .25) * 5, Math.sin(a) * sp, Math.abs(Math.cos(a)) * sp * .9 + .3), k: 1 + q() * 2, s: .004 + .017 * q() * q(), r: q() * 6, w: 10 + q() * 30 });
    chips.setColorAt(chips.d.length - 1, q() < .62 ? white : blue);
  } });
  scene.add(chips);
  // غبار الجبس
  const pt2 = TX.puff(); puffs = [];
  L.list.forEach((l) => { for (let i = 0; i < 15; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: pt2, transparent: true, depthWrite: false, color: q() < .7 ? 0xf0eee9 : 0x8fa4e2, rotation: q() * 6 }));
    const x = lerp(l.hit, l.box.x1, q()); m.renderOrder = 5; scene.add(m);
    puffs.push({ m, t0: l.hitS + (x - l.hit) / V, p: v3(x, PATH_Y, .1), v: v3(1.2 + q() * 2.4, (q() - .5) * 3, q() * .2), s: .18 + q() * .3, g: .5 + q() * .8, a: (.2 + q() * .25) * (l === L.list[0] ? .55 : 1), life: .7 + q() * .8, spin: (q() - .5) * 1.5 });
  } });
  bullet = makeBullet(env, o.bullet); scene.add(bullet);
  // إضاءة
  key = new THREE.DirectionalLight(0xfff3e2, 3.1); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -4.6, right: 4.6, top: 4.6, bottom: -4.6, near: .5, far: 22 }); key.shadow.bias = -.0006; key.shadow.normalBias = .008; scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xc9d8ff, .55); fill.position.set(5, -2, 7); scene.add(fill); scene.add(new THREE.AmbientLight(0xdfe6ff, .55));
  // تجميع العينات (ضباب حركة + عمق عدسة) وبعدها التلوين
  rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 }); acc = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.FloatType, depthBuffer: false });
  quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quadScene = new THREE.Scene(); const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; quadScene.add(quad); post = quad;
  const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
  addMat = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 u;uniform sampler2D t;uniform float k;void main(){gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(14.))*k,1.);}', uniforms: { t: { value: rt.texture }, k: { value: 1 } }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false });
  outMat = new THREE.ShaderMaterial({ vertexShader: vs, depthTest: false, uniforms: { t: { value: acc.texture }, f: { value: 0 }, flash: { value: 0 }, px: { value: new THREE.Vector2(1 / W, 1 / Hh) } }, fragmentShader: `varying vec2 u;uniform sampler2D t;uniform float f,flash;uniform vec2 px;
    float h(vec2 p){p=fract(p*vec2(.1031,.1030)+f*.137);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
    vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){vec3 c=texture2D(t,u).rgb;
      vec3 b=vec3(0.);for(int i=0;i<16;i++){float a=float(i)*2.4,r=sqrt(float(i)+.5)*7.;b+=max(texture2D(t,u+vec2(cos(a),sin(a))*r*px).rgb-1.6,0.);}c+=b/16.*.35;
      vec2 d=(u-.5)*vec2(.9,1.);c*=1.-dot(d,d)*.75;c*=1.+flash;
      c=aces(c*.62);c=pow(c,vec3(1./2.2));
      float g=h(gl_FragCoord.xy)+h(gl_FragCoord.xy+91.7)-1.;c+=g*.028;gl_FragColor=vec4(c,1.);}` });
  R.setPixelRatio(1);
  return { W: L.W, end: T.end, fps: FPS, impact: T.impact, slow: T.slow, letters: L.list.map((l) => ({ ch: l.ch, t: realOf(l.hitS), x: l.hit })), shards: L.list.map((l) => l.shards.length) };
}

// مفاتيح الكاميرا: الهدف (x,y) والبعد والزاوية والميلان
function camKeys() {
  const w = L.W, h0 = L.list[0].hit, out = realOf(w / V), z = (w + .6) / 5.74; // الفونت الأعرض يبعد الكاميرا أكثر
  return [
    { t: 0,                 x: w * .50, y: .50, d: 12.1 * z, yaw: -.50, pit: .06, rol: -.74 },
    { t: 1.35,              x: w * .49, y: .50, d: 11.6 * z, yaw: -.46, pit: .05, rol: -.70 },
    { t: T.impact - .17,    x: w * .47, y: .50, d: 11.0 * z, yaw: -.44, pit: .05, rol: -.66 },
    { t: T.impact + .03,    x: h0 + .0, y: .50, d: 4.9, yaw: -.36, pit: .12, rol: -.24 },
    { t: T.impact + T.slow, x: h0 + .16, y: .50, d: 4.2, yaw: -.16, pit: .05, rol: -.16 },
    { t: T.impact + T.slow + .2, x: h0 + 1.3, y: .5, d: 6.0, yaw: -.40, pit: .05, rol: -.34 },
    { t: out + .02,         x: w - .9, y: .45, d: 7.4, yaw: -.46, pit: .06, rol: -.52 },
    { t: out + .8,          x: w * .5, y: .46, d: 12.4 * z, yaw: -.20, pit: .02, rol: -.70 },
    { t: T.end,             x: w * .5, y: .46, d: 12.0 * z, yaw: -.12, pit: .02, rol: -.68 },
  ];
}
let KEYS;
function camAt(t) { // منحني مونوتوني بين المفاتيح
  KEYS ||= camKeys(); const K = KEYS, i = Math.max(0, Math.min(K.length - 2, K.findIndex((k, j) => j < K.length - 1 && t < K[j + 1].t))); const j = t >= K.at(-1).t ? K.length - 2 : i;
  const a = K[j], b = K[j + 1], h = b.t - a.t, u = clamp((t - a.t) / h), o = {};
  const m = (n, f) => { if (n === 0 || n === K.length - 1) return 0; const p = (K[n][f] - K[n - 1][f]) / (K[n].t - K[n - 1].t), q = (K[n + 1][f] - K[n][f]) / (K[n + 1].t - K[n].t); return p * q <= 0 ? 0 : 2 * p * q / (p + q); };
  for (const f of ['x', 'y', 'd', 'yaw', 'pit', 'rol']) o[f] = (2*u**3 - 3*u*u + 1) * a[f] + (u**3 - 2*u*u + u) * h * m(j, f) + (3*u*u - 2*u**3) * b[f] + (u**3 - u*u) * h * m(j + 1, f);
  return o;
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = v3(), P = v3(), E = new THREE.Euler();
const fly = (o, p, v, k, s, g, floor) => { const e = (1 - Math.exp(-k * s)) / k; o.copy(p).addScaledVector(v, e); o.y -= g * (s / k - e / k); if (o.z < floor) o.z = floor; };

function pose(t, lens) {
  const s = sim(t), tip = L.list[0].hit + V * s;
  L.list.forEach((l, i) => {
    const t12 = Math.floor(t * 15 + 1e-6) / 15; // نزول الحروف على كادرات متقطعة، مثل ستوب موشن
    const u = clamp((t12 - T.letters - i * T.stagger) / T.land), broken = s >= l.hitS;
    l.g.visible = u > 0; const e = 1 - Math.pow(1 - u, 3), over = Math.sin(u * Math.PI) * .05;
    l.g.position.copy(l.home); l.g.position.z += (1 - e) * 1.9; l.g.position.y += l.dy + (1 - e) * (i % 2 ? .5 : -.4);
    l.g.rotation.set((1 - e) * (i % 2 ? .9 : -.8), (1 - e) * -.7, l.tilt + (1 - e) * (i % 2 ? -.5 : .4) + over);
    l.mesh.visible = !broken; l.sg.visible = broken;
    if (broken) for (const f of l.shards) {
      const a = Math.max(0, s - f.t0), pre = clamp((s - l.hitS - Math.hypot(f.c[0] - l.hit, f.c[1] - PATH_Y) / 13) / .02) * .006; P.set(f.c[0], f.c[1], DEPTH / 2);
      if (a > 0) { fly(f.m.position, P, f.v, f.k, a, 8.5, -.02); f.m.quaternion.setFromAxisAngle(f.ax, f.w * (1 - Math.exp(-1.1 * a)) / 1.1); }
      else { f.m.position.copy(P); f.m.position.x += pre * Math.sin(f.c[1] * 50); f.m.position.y += pre * Math.sin(f.c[0] * 60); f.m.quaternion.identity(); }
      f.m.visible = f.m.position.y > -9;
    }
  });
  chips.d.forEach((c, i) => { const a = s - c.t0; if (a <= 0) { M.makeScale(0, 0, 0); } else { fly(P, c.p, c.v, c.k, a, 8.5, .02); E.set(c.r + c.w * a, c.r * 2 + c.w * .7 * a, 0); Q.setFromEuler(E); M.compose(P, Q, S.setScalar(c.s)); } chips.setMatrixAt(i, M); }); chips.instanceMatrix.needsUpdate = true;
  for (const p of puffs) { const a = s - p.t0, u = a / p.life; p.m.visible = u > 0 && u < 1; if (!p.m.visible) continue; fly(p.m.position, p.p, p.v, 3.2, a, .5, .09); p.m.scale.setScalar(p.s + p.g * (1 - Math.exp(-3 * a))); p.m.material.opacity = p.a * smooth(0, .02, a) * Math.pow(1 - u, 1.6); p.m.material.rotation += 0; }
  bullet.visible = tip > -6 && tip < L.W + 12; bullet.position.set(tip, PATH_Y, PATH_Z); bullet.rotation.set(s * 2 * Math.PI * 15 + .6, 0, 0);
  if (smearMat.userData.uX) smearMat.userData.uX.value = clamp((tip - .6 + .5) / (L.W + 1.6));
  // كاميرا بيد
  const c = camAt(t), hit = L.list.reduce((m, l) => { const a = t - realOfHit(l); return a > 0 ? m + Math.exp(-a * 11) : m; }, 0), sh = .010 + .055 * Math.min(1.2, hit) * (t < T.impact + T.slow ? .55 : 1);
  const k = c.d / 10, nx = Math.sin(t * 2.1) * .012 + Math.sin(t * 67) * sh * .5 * Math.min(1, hit), ny = Math.sin(t * 1.7 + 1) * .012 + Math.sin(t * 83 + 2) * sh * .6 * Math.min(1, hit);
  const tgt = v3(c.x + nx * k, c.y + ny * k, .15), dir = v3(Math.sin(c.yaw) * Math.cos(c.pit), Math.sin(c.pit), Math.cos(c.yaw) * Math.cos(c.pit));
  const right = v3(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(right);
  cam.position.copy(tgt).addScaledVector(dir, c.d).addScaledVector(right, lens[0] * .11 * 5.5 / c.d * (c.d < 9 ? 1 : .8)).addScaledVector(up, lens[1] * .11 * 5.5 / c.d);
  cam.up.copy(up).applyAxisAngle(dir, c.rol); cam.lookAt(tgt);
  key.target.position.set(clamp(c.x, 1.5, L.W - 1), .2, 0); key.position.copy(key.target.position).add(v3(-3.6 + lens[2] * .42, 6.2 + lens[3] * .42, 7.2)); 
}
const realOfHit = (l) => (l.hitT ??= realOf(l.hitS));

export function frame(i, samples) {
  const t0 = i / FPS, shutter = .55 / FPS;
  const p = clamp((Math.floor(t0 * 15 + 1e-6) / 15 - T.sketch[0]) / (T.sketch[1] - T.sketch[0])), burst = t0 >= T.impact && t0 < T.impact + T.slow ? 1 - .6 * (t0 - T.impact) / T.slow : 0;
  const hatch = clamp((Math.floor(t0 * 15 + 1e-6) / 15 - T.hatch[0]) / (T.hatch[1] - T.hatch[0]));
  sketch.draw(p, hatch, Math.floor(t0 * 8) % 3, Math.round(burst * 8) / 8, L.list[0].hit + .12);
  R.setRenderTarget(acc); R.setClearColor(0, 1); R.clear(); R.autoClear = true; const r = rng(1000 + i);
  for (let k = 0; k < samples; k++) {
    const a = k * 2.39996, q = Math.sqrt((k + .5) / samples), b = a * 1.7 + 1;
    pose(t0 + shutter * (k + r() * .8) / samples, [Math.cos(a) * q, Math.sin(a) * q, Math.cos(b) * q, Math.sin(b) * q]);
    cam.setViewOffset(W, Hh, r() - .5, r() - .5, W, Hh);
    R.setRenderTarget(rt); R.render(scene, cam);
    R.setRenderTarget(acc); R.autoClear = false; post.material = addMat; addMat.uniforms.k.value = 1 / samples; R.render(quadScene, quadCam); R.autoClear = true;
  }
  const f = t0 - T.impact; outMat.uniforms.f.value = i; outMat.uniforms.flash.value = f >= -.02 && f < .05 ? .35 : 0;
  R.setRenderTarget(null); post.material = outMat; R.render(quadScene, quadCam);
}
window.TQ = { init, frame, png: () => R.domElement.toDataURL('image/png') };
