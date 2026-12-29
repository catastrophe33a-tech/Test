// Reads a hand with WebGPU: the graphics chip works out the 21 points itself, with nothing sent back in between.
// It only follows hands. Where a hand is in the picture at first comes from the MediaPipe tracker in track.js.
// The engine is WebGPU Vision by Robert Alexander (MIT); the model is Google's hand landmark model (Apache 2.0).
(function () {
  const S = 224; // the model looks at a square of this many dots
  const WARP = `
struct U { a: vec4f, b: vec4f, size: vec4f }
@group(0) @binding(0) var pic: texture_2d<f32>;
@group(0) @binding(1) var smp: sampler;
@group(0) @binding(2) var<storage, read_write> out: array<f32>;
@group(0) @binding(3) var<uniform> u: U;
@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec3f(f32(id.x) + 0.5, f32(id.y) + 0.5, 1.0);
  let at = vec2f(dot(u.a.xyz, p), dot(u.b.xyz, p)) / u.size.xy;
  var c = textureSampleLevel(pic, smp, at, 0.0).rgb;
  if (any(at < vec2f(0.0)) || any(at > vec2f(1.0))) { c = vec3f(0.0); }
  let i = id.y * ${S}u + id.x;
  out[i] = c.r; out[${S * S}u + i] = c.g; out[${2 * S * S}u + i] = c.b;
}`;

  // The turned square around a hand, the way MediaPipe draws it from the last reading.
  const STILL = [0, 1, 2, 3, 5, 6, 9, 10, 13, 14, 17, 18];
  function around(lm, W, H) {
    const p = i => [lm[i].x * W, lm[i].y * H], w = p(0), a = p(5), b = p(9), c = p(13);
    const tx = (a[0] + c[0]) / 4 + b[0] / 2, ty = (a[1] + c[1]) / 4 + b[1] / 2;
    const angle = Math.atan2(tx - w[0], w[1] - ty), cos = Math.cos(angle), sin = Math.sin(angle);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const i of STILL) { const [x, y] = p(i), u = x * cos + y * sin, v = -x * sin + y * cos; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
    const h = y1 - y0, u = (x0 + x1) / 2, v = (y0 + y1) / 2 - 0.1 * h;
    return { x: cos * u - sin * v, y: sin * u + cos * v, size: 2 * Math.max(x1 - x0, h), cos, sin };
  }

  async function HandChip({ graph, weights, shaders }) {
    const adapter = self.navigator.gpu && await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) throw new Error('no WebGPU');
    const device = await adapter.requestDevice(); let gone = false; device.lost.then(() => { gone = true; });
    try {
      device.pushErrorScope('validation'); device.pushErrorScope('out-of-memory');
      const pipe = code => device.createComputePipelineAsync({ layout: 'auto', compute: { module: device.createShaderModule({ code }), entryPoint: 'main' } });
      const P = {}, parts = shaders.split(/\n\/{8} (\w+)\n/); // '', name, code, name, code…
      for (let i = 1; i + 1 < parts.length; i += 2) P[parts[i]] = await pipe(parts[i + 1]);
      const warp = await pipe(WARP), B = GPUBufferUsage, floats = new Float32Array(weights.buffer.slice(weights.byteOffset, weights.byteOffset + weights.byteLength));
      const store = data => { const b = device.createBuffer({ size: Math.max(4, data.byteLength), usage: B.STORAGE | B.COPY_DST }); device.queue.writeBuffer(b, 0, data); return b; };
      const W = {}; for (const [name, w] of Object.entries(graph.weights)) if (w.length) W[name] = store(floats.subarray(w.offset, w.offset + w.length));
      const input = device.createBuffer({ size: S * S * 12, usage: B.STORAGE | B.COPY_SRC | B.COPY_DST }), uniform = device.createBuffer({ size: 48, usage: B.UNIFORM | B.COPY_DST });
      const smooth = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
      const run = new self.ModelRunner(device, P, W, store(floats)), first = await run.compile(graph, input, floats);
      const e1 = await device.popErrorScope(), e2 = await device.popErrorScope(); if (e1 || e2) throw new Error((e1 || e2).message);
      const lists = graph.outputs.map(o => o.name).filter(k => first[k].length === 63), ones = graph.outputs.map(o => o.name).filter(k => first[k].length === 1); // points, points in metres; is it a hand, which hand
      if (lists.length !== 2 || ones.length !== 2) throw new Error('model');
      let pic = null, bind = null;

      async function one(r) {
        const k = r.size / S, a = r.cos * k, b = r.sin * k, half = S / 2, cx = r.x - a * half + b * half, cy = r.y - b * half - a * half;
        device.queue.writeBuffer(uniform, 0, new Float32Array([a, -b, cx, 0, b, a, cy, 0, pic.width, pic.height, 0, 0]));
        const enc = device.createCommandEncoder(), pass = enc.beginComputePass();
        pass.setPipeline(warp); pass.setBindGroup(0, bind); pass.dispatchWorkgroups(S / 16, S / 16); pass.end();
        run.encodeInto(enc); device.queue.submit([enc.finish()]);
        const o = await run.readOutputs(), p = o[lists[0]], w = o[lists[1]], lm = [], world = [];
        for (let i = 0; i < 63; i += 3) {
          lm.push({ x: (a * p[i] - b * p[i + 1] + cx) / pic.width, y: (b * p[i] + a * p[i + 1] + cy) / pic.height, z: p[i + 2] * k / pic.width });
          world.push({ x: r.cos * w[i] - r.sin * w[i + 1], y: r.sin * w[i] + r.cos * w[i + 1], z: w[i + 2] }); // the model answers for an upright hand
        }
        return { sure: o[ones[0]][0], right: o[ones[1]][0], lm, world };
      }
      return {
        // hands: the points of each hand in the last picture. Answers one reading for each.
        async read(picture, hands) {
          if (gone) throw new Error('graphics chip lost');
          if (!pic || pic.width !== picture.width || pic.height !== picture.height) {
            if (pic) pic.destroy();
            pic = device.createTexture({ size: [picture.width, picture.height], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
            bind = device.createBindGroup({ layout: warp.getBindGroupLayout(0), entries: [pic.createView(), smooth, { buffer: input }, { buffer: uniform }].map((resource, binding) => ({ binding, resource })) });
          }
          device.queue.copyExternalImageToTexture({ source: picture }, { texture: pic }, [picture.width, picture.height]);
          const out = []; for (const lm of hands) out.push(await one(around(lm, picture.width, picture.height))); return out;
        },
        close() { device.destroy(); }
      };
    } catch (e) { device.destroy(); throw e; }
  }
  self.HandChip = HandChip;
})();
