// Packs src/ into one file, birthday/index.html, that opens by itself with nothing to download.
// Run: node birthday/build.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';

const src = new URL('./src/', import.meta.url), text = (name) => fs.readFileSync(new URL(name, src), 'utf8');
const data = (name, type) => `data:${type};base64,${fs.readFileSync(new URL(name, src)).toString('base64')}`;
const notice = (name) => text(`fonts/OFL-${name}.txt`).trim().split('\n')[0];

const style = text('style.css').replace(/url\((fonts\/[\w-]+\.woff2)\)/g, (_, name) => `url(${data(name, 'font/woff2')})`);
const page = text('index.html')
  .replace('<link rel="stylesheet" href="style.css">', () => `<!--\nThe fonts inside this file are under the SIL Open Font License 1.1, https://openfontlicense.org\n${['cairo', 'aref-ruqaa', 'great-vibes'].map(notice).join('\n')}\n-->\n<style>\n${style}</style>`)
  .replace(/src="([\w-]+\.webp)"/g, (_, name) => `src="${data(name, 'image/webp')}"`)
  .replace('<script src="scene.js"></script>', (tag) => `<script>\n// model.json, zipped\nconst Model = '${zlib.gzipSync(text('model.json'), { level: 9 }).toString('base64')}';\n</script>\n${tag}`)
  .replace(/<script src="([\w-]+\.js)"><\/script>/g, (_, name) => `<script>\n${text(name).replaceAll('</script', '<\\/script')}</script>`);

const missed = page.match(/(?:src|href)="(?!#|data:)[^"]*"|url\((?!["']?data:|#)[^)]*\)/g);
if (missed) throw Error('Not packed: ' + missed.join(' '));
fs.writeFileSync(new URL('./index.html', import.meta.url), page);
console.log('birthday/index.html', Math.round(page.length / 1024), 'KB');
