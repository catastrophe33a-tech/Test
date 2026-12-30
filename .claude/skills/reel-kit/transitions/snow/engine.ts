import {FRAG, VERT} from './shader';

export type FxName =
  | 'ballAction' | 'pixelSorter' | 'hotspots' | 'mosaic' | 'stretchWipe' | 'fanWipe'
  | 'shake' | 'dust' | 'streakWipe' | 'minimax' | 'oneFramers' | 'trapcode';

// frames: طول الانتقال بالكادرات على 24. holdAt/hold: الكادر اللي يتجمد وكم كادر يبقى، مثل الريل.
export const FX: Record<FxName, {id: number; frames: number; holdAt?: number; hold?: number}> = {
  ballAction: {id: 1, frames: 12},
  pixelSorter: {id: 2, frames: 10},
  hotspots: {id: 3, frames: 21},
  mosaic: {id: 4, frames: 8},
  stretchWipe: {id: 5, frames: 12},
  fanWipe: {id: 6, frames: 14},
  shake: {id: 7, frames: 29, holdAt: 2, hold: 17},
  dust: {id: 8, frames: 20, holdAt: 12, hold: 22},
  streakWipe: {id: 9, frames: 10},
  minimax: {id: 10, frames: 8, holdAt: 7, hold: 23},
  oneFramers: {id: 11, frames: 5},
  trapcode: {id: 12, frames: 47},
};

export const fxLength = (n: FxName, hold?: number) => {
  const f = FX[n];
  return f.holdAt === undefined ? f.frames : f.frames - 1 + Math.max(1, hold ?? f.hold!);
};

// جدول الرجّة، كادر كادر: [صورة 0=القديمة 1=الجديدة, تكبير, دوران, x, y, طول التشويش, زاويته, تشويش دائري]
const SHAKE: number[][] = [
  [0,1.62,-.05,-.02,-.17,.03,.4,0],[0,1.62,-.05,-.02,-.17,.03,.4,0],[0,2.9,-.13,-.05,-.62,.09,-.35,0],[0,3.2,-.16,-.02,-.70,.42,-.45,0],
  [1,1.95,.10,.05,-.42,.02,.4,0],[1,1.86,.03,.04,-.41,.03,.1,0],[1,1.80,.01,.03,-.39,.01,0,0],[1,1.62,0,.03,-.30,.012,1.5,0],[1,1.48,0,.02,-.22,.012,1.5,0],[1,1.34,0,.02,-.14,.01,1.5,0],
  [1,1.22,0,0,-.05,0,0,0],[1,1.22,0,0,-.05,0,0,0],[1,1.18,0,0,-.01,0,0,0],[1,1.17,0,0,0,0,0,0],[1,1.15,0,0,0,0,0,0],[1,1.0,0,0,0,0,0,0],
  [1,1.16,.03,-.02,-.09,.012,.6,0],[1,1.16,.03,-.02,-.09,.012,.6,0],[1,1.45,-.17,.04,-.02,0,0,.22],[1,1.35,-.09,.03,-.05,.05,-.15,0],
  [1,1.22,-.03,0,-.03,0,0,.07],[1,1.14,0,0,.01,0,0,0],[1,1.14,0,0,.01,0,0,0],[1,1.11,0,-.01,0,0,0,0],[1,1.06,0,-.02,0,0,0,0],[1,1.06,0,-.02,0,0,0,0],
  [1,1.12,0,.03,.03,.11,-.06,0],[1,1.12,0,.03,.03,.11,-.06,0],[1,1.03,0,.01,0,0,0,0],
];

type Src = CanvasImageSource;
const dims = (s: any) => [s.naturalWidth ?? s.videoWidth ?? s.displayWidth ?? s.width, s.naturalHeight ?? s.videoHeight ?? s.displayHeight ?? s.height] as [number, number];

