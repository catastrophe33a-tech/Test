// The page with a film in place of the camera, and the real tracker: node test/camera.cjs <film.mjpeg> [width height out.png]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../page'), [, , film, w = 800, h = 360, out] = process.argv;
const type = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': type[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
srv.listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + path.resolve(film)] });
  const p = await (await b.newContext({ viewport: { width: +w, height: +h }, hasTouch: true, isMobile: true })).newPage(); p.on('pageerror', e => console.log('ERROR', e.message));
  await p.goto('http://localhost:' + srv.address().port + '/'); await p.tap('#go');
  await p.waitForFunction(() => document.body.classList.contains('live'), null, { timeout: 60000 }); await p.tap('#meter');
  let was = '';
  for (let i = 0; i < 160; i++) {
    const s = await p.evaluate(() => document.querySelector('#hint').textContent + (document.querySelector('#earth.on') ? ' [Earth]' : '')); if (s !== was) console.log((i / 10).toFixed(1), was = s);
    if (i % 40 === 39) console.log('screen, camera, readings a second, time of one:', await p.evaluate(() => [...document.querySelectorAll('#speed dd')].map(x => x.textContent).join(' | ')));
    if (i === 130 && out) await p.screenshot({ path: out }); await p.waitForTimeout(100);
  }
  await b.close(); srv.close();
});
