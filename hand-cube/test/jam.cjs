// A graphics-chip reader that holds up the screen, as on a phone: the page has to notice and keep the processor.
// node test/jam.cjs <film.mjpeg>
const { srv, chromium } = require('./look.cjs'), [, , film] = process.argv;
srv.listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + film] });
  const c = await b.newContext({ viewport: { width: 400, height: 800 } });
  await c.route('**/track.js', async r => { const a = await r.fetch(); r.fulfill({ response: a, body: (await a.text()).replace('const SLOW = 20;', 'const SLOW = 1e9;') }); }); // starts with the graphics chip
  const p = await c.newPage(); p.on('pageerror', e => console.log('ERROR', e.message));
  await p.addInitScript(() => {
    window.kinds = []; const W = window.Worker, R = window.requestAnimationFrame; let jam = false;
    window.Worker = class extends W { constructor(u) { super(u); this.addEventListener('message', ({ data }) => { if (data.ready) window.kinds.push(data.kind); if (data.kind) jam = data.kind[0] === 'G'; }); } };
    window.requestAnimationFrame = f => jam ? setTimeout(() => R(f), 50) : R(f);
  });
  await p.goto('http://localhost:' + srv.address().port + '/'); await p.click('#go');
  await p.waitForFunction(() => document.body.classList.contains('live'), null, { timeout: 60000 }); await p.click('#speed');
  for (let i = 0; i < 9; i++) { await p.waitForTimeout(3000); console.log((await p.textContent('#rates')).replace(/\n/g, ' | ')); }
  console.log('readers started:', await p.evaluate(() => window.kinds), 'kept', await p.evaluate(() => localStorage.getItem('reader2')));
  await p.reload(); await p.click('#go'); await p.waitForFunction(() => document.body.classList.contains('live'), null, { timeout: 60000 });
  console.log('next visit starts with', await p.evaluate(() => window.kinds)); await b.close(); srv.close();
});
