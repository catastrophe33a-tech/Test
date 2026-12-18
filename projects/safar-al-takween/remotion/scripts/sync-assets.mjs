// Copies the storyboard panels and fonts into public/ so Remotion can serve them.
// The sources stay the single source of truth; the copies are git-ignored. Never edit the copies.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const proj = path.resolve(root, '..');

const jobs = [
	{from: path.join(proj, 'exp01-kuwwirat/storyboard/panels'), to: path.join(root, 'public/exp01/panels'), ext: '.jpg'},
	{from: path.join(proj, 'assets/fonts'), to: path.join(root, 'public/fonts'), ext: '.woff2'},
];

let copied = 0;
for (const {from, to, ext} of jobs) {
	if (!fs.existsSync(from)) throw new Error(`sync-assets: missing source folder ${from}`);
	fs.mkdirSync(to, {recursive: true});
	for (const name of fs.readdirSync(from)) {
		if (!name.endsWith(ext)) continue;
		fs.copyFileSync(path.join(from, name), path.join(to, name));
		copied++;
	}
}
console.log(`sync-assets: ${copied} files copied into public/`);
