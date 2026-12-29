// The page with a camera that slows down in weak light like a phone's, and a reader that holds up the screen:
// node test/weak-light.cjs <film.mjpeg> <out.png>
const { srv, chromium } = require('./look.cjs'), [, , film, out] = process.argv;
srv.listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + film] });
  const p = await (await b.newContext({ viewport: { width: 400, height: 800 }, userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/140 Mobile' })).newPage(); p.on('pageerror', e => console.log('ERROR', e.message));
  await p.addInitScript(() => {
    window.asked = []; window.kinds = []; let short = false, iso = 0;
    const C = CanvasRenderingContext2D.prototype, get = C.getImageData; // the short exposure is darker, more ISO brighter
    C.getImageData = function (...a) { const d = get.apply(this, a); if (a[2] === 16 && a[3] === 9 && short) for (let i = 0; i < d.data.length; i++) d.data[i] *= Math.pow(300 / 660 * iso / 1000, 1 / 2.2); return d; };
    const M = MediaStreamTrack.prototype, real = M.getSettings;
    M.getCapabilities = () => ({ exposureMode: ['continuous', 'manual'], exposureTime: { min: 1, max: 2500 }, iso: { min: 50, max: 3200 } });
    M.getSettings = function () { return Object.assign(real.call(this), { exposureTime: 660 }); };
    M.applyConstraints = async c => { window.asked.push(JSON.stringify(c.advanced[0])); short = c.advanced[0].exposureMode === 'manual'; iso = c.advanced[0].iso; };
    const V = HTMLVideoElement.prototype, go = V.requestVideoFrameCallback; let n = 0, t0 = 0; // the browser's count, slowed down
    V.requestVideoFrameCallback = function (f) { return go.call(this, (now, m) => { n += (now - (t0 || now)) / 1000 * (short ? 30 : 13); t0 = now; f(now, { presentedFrames: Math.round(n) }); }); };
    const W = window.Worker; window.Worker = class extends W { constructor(u) { super(u); this.addEventListener('message', ({ data }) => { if (data.ready) window.kinds.push(data.kind); }); } };
  });
  await p.goto('http://localhost:' + srv.address().port + '/'); await p.click('#go');
  await p.waitForFunction(() => document.body.classList.contains('live'), null, { timeout: 60000 }); await p.click('#speed');
  for (let i = 0; i < 7; i++) { await p.waitForTimeout(3000); console.log((await p.textContent('#rates')).replace(/\n/g, ' | ')); }
  if (out) await p.screenshot({ path: out });
  console.log('asked of the camera:', await p.evaluate(() => window.asked)); console.log('readers started:', await p.evaluate(() => window.kinds), 'kept', await p.evaluate(() => localStorage.getItem('reader2')));
  await b.close(); srv.close();
});
