// Renders the animatic at the review frames only (stills are allowed before approval;
// full renders are not). Output: out/stills/animatic_f###.png
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const panels = JSON.parse(fs.readFileSync(path.join(root, '../exp01-kuwwirat/storyboard/panels.json'), 'utf8')).panels;
const only = process.argv.slice(2).map(Number).filter((n) => Number.isFinite(n));
const frames = only.length ? only : panels.map((p) => p.frame);
fs.mkdirSync(path.join(root, 'out/stills'), {recursive: true});
for (const f of frames) {
	const out = `out/stills/animatic_f${String(f).padStart(3, '0')}.png`;
	execFileSync('npx', ['remotion', 'still', 'src/index.ts', 'Exp01Animatic', out, `--frame=${f}`, '--log=error'], {cwd: root, stdio: 'inherit'});
	console.log('still', out);
}
