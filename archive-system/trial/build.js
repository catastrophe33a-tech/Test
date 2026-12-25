// Puts the trial page together in dist/trial: the files as they are, with the trial's platform.js in place of the real one.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('..', import.meta.url);
const out = new URL('dist/trial/', root);
const to = path => new URL(path, out);
const from = path => new URL(path, root);

await rm(out, { recursive: true, force: true });
for (const folder of ['public', 'src', 'scripts', 'trial']) await mkdir(to(folder), { recursive: true });
for (const path of ['public/app.css', 'public/js', 'public/vendor', 'public/fonts', 'scripts/sample.js']) await cp(from(path), to(path), { recursive: true });
for (const name of await readdir(from('src'))) if (name !== 'worker.js') await cp(from(`src/${name}`), to(`src/${name}`));
for (const name of ['main.js', 'd1.js', 'r2.js', 'store.js', 'viewer.js', 'viewer.css']) await cp(from(`trial/${name}`), to(`trial/${name}`));
await cp(from('trial/platform.js'), to('public/js/platform.js'));
await cp(from('trial/index.html'), to('index.html'));
await cp(from('node_modules/sql.js/dist/sql-asm.js'), to('trial/sql-asm.js'));
await cp(from('node_modules/sql.js/LICENSE'), to('trial/sql.js-LICENSE.txt'));

const migrations = (await readdir(from('migrations'))).filter(name => name.endsWith('.sql')).sort();
const scripts = await Promise.all(migrations.map(name => readFile(from(`migrations/${name}`), 'utf8')));
await writeFile(to('trial/schema.js'), `// Made by trial/build.js from migrations/.\nexport default [\n${scripts.map(sql => `\`${sql.replace(/[\\`]|\$\{/g, '\\$&')}\``).join(',\n')}\n];\n`);
console.log(`trial page: ${fileURLToPath(out)}`);