export class SnowEngine {
  gl: WebGL2RenderingContext; prog: WebGLProgram; tex: WebGLTexture[] = []; pads: HTMLCanvasElement[] = []; pct: [number[], number[]] = [[0, 0, 0, 0], [0, 0, 0, 0]];
  constructor(public canvas: HTMLCanvasElement, public w: number, public h: number) {
    canvas.width = w; canvas.height = h;
    const gl = canvas.getContext('webgl2', {preserveDrawingBuffer: true, antialias: false, alpha: false});
    if (!gl) throw new Error('WebGL2 not available: render with --gl=angle or --gl=swangle');
    this.gl = gl;
    const sh = (t: number, s: string) => { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x) ?? 'shader'); return x; };
    const p = gl.createProgram()!; gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
    this.prog = p; gl.useProgram(p); gl.viewport(0, 0, w, h);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    ['A', 'B', 'S'].forEach((n, i) => { const t = gl.createTexture()!; this.tex.push(t); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.uniform1i(gl.getUniformLocation(p, n), i); const c = document.createElement('canvas'); c.width = w; c.height = h; this.pads.push(c); this.upload(i); });
  }
  private upload(i: number) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.tex[i]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.pads[i]); gl.generateMipmap(gl.TEXTURE_2D); }
  // يقص الصورة حتى تملي الشاشة (مثل object-fit: cover). fx/fy: وين يبقى التركيز
  set(slot: 0 | 1, s: Src | null, fx = 0.5, fy = 0.5, zoom = 1) {
    const c = this.pads[slot], x = c.getContext('2d', {willReadFrequently: true})!; x.fillStyle = '#000'; x.fillRect(0, 0, this.w, this.h);
    if (s) { const [iw, ih] = dims(s); const k = Math.max(this.w / iw, this.h / ih) * zoom, dw = iw * k, dh = ih * k; x.drawImage(s, (this.w - dw) * fx, (this.h - dh) * fy, dw, dh); }
    const t = document.createElement('canvas'); t.width = 64; t.height = 64; const y = t.getContext('2d')!; y.drawImage(c, 0, 0, 64, 64); const d = y.getImageData(0, 0, 64, 64).data; const l: number[] = [];
    for (let i = 0; i < d.length; i += 4) l.push((d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255); l.sort((a, b) => a - b); this.pct[slot] = [0.5, 0.8, 0.93, 0.98].map((q) => l[Math.floor(q * (l.length - 1))]);
    this.upload(slot);
  }
  private bright(slot: 0 | 1): [number, number] { // أفتح مكان بالصورة، منه يطلع الضوء
    const n = 48, m = Math.max(8, Math.round((n * this.h) / this.w)), c = document.createElement('canvas'); c.width = n; c.height = m;
    const x = c.getContext('2d')!; x.filter = 'blur(0.8px)'; x.drawImage(this.pads[slot], 0, 0, n, m); const d = x.getImageData(0, 0, n, m).data; const L: [number, number, number][] = [];
    for (let j = 1; j < m - 1; j++) for (let i = 4; i < n - 4; i++) { const o = (j * n + i) * 4; L.push([d[o] * 0.299 + d[o + 1] * 0.587 + d[o + 2] * 0.114 - Math.abs(i / n - 0.5) * 30 - (j / m) * 60 - Math.max(0, j / m - 0.45) * 90, i, j]); }
    L.sort((a, b) => b[0] - a[0]); const T = L.slice(0, Math.max(6, Math.round(n * m * 0.012))); const s = T.reduce((a, v) => [a[0] + v[1], a[1] + v[2]], [0, 0]);
    return [(s[0] / T.length + 0.5) / n, (s[1] / T.length + 0.5) / m];
  }
  private sortA(seed: number) { // ترتيب بكسلات حقيقي، عمود عمود، بين حدين من الإضاءة
    const W = Math.round(this.w / Math.max(1, Math.min(this.w, this.h) / 300)), H = this.h, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', {willReadFrequently: true})!; const z = 1.04; x.drawImage(this.pads[0], (W - W * z) / 2, (H - H * z) / 2, W * z, H * z);
    const im = x.getImageData(0, 0, W, H), d = im.data; const rnd = (n: number) => { const v = Math.sin(n * 127.1 + seed * 3.7) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < W; i++) { const hi = Math.min(225, 255 * (this.pct[0][0] * 0.65 + this.pct[0][1] * 0.35)), lo = 0; const max = H * (0.10 + 0.55 * Math.pow(rnd(i), 1.5)); let y = Math.floor(H * 0.02 * rnd(i + 9));
      while (y < H) { const run: number[][] = []; const y0 = y;
        while (y < H && y - y0 < max) { const o = (y * W + i) * 4, l = d[o] * 0.299 + d[o + 1] * 0.587 + d[o + 2] * 0.114; if (l < lo || (l > hi && !(run.length > H * 0.03 && rnd(i * 3 + 1) > 0.45 && run.length < max * 0.8))) break; run.push([l, d[o], d[o + 1], d[o + 2]]); y++; }
        run.sort((a, b) => a[0] - b[0]); run.forEach((v, n) => { const o = ((y0 + n) * W + i) * 4; d[o] = v[1]; d[o + 1] = v[2]; d[o + 2] = v[3]; });
        y = Math.max(y, y0 + 1); } }
    x.putImageData(im, 0, 0); const p = this.pads[2].getContext('2d')!; p.imageSmoothingEnabled = false; p.drawImage(c, 0, 0, this.w, this.h); this.upload(2);
  }
  // f: كادر داخل الانتقال (24)، سالب = القديمة، بعد الطول = الجديدة
  draw(name: FxName, f: number, o: {hold?: number; mono?: boolean; seed?: number; hot?: [number, number]} = {}) {
    const gl = this.gl, spec = FX[name], len = fxLength(name, o.hold); let id = spec.id, k = f;
    if (f < 0) { id = 0; k = 0; } else if (f >= len) { id = 0; k = 1; }
    else if (spec.holdAt !== undefined) { const h = len - spec.frames + 1; k = f < spec.holdAt ? f : f < spec.holdAt + h ? spec.holdAt : f - h + 1; }
    const u = (n: string) => gl.getUniformLocation(this.prog, n);
    if (id === 2 && k === 3) this.sortA(o.seed ?? 1);
    gl.uniform2f(u('R'), this.w, this.h); gl.uniform1i(u('fx'), id); gl.uniform1i(u('k'), k); gl.uniform1f(u('raw'), f); gl.uniform4fv(u('pa'), this.pct[0]); gl.uniform4fv(u('pb'), this.pct[1]);
    gl.uniform1f(u('seed'), o.seed ?? 1); gl.uniform1f(u('mono'), o.mono === false ? 0 : 1);
    gl.uniform1f(u('fade'), name === 'trapcode' ? Math.min(1, Math.max(0, (len - f) / 7)) : 1);
    const hot = o.hot ?? (id === 2 || id === 3 ? this.bright(1) : [0.5, 0.3]); gl.uniform2f(u('hot'), hot[0], hot[1]);
    const s = id === 7 ? SHAKE[Math.min(k, SHAKE.length - 1)] : [0, 1, 0, 0, 0, 0, 0, 0];
    gl.uniform1i(u('src'), s[0]); gl.uniform1f(u('sc'), s[1]); gl.uniform1f(u('rot'), s[2]); gl.uniform2f(u('off'), s[3], s[4]); gl.uniform1f(u('blurLen'), s[5]); gl.uniform1f(u('blurAng'), s[6]); gl.uniform1f(u('radial'), s[7]);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
  }
}
