#!/usr/bin/env node
// Draws the grey map pictures that Photoshop then turns into printed dots.
//   node plates.mjs <output folder>
// Map data: Natural Earth (public domain): provinces, rivers and the Baghdad-Basra highway in data/, countries from world-atlas.
import {createRequire} from 'node:module';
import {execSync} from 'node:child_process';
import {mkdirSync, readFileSync} from 'node:fs';
import {geoPath} from 'd3-geo';
import {MAPS, SHAPES, shape, countries} from './maps.mjs';

const out = process.argv[2] ?? './src/plates';
mkdirSync(out, {recursive: true});
const {chromium} = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright');
const read = (f) => JSON.parse(readFileSync(new URL(`./data/${f}.json`, import.meta.url)));
const provinces = read('iraq-provinces').features, rivers = read('rivers').features;

const mapSvg = ({w, h, proj, glow, line}) => {
  const p = geoPath(proj).digits(1), [gx, gy] = proj(glow);
  const land = countries.filter((c) => c.id !== '368').map((c) => p(c)).filter(Boolean).join('');
  return `<svg width="${w}" height="${h}" style="background:#161616;display:block"><defs>
    <radialGradient id="g" gradientUnits="userSpaceOnUse" cx="${gx}" cy="${gy}" r="${w * 0.75}"><stop offset="0" stop-color="#f4f4f4"/><stop offset=".45" stop-color="#b9b9b9"/><stop offset="1" stop-color="#777"/></radialGradient></defs>
    <path d="${land}" fill="#3a3a3a" stroke="#161616" stroke-width="${line}"/>
    ${provinces.map((f) => `<path d="${p(f)}" fill="${f.properties.name === 'Dhi-Qar' ? '#fff' : 'url(#g)'}" stroke="#4a4a4a" stroke-width="${line}" stroke-linejoin="round"/>`).join('')}
    ${rivers.map((f) => `<path d="${p(f) ?? ''}" fill="none" stroke="#2b2b2b" stroke-width="${line * 1.5}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}
    ${provinces.map((f) => `<path d="${p(f)}" fill="none" stroke="#fff" stroke-opacity=".0" stroke-width="1"/>`).join('')}</svg>`;
};
// one sheet with the three countries of the reactions part, side by side
const shapesSvg = () => {
  const {w, h} = SHAPES;
  return `<svg width="${w * 3}" height="${h}" style="background:#000;display:block"><defs><linearGradient id="s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#b5b5b5"/><stop offset="1" stop-color="#4c4c4c"/></linearGradient></defs>
    ${['iran', 'usa', 'iraq'].map((k, i) => `<g transform="translate(${i * w} 0)"><path d="${shape(k).d}" fill="url(#s)" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></g>`).join('')}</svg>`;
};
const b = await chromium.launch();
for (const [name, svg, w, h] of [['map1', mapSvg(MAPS.wide), MAPS.wide.w, MAPS.wide.h], ['map2', mapSvg(MAPS.close), MAPS.close.w, MAPS.close.h], ['shapes', shapesSvg(), SHAPES.w * 3, SHAPES.h]]) {
  const page = await b.newPage({viewport: {width: w, height: h}});
  await page.setContent(`<style>body{margin:0}</style>${svg}`);
  await page.screenshot({path: `${out}/${name}.png`});
  await page.close();
  console.log(name, w, h);
}
await b.close();
