// Rasterise review SVGs to JPG next to them (Chromium via Playwright, as the storyboard tool does).
// Usage: node blender/scripts/svg_to_jpg.mjs blender/review/*.svg
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
const files = process.argv.slice(2).filter((f) => f.endsWith('.svg'));
if (!files.length) throw new Error('give one or more .svg files');
const browser = await chromium.launch();
for (const file of files) {
	const svg = fs.readFileSync(file, 'utf8');
	const w = Number(/width="(\d+)"/.exec(svg)[1]);
	const h = Number(/height="(\d+)"/.exec(svg)[1]);
	const page = await browser.newPage({viewport: {width: w, height: h}, deviceScaleFactor: 1});
	await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
	const out = file.replace(/\.svg$/, '.jpg');
	await page.screenshot({path: out, type: 'jpeg', quality: 88, clip: {x: 0, y: 0, width: w, height: h}});
	await page.close();
	console.log('wrote', path.relative(process.cwd(), out));
}
await browser.close();
