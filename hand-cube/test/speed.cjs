// How often the real tracker answers, and how long each answer takes: node test/speed.cjs <film.mjpeg> [cpu] [seconds]
const { srv, chromium } = require('./look.cjs'), [, , film, cpu, secs] = process.argv;
srv.listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + film] });
  const c = await b.newContext({ viewport: { width: 1280, height: 720 } });
  if (cpu === 'cpu') await c.route('**/track.js', async r => { const a = await r.fetch(); r.fulfill({ response: a, body: (await a.text()).replace('self.ModuleFactory = Factory;', "if (delegate === 'GPU') throw new Error('no chip'); $&") }); });
  const p = await c.newPage(); p.on('pageerror', e => console.log('ERROR', e.message));
  await p.addInitScript(() => { const W = window.Worker; window.log = []; window.Worker = class extends W { constructor(u) { super(u); this.addEventListener('message', ({ data }) => data.res && window.log.push({ t: performance.now(), age: performance.now() - data.at, took: data.took, n: data.res.landmarks.length, kind: data.kind })); } }; });
  await p.goto('http://localhost:' + srv.address().port + '/'); const t0 = Date.now(); await p.click('#go');
  await p.waitForFunction(() => document.body.classList.contains('live'), null, { timeout: 60000 }); const ready = Date.now() - t0;
  await p.waitForTimeout((+secs || 20) * 1000);
  const log = await p.evaluate(() => window.log), mid = l => l.sort((a, b) => a - b)[l.length >> 1];
  console.log('ready after', ready, 'ms; camera', await p.evaluate(() => document.querySelector('#cam').srcObject.getVideoTracks()[0].getSettings().frameRate));
  for (const half of [0, 1]) for (const n of [0, 1, 2]) { const l = log.slice(half ? log.length >> 1 : 0, half ? undefined : log.length >> 1).filter(x => x.n === n); if (l.length > 3) console.log(half ? 'later' : 'early', n, 'hand(s):', l.length, 'answers, took', mid(l.map(x => x.took)).toFixed(0), 'ms, age', mid(l.map(x => x.age)).toFixed(0), 'ms,', [...new Set(l.map(x => x.kind))].join()); }
  console.log('answers per second', (log.length / (log.at(-1).t - log[0].t) * 1000).toFixed(1)); await b.close(); srv.close();
});
