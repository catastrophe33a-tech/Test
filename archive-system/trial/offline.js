// Packs the trial page into one HTML file that opens straight from the disk, with no server and no network:
// the code bundled into one script, the styles, fonts and logo inside it. `npm run offline -- tech` makes the
// technical manager's copy, which offers only that account. Run `npm run trial` first.
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const ROLES = { tech: 'المدير-التقني', manager: 'المدير', archivist: 'المؤرشف', founder: 'المؤسس', registrar: 'صاحب-مهمة-تسجيل' };
const role = process.argv[2];
if (role && !ROLES[role]) throw new Error(`role is one of: ${Object.keys(ROLES).join(', ')}`);

const trial = new URL('../dist/trial/', import.meta.url);
const out = new URL('../dist/offline/', import.meta.url);
const read = path => readFile(new URL(path, trial));
const data = async (path, type) => `data:${type};base64,${(await read(path)).toString('base64')}`;
const TYPES = { woff2: 'font/woff2', png: 'image/png' };

// Styles with every url() made into data, and the fonts again for the print pages, which name them from the site root.
let css = `${await read('public/app.css')}\n${await read('trial/viewer.css')}`;
for (const path of new Set([...css.matchAll(/url\(((?:fonts|img)\/[^)]+)\)/g)].map(match => match[1]))) {
  css = css.replaceAll(`url(${path})`, `url(${await data(`public/${path}`, TYPES[path.split('.').pop()])})`);
}
const fonts = {};
for (const path of ['/fonts/cairo/Cairo-Variable.woff2', '/fonts/aref-ruqaa/ArefRuqaa-Bold.woff2']) fonts[path] = await data(`public${path}`, 'font/woff2');

const bundled = await build({ entryPoints: [fileURLToPath(new URL('trial/main.js', trial))], bundle: true, format: 'iife', target: 'es2022', write: false, minify: true, legalComments: 'eof',
  // viewer.js reads fonts beside itself only in the hosted trial; here they come from TRIAL_ASSETS.
  define: { 'import.meta.url': 'location.href' } });
const inline = code => code.replace(/<\/(script)/gi, '<\\/$1');

const page = (await read('index.html')).toString()
  .replace(/<link rel="stylesheet" href="[^"]+">\s*/g, '')
  .replace('</head>', `<style>${css}</style>\n</head>`)
  .replace('<script src="trial/sql-asm.js"></script>', '<!--sql-->')
  .replace(/<script type="module" src="trial\/main.js"><\/script>/, () => '<!--main-->');
const sql = inline((await read('trial/sql-asm.js')).toString());
const settings = `globalThis.TRIAL_ASSETS = ${JSON.stringify(fonts)};${role ? ` globalThis.ONLY_ROLE = ${JSON.stringify(role)};` : ''}`;
const html = page
  .replace('<!--sql-->', () => `<script>${sql}</script>`)
  .replace('<!--main-->', () => `<script>${settings}</script>\n<script>${inline(bundled.outputFiles[0].text)}</script>`);

await mkdir(out, { recursive: true });
const name = `نظام-الفريق-التنظيمي${role ? `-${ROLES[role]}` : ''}.html`;
await writeFile(new URL(name, out), html);
console.log(`offline page: ${fileURLToPath(new URL(name, out))} (${Math.round(html.length / 1024)} KB)`);
