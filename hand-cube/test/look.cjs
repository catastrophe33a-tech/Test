// Opens the page in Chromium and takes pictures. node test/look.cjs <out folder> [camera.mjpeg]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../page'), out = process.argv[2], cam = process.argv[3];
const type = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': type[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
module.exports = { srv, chromium };
if (require.main === module) srv.listen(0, async () => {
  const url = 'http://localhost:' + srv.address().port + '/', args = cam ? ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + cam] : [];
  const b = await chromium.launch({ args });
  for (const [name, w, h] of [['desk', 1280, 720], ['phone', 360, 740]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, acceptDownloads: true })).newPage();
    p.on('pageerror', e => console.log(name, 'ERROR', e.message)); p.on('console', m => m.type() === 'error' && console.log(name, m.text()));
    await p.goto(url); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/${name}-1start.png` });
    if (cam) continue;
    await p.click('#try'); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/${name}-2open.png` });
    await p.click('#tFace'); const cx = w / 2, cy = h * 0.42, u = Math.min(w, h);
    await p.mouse.move(cx, cy - u * 0.12); await p.mouse.down(); await p.mouse.move(cx, cy, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(500);
    await p.screenshot({ path: `${out}/${name}-3face.png` });
    await p.click('#toPrint'); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/${name}-4print.png` });
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#pSave')]); await d.saveAs(`${out}/${name}.stl`); console.log(name, d.suggestedFilename(), await p.textContent('#pNote'));
    console.log(name, 'overflow', await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, document.querySelector('#tools').scrollWidth, document.querySelector('#tools').clientWidth]));
  }
  await b.close(); srv.close();
});
