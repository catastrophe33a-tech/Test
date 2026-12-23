// Bundles src/ and Three.js into one index.html that opens without a server.
import { build } from 'esbuild';
import fs from 'node:fs';
const out = await build({ entryPoints: ['src/viewer.js'], bundle: true, minify: true, format: 'iife', write: false, legalComments: 'eof' });
const js = out.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
fs.writeFileSync('index.html', fs.readFileSync('src/page.html', 'utf8').replace('/*BUNDLE*/', () => js));
console.log('index.html', Math.round(fs.statSync('index.html').size / 1024) + ' KB');
