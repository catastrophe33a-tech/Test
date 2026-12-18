// Word masks for the clay impression (ART_DIRECTION.md section 19.2). Chromium shapes the Arabic; Blender cannot.
//
//   node exp01-kuwwirat/tools/make_word_mask.js            -> blender/textures/
//
// 1. Measure, at 1000 px: the word with the sukun, without it, and the bare letters. The sukun is found as
//    (with) - (without); its centre is the anchor and its ring diameter must come out at 2 r (emSize).
// 2. Render at world.word.maskWidthPx across world.word.field, placed so the sukun centre lands on the anchor:
//      mask_word.raw     the word without the sukun (letters + diacritics), uint8, row 0 = field.zMin
//      mask_letters.raw  the bare letters (no marks)
//    and a small preview PNG. Diacritics = word - letters (heightmap_from_mask.py).
// 3. Write word_mask.json: scale, field, raster size, and the measured boxes against world.json.
const fs = require('fs');
const path = require('path');
const {chromium} = require('playwright');

const ROOT = path.resolve(__dirname, '../..');
const WORLD = JSON.parse(fs.readFileSync(path.join(ROOT, 'exp01-kuwwirat/spec/world.json'), 'utf8'));
const FONT = fs.readFileSync(path.join(ROOT, 'assets/fonts/Amiri-Regular-arabic.woff2')).toString('base64');
const OUT = path.join(ROOT, 'blender/textures');

const word = WORLD.word;
const F = word.field;
const W = word.maskWidthPx;
const pxPerR = W / (F.xMax - F.xMin);
const H = Math.round((F.zMax - F.zMin) * pxPerR);
const fontPx = word.emSize * pxPerR;

const page_html = `<html><head><style>@font-face{font-family:Amiri;src:url(data:font/woff2;base64,${FONT}) format('woff2');}</style></head><body></body></html>`;

