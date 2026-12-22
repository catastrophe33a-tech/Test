/* Writes one self-contained page: node build-single.js <output.html>. For YouTube songs; files in songs/ need the full folder. */
const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const css = read('styles.css').replace(/url\("([\w-]+\.woff2)"\)/g, (_, f) => `url("data:font/woff2;base64,${fs.readFileSync(path.join(__dirname, f), 'base64')}")`), js = read('app.js'), songs = JSON.parse(read('songs.json')).filter(s => s.youtube);
if (/<\/(script|style)/i.test(css + js)) throw new Error('A closing tag in the code would break the page');
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('Expected once: ' + a); return s.replace(a, () => b); };
let html = swap(read('index.html'), '<link rel="stylesheet" href="styles.css">', `<style>\n${css}</style>`);
html = swap(html, '<script src="app.js"></script>', `<script type="application/json" id="songList">${JSON.stringify(songs).replace(/</g, '\\u003c')}</script>\n<script>\n${js}</script>`);
fs.writeFileSync(process.argv[2], html);
