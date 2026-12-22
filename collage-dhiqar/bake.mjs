// Renders every photo/drawing once with the kit's #cut sticker filter, so the browser does not redo that filter on every frame.
import {createRequire} from 'node:module';
import {execSync} from 'node:child_process';
import {existsSync, mkdirSync} from 'node:fs';
import {CSS, DEFS} from './collage-kit.mjs';

export const M = 60; // transparent margin, px, for the border and shadow
const at = (n) => new URL(`./assets/baked/${n}.png`, import.meta.url).pathname;
const {chromium} = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright');

export async function bake(items, force) {
  mkdirSync(new URL('./assets/baked/', import.meta.url), {recursive: true});
  const todo = Object.entries(items).filter(([n]) => force || !existsSync(at(n)));
  if (!todo.length) return;
  const b = await chromium.launch();
  const p = await b.newPage({viewport: {width: 1300, height: 1900}, deviceScaleFactor: 1.25});
  await p.goto(new URL('./collage-kit.mjs', import.meta.url).href); // file origin, so local images load
  for (const [n, {w, inner}] of todo) {
    await p.setContent(`<base href="${new URL('./', import.meta.url).href}"><style>${CSS} html,body{margin:0;background:transparent!important}</style>${DEFS}<div id="x" style="display:inline-block;padding:${M}px;"><div style="width:${w}px;">${inner}</div></div>`, {waitUntil: 'load'});
    await p.locator('#x').screenshot({path: at(n), omitBackground: true});
    console.log('baked', n);
  }
  await b.close();
}
