// Photographs the 3D cake for browsers that cannot show it: src/night.webp and src/day.webp.
// Needs Playwright with Chromium. Run after cake.py: node birthday/model/pictures.cjs
const { chromium } = require('playwright');
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const src = path.join(__dirname, '../src'), read = (name) => fs.readFileSync(path.join(src, name), 'utf8');

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 1080 } });
  await page.setContent('<style>body{margin:0}canvas{width:1280px;height:1080px}div{position:absolute;inset:50px 100px 40px}</style><canvas></canvas><div></div>');
  for (const name of ['cakes.js', 'digits.js', 'scene.js']) await page.addScriptTag({ content: read(name) });
  await page.addScriptTag({ content: `const Model = '${zlib.gzipSync(read('model.json')).toString('base64')}';` });
  await page.evaluate(async () => {
    window.cake = await Scene.create(document.querySelector('canvas'), document.querySelector('div'), { flames() {}, lost() {} });
    cake.show({ candles: '', name: '', font: 'serif', weight: 400, colours: Cakes.pistachio });
  });
  for (const name of ['night', 'day']) {
    await page.evaluate((night) => cake.set(night), name === 'night');
    await page.waitForTimeout(3000);
    const png = (await page.screenshot()).toString('base64');
    const webp = await page.evaluate(async (data) => {                          // the browser makes the smaller file
      const image = new Image(); image.src = 'data:image/png;base64,' + data; await image.decode();
      const c = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }); c.getContext('2d').drawImage(image, 0, 0);
      return c.toDataURL('image/webp', 0.86).split(',')[1];
    }, png);
    fs.writeFileSync(path.join(src, name + '.webp'), Buffer.from(webp, 'base64')); console.log(name, Math.round(webp.length * 0.75 / 1024), 'KB');
  }
  await browser.close();
})();
