// The WebGPU reader inside the page, in software here, so far slower than on a real graphics chip.
// node test/web.cjs <film.mjpeg> stay|slow <out.png> : `stay` makes the page keep it, to see that the cube follows the hand.
const { srv, chromium } = require('./look.cjs'), [, , film, how, out] = process.argv;
srv.listen(0, async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--ignore-gpu-blocklist', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + film] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); p.on('pageerror', e => console.log('ERROR', e.message)); p.on('console', m => m.type() !== 'log' && console.log(m.text().slice(0, 200)));
  await p.addInitScript(how => { if (how === 'stay') localStorage.setItem('reader2', 'WEB-CPU'); window.ready = []; window.kinds = {}; const W = window.Worker; window.Worker = class extends W { constructor(u) { super(u); this.addEventListener('message', ({ data }) => { if (data.ready) window.ready.push(data.kind + ' ' + Math.round(data.ms || 0) + ' ms'); else if (data.res) window.kinds[data.kind + ', ' + data.res.landmarks.length + ' hand(s)'] = (window.kinds[data.kind + ', ' + data.res.landmarks.length + ' hand(s)'] || 0) + 1; }); } }; }, how);
  await p.goto('http://localhost:' + srv.address().port + '/'); await p.click('#go');
  await p.waitForFunction(() => document.body.classList.contains('live'), null, { timeout: 60000 }); await p.click('#speed');
  await p.waitForTimeout(35000); if (out) await p.screenshot({ path: out });
  console.log(how, (await p.textContent('#rates')).replace(/\n/g, ' | ')); console.log(await p.evaluate(() => JSON.stringify([window.ready, window.kinds, localStorage.getItem('reader2'), document.querySelector('#hint').textContent])));
  await b.close(); srv.close();
});
