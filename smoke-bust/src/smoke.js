// Smoke: soft sprites leave the mouth, curl, widen and drift. Position is a pure function of time.
import * as THREE from 'three';
import { rng } from './sdf.js';

/** Draws four curling wisp shapes into one 2x2 sheet, once, at start-up. */
function wispSheet(size = 256) {
  const S = size * 2, data = new Uint8Array(S * S * 4), r = rng(3), G = 64, lat = new Float32Array(G * G).map(() => r());
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
    const a = (u, v) => lat[((u % G) + G) % G + G * (((v % G) + G) % G)];
    return (a(i, j) * (1 - f) + a(i + 1, j) * f) * (1 - g) + (a(i, j + 1) * (1 - f) + a(i + 1, j + 1) * f) * g; };
  const fbm = (x, y, o) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; a *= 0.5; } return s; };
  for (let q = 0; q < 4; q++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size - 0.5, v = y / size - 0.5, rad = Math.hypot(u, v) * 2, ox = q * 13.7;
    const swirl = 2.6 * Math.exp(-rad * 2.2) * (q % 2 ? 1 : -1), c = Math.cos(swirl), s = Math.sin(swirl), a = (u * c - v * s) * 3.1, b = (u * s + v * c) * 3.1;
    const w1 = fbm(a + ox, b, 3), w2 = fbm(a + 5.2 + ox, b + 1.3, 3), m = fbm(a + 3.2 * w1 + ox, b + 3.2 * w2, 4);
    const m2 = fbm(a * 1.2 + 4.2 * w2 + ox + 9, b * 1.2 + 4.2 * w1, 3);
    const thread = Math.pow(1 - Math.min(1, Math.abs(m - 0.47) * 11), 1.9), thread2 = Math.pow(1 - Math.min(1, Math.abs(m2 - 0.44) * 14), 1.8), body = Math.max(0, m - 0.34) * 1.1;
    const edge = Math.max(0, 1 - rad * (1.0 + 0.45 * (w1 - 0.4))), fade = edge * edge * (3 - 2 * edge);
    const k = 4 * ((q & 1) * size + x + S * ((q >> 1) * size + y));
    data[k] = 255 * Math.min(1, fade * (1.0 * thread + 0.7 * thread2 + 0.34 * body));
    data[k + 1] = 255 * w1; data[k + 2] = 255 * w2; data[k + 3] = 255;
  }
  const t = new THREE.DataTexture(data, S, S); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

export function createSmoke({ count = 120 } = {}) {
  const g = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(1, 1), r = rng(21), seed = new Float32Array(count * 4);
  g.index = plane.index; g.attributes.position = plane.attributes.position; g.attributes.uv = plane.attributes.uv;
  for (let i = 0; i < count; i++) seed.set([(i + r() * 0.7) / count, r(), r(), r()], i * 4);
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = count;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { map: { value: wispSheet() }, time: { value: 0 }, amount: { value: 1 }, mouth: { value: new THREE.Vector3() }, aim: { value: new THREE.Vector3(0, 0, 1) }, warm: { value: new THREE.Color('#ffc48c') }, cool: { value: new THREE.Color('#9c8369') } },
    vertexShader: `attribute vec4 seed; uniform float time; uniform vec3 mouth, aim; varying vec2 vUv, vCell; varying float vLife, vSeed; varying vec3 vW;
    void main(){
      float life=fract(seed.x+time/9.), t=life*9.; vLife=life; vSeed=seed.y;
      float push=1.-exp(-t*.75); // breath slows down in the air
      vec3 side=normalize(cross(vec3(0,1,0),aim));
      vec3 p=mouth+aim*(.03+push*(.5+.55*seed.z));
      p+=side*(push*(-.08+(seed.y-.5)*1.05)+.05*t*t*.3*(seed.y-.12));
      p.y+=-push*(.35+1.25*seed.w)+.014*t*t*(seed.z+.2);
      p+=vec3(sin(t*1.1+seed.y*20.),sin(t*.9+seed.z*17.),cos(t*.8+seed.w*13.))*.09*push*vec3(1.,.8,.5);
      float size=mix(.12,1.75,pow(life,.55))*(.6+.6*seed.z), a=seed.w*6.28+(seed.y-.5)*t*.45, c=cos(a), s=sin(a);
      vec2 q=mat2(c,s,-s,c)*position.xy*size;
      vec4 mv=viewMatrix*vec4(p,1.); mv.xy+=q; mv.z+=.05; vW=p; vUv=uv; vCell=floor(vec2(seed.z*1.999,seed.w*1.999));
      gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform sampler2D map; uniform float time, amount; uniform vec3 warm, cool; varying vec2 vUv, vCell; varying float vLife, vSeed; varying vec3 vW;
    void main(){
      vec2 d=texture2D(map,(fract(vUv*.35+vSeed+time*.012)*.94+.03)*.5).gb-.45;
      vec2 u=clamp(vUv+d*.22*sin(vLife*6.+vSeed*6.),.012,.988);
      float a=texture2D(map,(u+vCell)*.5).r;
      float fade=smoothstep(0.,.05,vLife)*pow(1.-vLife,1.25);
      float dense=mix(1.7,.75,smoothstep(0.,.35,vLife));
      a=min(a*fade*dense*amount,.85);
      if(a<.003) discard;
      vec3 c=mix(cool,warm,clamp(.45+vW.x*.28+a*.7,0.,1.));
      gl_FragColor=vec4(c,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = 'smoke';
  const q = new THREE.Quaternion();
  mesh.update = (time, socket) => {
    const u = material.uniforms; u.time.value = time;
    socket.updateWorldMatrix(true, false); socket.getWorldPosition(u.mouth.value); u.aim.value.set(0, 0, 1).applyQuaternion(socket.getWorldQuaternion(q));
  };
  return mesh;
}
