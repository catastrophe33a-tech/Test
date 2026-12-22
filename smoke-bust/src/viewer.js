import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createBustModel } from './bust.js';
import { createSmoke } from './smoke.js';

const $ = id => document.getElementById(id);
const phone = matchMedia('(pointer:coarse)').matches, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: location.hash === '#capture' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.prepend(renderer.domElement);
renderer.domElement.setAttribute('role', 'img'); renderer.domElement.setAttribute('aria-label', 'Stylized 3D bust of a man in gold sunglasses with drifting smoke');

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
const backdrop = new THREE.Mesh(new THREE.SphereGeometry(25, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
  vertexShader: 'varying vec4 s; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); s=gl_Position; }',
  fragmentShader: `varying vec4 s; void main(){ vec2 u=s.xy/s.w; float l=smoothstep(1.7,-.1,distance(u,vec2(1.15,.35)));
    vec3 c=mix(vec3(.030,.013,.009),vec3(.27,.17,.10),l*l); c*=1.-.35*smoothstep(.2,1.3,-u.y);
    c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)-.5)*.004; gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }` }));
scene.add(backdrop);

// A small warm room, only used for reflections in the metal, lenses and leather.
const room = new THREE.Scene(); room.background = new THREE.Color('#20140e');
const panel = (c, i, w, h, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); room.add(m); };
panel('#ffd2a0', 6, 3, 5, [7, 3, 4]); panel('#ffe7cf', 3.2, 6, 1.2, [-1, 7, 3]); panel('#9fb6c4', 1.6, 2.5, 3, [-7, 0, 1]); panel('#ff9a4a', 4, 1, 3, [4, -2, -6]); panel('#7a5a42', 1, 12, 5, [0, -5, 5]);
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(room, 0.03).texture; scene.environmentIntensity = 0.5;

const key = new THREE.DirectionalLight('#ffdcbc', 2.3); key.position.set(4.2, 3.2, 5); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -4, near: 1, far: 16 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.025; key.shadow.radius = 5;
const fill = new THREE.DirectionalLight('#d8b49c', 0.6); fill.position.set(-4, 0.4, 5);
const rim = new THREE.DirectionalLight('#ffb070', 2.2); rim.position.set(3, 3, -5);
const rim2 = new THREE.DirectionalLight('#8fa9bb', 0.9); rim2.position.set(-4, 1.5, -4);
scene.add(key, fill, rim, rim2, new THREE.HemisphereLight('#80685a', '#1d130e', 0.55));

const controls = new OrbitControls(camera, renderer.domElement);
Object.assign(controls, { enableDamping: true, enablePan: false, minDistance: 4, maxDistance: 16, maxPolarAngle: 2.1, minPolarAngle: 0.5, autoRotateSpeed: 3 });
const TARGET = new THREE.Vector3(0.16, -0.62, 0);
function view(azimuth = -4, polar = 95) {
  const fit = Math.max(1, 0.5625 / camera.aspect) , d = (camera.aspect < 0.8 ? 7.0 : 7.6) * Math.min(fit, 1.7), a = THREE.MathUtils.degToRad(azimuth), p = THREE.MathUtils.degToRad(polar);
  controls.enableDamping = false; controls.update(); controls.enableDamping = true; // drop leftover spin
  controls.target.copy(TARGET); camera.position.set(Math.sin(a) * Math.sin(p), Math.cos(p), Math.cos(a) * Math.sin(p)).multiplyScalar(d).add(TARGET); controls.update();
}
function resize() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize(); view();

setTimeout(() => {
  const t0 = performance.now(), bust = createBustModel({ quality: phone ? 0.85 : 1, strands: phone ? 16000 : 26000 }), smoke = createSmoke({ count: phone ? 80 : 120 });
  scene.add(bust, smoke);
  const { headPivot, mouth } = bust.userData, base = { x: -0.13, y: 0.2, z: -0.035 };
  const pose = t => { const k = still ? 0 : 1; headPivot.rotation.set(base.x + k * 0.012 * Math.sin(t * 0.9), base.y + k * 0.022 * Math.sin(t * 0.43), base.z); bust.position.y = k * 0.008 * Math.sin(t * 1.3); };
  const draw = t => { pose(t); smoke.update(t, mouth); renderer.render(scene, camera); };
  let time = 30, last = 0, held = false;
  $('smoke').onclick = e => { smoke.visible = !smoke.visible; e.currentTarget.setAttribute('aria-pressed', smoke.visible); };
  $('spin').onclick = e => { controls.autoRotate = !controls.autoRotate; e.currentTarget.setAttribute('aria-pressed', controls.autoRotate); };
  $('front').onclick = () => { controls.autoRotate = false; $('spin').setAttribute('aria-pressed', false); view(); };
  renderer.setAnimationLoop(now => { if (held) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; time += still ? 0 : dt; controls.update(dt); draw(time); });
  draw(time); $('wait').style.opacity = 0;
  window.portrait = { scene, bust, smoke, camera, buildMs: performance.now() - t0, info: renderer.info,
    capture(azimuth, polar, t = 30, withSmoke = true) { held = true; smoke.visible = withSmoke; view(azimuth, polar); draw(t); },
    closeUp(p, tgt, t = 30, withSmoke = false) { held = true; smoke.visible = withSmoke; camera.position.set(...p); camera.lookAt(...tgt); draw(t); } };
}, 30);
