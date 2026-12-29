// Does the WebGPU reader see the same hand as MediaPipe? node test/agree.cjs <folder of hand photos>
const { srv, chromium } = require('./look.cjs'), fs = require('fs'), path = require('path'), dir = process.argv[2];
srv.listen(0, async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
  p.on('pageerror', e => console.log('ERROR', e.message)); await p.goto('http://localhost:' + srv.address().port + '/');
  const pics = fs.readdirSync(dir).filter(f => /jpe?g$/.test(f)).map(f => [f, 'data:image/jpeg;base64,' + fs.readFileSync(path.join(dir, f), 'base64')]);
  console.log(await p.evaluate(async pics => {
    const add = s => new Promise((ok, no) => { const e = document.createElement('script'); e.src = s; e.onload = ok; e.onerror = no; document.head.append(e); }), buf = async f => new Uint8Array(await (await fetch(f)).arrayBuffer());
    for (const f of ['tracker/vision_wasm_internal.js', 'tracker/vision_bundle.js', 'track.js', 'tracker/chip-runner.js', 'chip.js']) await add(f);
    const eyes = HandLook({ wasm: await buf('tracker/vision_wasm_internal.wasm'), model: await buf('tracker/hand_landmarker.task') }, () => document.createElement('canvas')); await eyes.start('CPU');
    const chip = await HandChip({ graph: await (await fetch('tracker/chip-hand.json')).json(), weights: await buf('tracker/chip-hand.bin'), shaders: await (await fetch('tracker/chip-shaders.txt')).text() });
    const out = []; let t = 1;
    for (const [name, url] of pics) {
      const i = await createImageBitmap(await (await fetch(url)).blob()), k = 360 / Math.min(i.width, i.height), c = new OffscreenCanvas(Math.round(i.width * k), Math.round(i.height * k)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
      let r; t += 5000; for (let j = 0; j < 4; j++) r = await eyes.look(c, t += 33); if (!r.landmarks.length) { out.push(name + ' no hand'); continue; }
      const a = performance.now(), q = await chip.read(c, r.landmarks), ms = performance.now() - a;
      q.forEach((h, n) => { const m = r.landmarks[n], w = r.worldLandmarks[n], gap = (l, v) => { const e = (a, b) => Math.hypot(v[a].x - v[b].x, v[a].y - v[b].y, v[a].z - v[b].z); return (e(4, 8) / e(0, 9)).toFixed(2); }, d = (a, b) => Math.hypot((a.x - b.x) * c.width, (a.y - b.y) * c.height), size = d(m[0], m[9]);
        out.push([name, 'sure', h.sure.toFixed(2), 'right', h.right.toFixed(2), r.handedness[n][0].categoryName, '| off by', (h.lm.reduce((s, x, j) => s + d(x, m[j]), 0) / 21 / size * 100).toFixed(1) + '% of the palm,', (h.world.reduce((s, x, j) => s + Math.hypot(x.x - w[j].x, x.y - w[j].y, x.z - w[j].z), 0) / 21 * 1000).toFixed(1), 'mm | pinch', gap(0, h.world), 'against', gap(0, w), '|', ms.toFixed(0), 'ms'].join(' ')); });
    }
    return out.join('\n');
  }, pics)); await b.close(); srv.close();
});
