// The page with a made-up camera (a film of real hands) and the real tracker: node test/camera.cjs <film.mjpeg> <tool> <out.png>
const { srv, chromium } = require('./look.cjs');
const [, , film, tool, out] = process.argv;
srv.listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + film] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); p.on('pageerror', e => console.log('ERROR', e.message));
  await p.goto('http://localhost:' + srv.address().port + '/'); await p.click('#go');
  await p.waitForFunction(() => document.body.classList.contains('live'), null, { timeout: 90000 });
  if (tool === 'face') await p.click('#tFace');
  const seen = {}; let shot = false;
  for (let i = 0; i < 90; i++) {
    const s = await p.evaluate(() => [document.querySelector('#hint').textContent, ...[...document.querySelectorAll('#bar output')].map(o => o.textContent)].join(' | '));
    seen[s] = (seen[s] || 0) + 1; if (i === 70 && out) await p.screenshot({ path: out }); await p.waitForTimeout(130);
  }
  for (const s in seen) console.log(seen[s], s);
  console.log('ms per frame', await p.evaluate(() => new Promise(ok => { let n = 0, t = performance.now(); const f = () => ++n < 60 ? requestAnimationFrame(f) : ok(((performance.now() - t) / 60).toFixed(1)); f(); })));
  await b.close(); srv.close();
});