(async () => {
	fs.mkdirSync(OUT, {recursive: true});
	const browser = await chromium.launch();
	const page = await browser.newPage();
	await page.setContent(page_html);
	await page.evaluate(async (texts) => {
		for (const t of texts) await document.fonts.load('100px Amiri', t);
	}, [word.text, word.textWithoutSukun, word.lettersText]);

	// ---- 1. measurement in em units
	const m = await page.evaluate(({texts}) => {
		const S = 1000, CW = 3200, CH = 2600, OX = 1600, OY = 1500;
		const draw = (t) => {
			const c = document.createElement('canvas');
			c.width = CW; c.height = CH;
			const g = c.getContext('2d');
			g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH);
			g.fillStyle = '#fff'; g.font = `${S}px Amiri`; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
			g.fillText(t, OX, OY);
			return g.getImageData(0, 0, CW, CH).data;
		};
		const bbox = (test) => {
			let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
			for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (test(4 * (y * CW + x))) {
				if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
			}
			return [x0, y0, x1 + 1, y1 + 1];
		};
		const A = draw(texts[0]), B = draw(texts[1]), C = draw(texts[2]);
		const sk = bbox((i) => A[i] - B[i] > 64);
		const em = (b) => b.map((v, k) => (v - (k % 2 === 0 ? OX : OY)) / S);
		return {sukun: em(sk), full: em(bbox((i) => A[i] > 64)), noSukun: em(bbox((i) => B[i] > 64)), letters: em(bbox((i) => C[i] > 64))};
	}, {texts: [word.text, word.textWithoutSukun, word.lettersText]});
	const scx = (m.sukun[0] + m.sukun[2]) / 2, scy = (m.sukun[1] + m.sukun[3]) / 2;
	const [ax, , az] = word.sukunAnchor; // boxes in world units, around the anchor the masks are registered to
	const toWorld = (b) => ({xMin: ax + (b[0] - scx) * word.emSize, zMin: az + (b[1] - scy) * word.emSize, xMax: ax + (b[2] - scx) * word.emSize, zMax: az + (b[3] - scy) * word.emSize});
	const ringDiameterR = (((m.sukun[2] - m.sukun[0]) + (m.sukun[3] - m.sukun[1])) / 2) * word.emSize;

	// ---- 2. the masks at full size, registered so the sukun centre sits on the anchor
	const ox = (word.sukunAnchor[0] - F.xMin) * pxPerR - scx * fontPx;
	const oy = (word.sukunAnchor[2] - F.zMin) * pxPerR - scy * fontPx;
	for (const [name, text] of [['mask_word', word.textWithoutSukun], ['mask_letters', word.lettersText]]) {
		await page.evaluate(({text, W, H, fontPx, ox, oy}) => {
			const c = document.createElement('canvas');
			c.width = W; c.height = H;
			const g = c.getContext('2d');
			g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
			g.fillStyle = '#fff'; g.font = `${fontPx}px Amiri`; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
			g.fillText(text, ox, oy);
			window.__mask = g;
		}, {text, W, H, fontPx, ox, oy});
		const fd = fs.openSync(path.join(OUT, `${name}.raw`), 'w');
		const band = 512;
		for (let y = 0; y < H; y += band) {
			const h = Math.min(band, H - y);
			const b64 = await page.evaluate(({y, h, W}) => {
				const d = window.__mask.getImageData(0, y, W, h).data;
				const r = new Uint8Array(W * h);
				for (let i = 0; i < r.length; i++) r[i] = d[4 * i];
				let s = '';
				for (let i = 0; i < r.length; i += 0x8000) s += String.fromCharCode.apply(null, r.subarray(i, i + 0x8000));
				return btoa(s);
			}, {y, h, W});
			fs.writeSync(fd, Buffer.from(b64, 'base64'));
		}
		fs.closeSync(fd);
		const preview = await page.evaluate(({W, H}) => {
			const c = document.createElement('canvas');
			c.width = 1024; c.height = Math.round((1024 * H) / W);
			c.getContext('2d').drawImage(window.__mask.canvas, 0, 0, c.width, c.height);
			return c.toDataURL('image/png').split(',')[1];
		}, {W, H});
		fs.writeFileSync(path.join(OUT, `${name}_preview.png`), Buffer.from(preview, 'base64'));
	}
	await browser.close();

	// ---- 3. report, checked against world.json
	const measured = {sukun: toWorld(m.sukun), wordWithDiacritics: toWorld(m.full), letters: toWorld(m.letters)};
	const diff = (a, b) => Math.max(...['xMin', 'xMax', 'zMin', 'zMax'].map((k) => Math.abs(a[k] - b[k])));
	const report = {
		$comment: 'Written by exp01-kuwwirat/tools/make_word_mask.js. World units r; x toward the kaf, z toward the letter bodies.',
		font: 'Amiri Regular (assets/fonts/Amiri-Regular-arabic.woff2)',
		field: F, widthPx: W, heightPx: H, pxPerR, fontPx,
		rowOrder: 'row 0 = field.zMin, column 0 = field.xMin; uint8, one byte per pixel, no header',
		files: {word: 'mask_word.raw', letters: 'mask_letters.raw'},
		measured,
		sukunRingDiameterR: ringDiameterR,
		checks: {
			sukunRingIs2r: Math.abs(ringDiameterR - 2) < 0.1,
			bboxWithDiacriticsMatchesSpec: diff(measured.wordWithDiacritics, word.bboxWithDiacritics),
			lettersBboxXMatchesSpec: Math.max(Math.abs(measured.letters.xMin - word.lettersBbox.xMin), Math.abs(measured.letters.xMax - word.lettersBbox.xMax)),
		},
	};
	fs.writeFileSync(path.join(OUT, 'word_mask.json'), JSON.stringify(report, null, 1) + '\n');
	console.log(JSON.stringify({W, H, pxPerR: +pxPerR.toFixed(3), ring: +ringDiameterR.toFixed(3), measured, checks: report.checks}, null, 1));
})();
