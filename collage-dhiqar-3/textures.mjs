// Words that are printed on the 3D props: the calendar's pages and the mark in the wax seal.   node textures.mjs
import {createRequire} from 'node:module'; import {readFileSync, mkdirSync} from 'node:fs';
const {chromium} = createRequire(import.meta.url)('playwright');
const font = (f) => readFileSync(new URL('../fonts/' + f, import.meta.url)).toString('base64');
const css = `@font-face{font-family:Cairo;font-weight:200 1000;src:url(data:font/woff2;base64,${font('cairo/Cairo-Variable.woff2')});}@font-face{font-family:Ruqaa;font-weight:700;src:url(data:font/woff2;base64,${font('aref-ruqaa/ArefRuqaa-Bold.woff2')});}*{margin:0}body{font-family:Cairo;direction:rtl;text-align:center}`;
const days = {15: 'الثلاثاء', 16: 'الأربعاء', 17: 'الخميس', 18: 'الجمعة', 19: 'السبت', 20: 'الأحد', 21: 'الإثنين'};
const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1000, height: 1200}}); mkdirSync(new URL('./assets/tex/', import.meta.url), {recursive: true});
const shot = async (name, html, bg) => { await p.setContent(`<style>${css}</style><body style="background:${bg};width:1000px;height:1200px;overflow:hidden;">${html}</body>`); await p.evaluate(() => document.fonts.ready); await p.screenshot({path: new URL(`./assets/tex/${name}.png`, import.meta.url).pathname}); };
for (const [n, d] of Object.entries(days)) await shot('page' + n, `<div style="font:800 118px/150px Cairo;margin-top:76px;color:#111;">${d}</div><div style="font:1000 640px/650px Cairo;color:${n === '21' ? '#c8161d' : '#111'};">${n}</div><div style="font:600 92px/120px Cairo;color:#111;margin-top:36px;">ديسمبر 2026</div>`, '#f4efe8');
await shot('mark', '<div style="font:900 1120px/1010px Cairo;color:#fff;">؟</div>', '#000');
await b.close(); console.log('ok');
