// Safar Al-Takween — Experiment 01 «عندما كُوِّرَتْ»
// Storyboard generator: draws the 12 key panels as SVG (tonal sketches, not final
// art), exports a JPEG of each, plus a contact sheet, a palette sheet and the
// sukūn typography check. It does NOT render the film and uses no paid generation.
//
// Run from anywhere:  node projects/safar-al-takween/exp01-kuwwirat/storyboard/tools/build-storyboard.js
// Needs: the `playwright` npm package with a Chromium build (pre-installed in the
// Claude cloud container; elsewhere: npm i -D playwright && npx playwright install chromium).

const fs = require('fs');
const path = require('path');
const {chromium} = require('playwright');

const HERE = __dirname;
const SB = path.resolve(HERE, '..');
const EXP = path.resolve(SB, '..');
const PROJ = path.resolve(EXP, '..');
const C = JSON.parse(fs.readFileSync(path.join(EXP, 'spec/palette.json'), 'utf8'));
const TL = JSON.parse(fs.readFileSync(path.join(EXP, 'spec/timeline.json'), 'utf8'));
const FONT = fs.readFileSync(path.join(PROJ, 'assets/fonts/Amiri-Regular-arabic.woff2')).toString('base64');

const W = 1920;
const H = 1080;

// ---------- deterministic randomness ----------
const rng = (seed) => {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};
const f1 = (n) => Math.round(n * 10) / 10;
let uid = 0;
const id = (p) => `${p}${++uid}`;

// ---------- shared defs ----------
const fontFace = `@font-face{font-family:'Amiri';src:url(data:font/woff2;base64,${FONT}) format('woff2');}`;

const defs = (seed, withFont = false) => `
<defs>
  ${withFont ? `<style>${fontFace}</style>` : ''}
  <radialGradient id="voidGlow" cx="0.78" cy="0.36" r="0.85">
    <stop offset="0" stop-color="#18110b"/><stop offset="1" stop-color="${C.VOID}"/>
  </radialGradient>
  <linearGradient id="shaftG" x1="1" y1="0" x2="0" y2="0">
    <stop offset="0" stop-color="${C.LAMP}" stop-opacity="0.34"/>
    <stop offset="0.5" stop-color="${C.LAMP}" stop-opacity="0.10"/>
    <stop offset="1" stop-color="${C.LAMP}" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="groundV" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${C.CLAY_SHADOW}" stop-opacity="0.9"/>
    <stop offset="1" stop-color="${C.VOID}"/>
  </linearGradient>
  <linearGradient id="fadeTopG" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#000"/><stop offset="0.22" stop-color="#fff"/><stop offset="1" stop-color="#fff"/>
  </linearGradient>
  <linearGradient id="groundLight" x1="1" y1="0" x2="0" y2="0">
    <stop offset="0" stop-color="${C.CLAY}" stop-opacity="0.35"/>
    <stop offset="0.6" stop-color="${C.CLAY}" stop-opacity="0.05"/>
    <stop offset="1" stop-color="${C.CLAY}" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="termR" x1="1" y1="0.15" x2="0" y2="0.85">
    <stop offset="0" stop-color="${C.LAMP_CORE}" stop-opacity="0.22"/>
    <stop offset="0.45" stop-color="${C.VOID}" stop-opacity="0.15"/>
    <stop offset="0.62" stop-color="${C.VOID}" stop-opacity="0.78"/>
    <stop offset="1" stop-color="${C.VOID}" stop-opacity="0.95"/>
  </linearGradient>
  <linearGradient id="termTop" x1="0.85" y1="0" x2="0.15" y2="1">
    <stop offset="0" stop-color="${C.LAMP_CORE}" stop-opacity="0.25"/>
    <stop offset="0.5" stop-color="${C.VOID}" stop-opacity="0.2"/>
    <stop offset="1" stop-color="${C.VOID}" stop-opacity="0.9"/>
  </linearGradient>
  <radialGradient id="vign" cx="0.5" cy="0.42" r="0.75">
    <stop offset="0.55" stop-color="${C.VOID}" stop-opacity="0"/>
    <stop offset="1" stop-color="${C.VOID}" stop-opacity="0.85"/>
  </radialGradient>
  <filter id="b1"><feGaussianBlur stdDeviation="1"/></filter>
  <filter id="b3"><feGaussianBlur stdDeviation="3"/></filter>
  <filter id="b8" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="8"/></filter>
  <filter id="b18" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="18"/></filter>
  <filter id="b40" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="40"/></filter>
  <filter id="grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${seed}"/>
    <feColorMatrix type="matrix" values="0 0 0 0 0.85  0 0 0 0 0.78  0 0 0 0 0.64  1.2 0 0 0 -0.45"/>
  </filter>
  ${[0, 1, 2].map((k) => `
  <filter id="boil${k}" x="-5%" y="-50%" width="110%" height="200%">
    <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="${seed * 3 + k}" result="t"/>
    <feDisplacementMap in="SourceGraphic" in2="t" scale="5" xChannelSelector="R" yChannelSelector="G"/>
  </filter>`).join('')}
  <filter id="inkStreak" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.004 0.11" numOctaves="3" seed="${seed + 11}" result="t"/>
    <feColorMatrix in="t" type="matrix" values="0 0 0 0 0.23  0 0 0 0 0.17  0 0 0 0 0.12  0 0 0 2.2 -0.95" result="c"/>
    <feComposite in="c" in2="SourceAlpha" operator="in"/>
  </filter>
  <filter id="paperFibre" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.05 0.5" numOctaves="2" seed="${seed + 21}" result="t"/>
    <feColorMatrix in="t" type="matrix" values="0 0 0 0 0.95  0 0 0 0 0.9  0 0 0 0 0.8  0 0 0 1.6 -0.9" result="c"/>
    <feComposite in="c" in2="SourceAlpha" operator="in"/>
  </filter>
</defs>`;

// ---------- primitives ----------
const voidBg = () => `<rect width="${W}" height="${H}" fill="url(#voidGlow)"/>`;
const grain = (op = 0.09) => `<rect width="${W}" height="${H}" filter="url(#grain)" opacity="${op}"/>`;
const vignette = () => `<rect width="${W}" height="${H}" fill="url(#vign)"/>`;

// Lamp shaft: enters from screen-right, falls gently to the left (right-to-left light).
const shaft = ({yR, yL, thick, op = 1}) => `
<g opacity="${op}">
  <polygon points="${W + 60},${yR - thick / 2} ${W + 60},${yR + thick / 2} -60,${yL + thick} -60,${yL - thick}" fill="url(#shaftG)" filter="url(#b40)"/>
  <circle cx="${W + 90}" cy="${yR}" r="230" fill="${C.LAMP}" opacity="0.16" filter="url(#b40)"/>
</g>`;

const shaftY = (x, s) => s.yL + (s.yR - s.yL) * (x / W);

// Dust: clay grains, paper fibres, rare ink droplets. Brighter inside the shaft.
const dust = ({n, seed, sh, converge, frozen, region = [0, 0, W, H]}) => {
	const r = rng(seed);
	let out = '';
	for (let i = 0; i < n; i++) {
		let x = region[0] + r() * (region[2] - region[0]);
		let y = region[1] + r() * (region[3] - region[1]);
		const kind = r();
		const big = r() < 0.12;
		let streak = '';
		if (converge && r() < converge.amount) {
			const k = 0.25 + 0.6 * r();
			const nx = x + (converge.cx - x) * k;
			const ny = y + (converge.cy - y) * k;
			if (!frozen && r() < 0.6) {
				const dx = (converge.cx - nx) * 0.06;
				const dy = (converge.cy - ny) * 0.06;
				streak = `<line x1="${f1(nx - dx)}" y1="${f1(ny - dy)}" x2="${f1(nx)}" y2="${f1(ny)}" stroke="${C.PAPER_DAY}" stroke-width="0.8" opacity="OP"/>`;
			}
			x = nx;
			y = ny;
		}
		const d = sh ? Math.abs(y - shaftY(x, sh)) / sh.thick : 2;
		const inShaft = Math.exp(-d * d * 1.6);
		const op = Math.min(0.95, 0.04 + 0.75 * inShaft * Math.pow(x / W, 0.35));
		if (op < 0.035) continue;
		const fil = big ? ' filter="url(#b3)"' : '';
		streak = streak.replace('OP', (op * 0.5).toFixed(2));
		if (kind < 0.8) {
			const rr = big ? 2.5 + r() * 3 : 0.7 + r() * 1.8;
			out += `${streak}<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rr)}" ry="${f1(rr * (0.6 + 0.4 * r()))}" fill="${r() < 0.6 ? C.CLAY_BURR : C.PAPER_DAY}" opacity="${op.toFixed(2)}"${fil}/>`;
		} else if (kind < 0.98) {
			const len = 5 + r() * 12;
			const a = r() * Math.PI;
			out += `<line x1="${f1(x)}" y1="${f1(y)}" x2="${f1(x + Math.cos(a) * len)}" y2="${f1(y + Math.sin(a) * len)}" stroke="${C.PAPER_DAY}" stroke-width="0.7" opacity="${(op * 0.8).toFixed(2)}"${fil}/>`;
		} else {
			out += `<circle cx="${f1(x)}" cy="${f1(y)}" r="2.2" fill="${C.INK_NIGHT}" opacity="${Math.max(0.5, op).toFixed(2)}"/><circle cx="${f1(x + 0.7)}" cy="${f1(y - 0.7)}" r="0.6" fill="${C.LAMP_CORE}" opacity="${op.toFixed(2)}"/>`;
		}
	}
	return `<g>${out}</g>`;
};

// Ground plane seen at a grazing angle, with impressed letter strokes read as
// curved slivers of lit wall and dark channels ("ravines").
const ground = ({yH, seed, slivers = 10, near = 1, bright = 1}) => {
	const r = rng(seed);
	const mid = id('gm');
	let s = `<rect x="0" y="${yH}" width="${W}" height="${H - yH}" fill="url(#groundV)"/>
<rect x="0" y="${yH}" width="${W}" height="${H - yH}" fill="url(#groundLight)" opacity="${bright}"/>`;
	for (let i = 0; i < slivers; i++) {
		const t = r(); // 0 = far (near the horizon), 1 = near (bottom of frame)
		const depth = Math.pow(t, 1.4);
		const cy = yH + 30 + depth * (H - yH) * 0.9;
		const cx = -150 + r() * (W + 300);
		// an impressed letter stroke seen at a grazing angle: a flattened arc
		const rx = (90 + r() * 380) * (0.35 + depth * 1.9) * near;
		const ry = rx * (0.10 + 0.22 * r()) * (0.4 + depth);
		const rot = (r() - 0.5) * 14;
		const t0 = Math.PI * (0.05 + r() * 0.5);
		const t1 = t0 + Math.PI * (0.35 + r() * 0.6);
		const flip = r() < 0.5 ? 1 : -1;
		const d = ellArc(cx, cy, rx, ry * flip, rot, t0 + Math.PI, t1 + Math.PI, 40);
		const w = 1.2 + depth * 8 * near;
		const blur = depth > 0.6 ? (depth > 0.82 ? 'b18' : 'b8') : depth > 0.3 ? 'b3' : 'b1';
		const lit = Math.min(0.85, 0.15 + 0.6 * Math.pow(Math.max(0, cx) / W, 0.7) * bright);
		s += `<path d="${d}" stroke="${C.VOID}" stroke-width="${f1(w * 3.2)}" fill="none" opacity="0.8" filter="url(#${blur})" transform="translate(0,${f1(w * 1.6)})"/>`;
		s += `<path d="${d}" stroke="${C.CLAY_BURR}" stroke-width="${f1(w)}" fill="none" stroke-linecap="round" opacity="${lit.toFixed(2)}" filter="url(#${blur})"/>`;
	}
	return `<g><defs><mask id="${mid}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect x="0" y="${yH - 40}" width="${W}" height="${H - yH + 40}" fill="url(#fadeTopG)"/></mask></defs><g mask="url(#${mid})">${s}</g></g>`;
};

// A flat strip lying on the ground: drawn, unlit, with a pale boiling contour.
// pts: [[x, y, h]] along its length, near->far; liftFrom: index where the contour starts fading.
const flatStrip = ({pts, seed, boil = 0, contourFade = null, day = [], contour = true}) => {
	const top = pts.map(([x, y, h]) => [x, y - h / 2]);
	const bot = pts.map(([x, y, h]) => [x, y + h / 2]);
	const poly = [...top, ...bot.slice().reverse()].map((p) => p.map(f1).join(',')).join(' ');
	const line = (arr) => 'M' + arr.map((p) => p.map(f1).join(',')).join(' L');
	const gid = id('cf');
	const x0 = pts[0][0];
	const x1 = pts[pts.length - 1][0];
	let grad = '';
	let stroke = C.LINE_CHALK;
	if (contourFade) {
		// contourFade = [xFull, xGone]
		const a = (contourFade[0] - x0) / (x1 - x0);
		const b = (contourFade[1] - x0) / (x1 - x0);
		grad = `<linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="${x0}" y1="0" x2="${x1}" y2="0">
      <stop offset="${Math.min(a, b).toFixed(3)}" stop-color="${C.LINE_CHALK}" stop-opacity="${a < b ? 0.85 : 0}"/>
      <stop offset="${Math.max(a, b).toFixed(3)}" stop-color="${C.LINE_CHALK}" stop-opacity="${a < b ? 0 : 0.85}"/></linearGradient>`;
		stroke = `url(#${gid})`;
	}
	const dayPolys = day
		.map(([i0, i1]) => {
			const t = top.slice(i0, i1 + 1);
			const b = bot.slice(i0, i1 + 1).reverse();
			return `<polygon points="${[...t, ...b].map((p) => p.map(f1).join(',')).join(' ')}" fill="${C.PAPER_SHADE}" opacity="0.55"/>`;
		})
		.join('');
	return `<g>
  <defs>${grad}</defs>
  <polygon points="${poly}" fill="${C.INK_NIGHT}"/>
  ${dayPolys}
  <polygon points="${poly}" fill="#000" filter="url(#inkStreak)" opacity="0.9"/>
  <path d="${line(top)}" stroke="${C.LAMP}" stroke-width="5" fill="none" opacity="0.32" filter="url(#b3)"/>
  <path d="${line(top)}" stroke="${C.LAMP_CORE}" stroke-width="1.3" fill="none" opacity="0.85"/>
  <g filter="url(#boil${boil})" opacity="${contour ? 1 : 0}">
    <path d="${line(top)}" stroke="${stroke}" stroke-width="2.1" fill="none" opacity="0.8" transform="translate(0,-2)"/>
    <path d="${line(bot)}" stroke="${stroke}" stroke-width="2.1" fill="none" opacity="0.8" transform="translate(0,1.5)"/>
  </g>
</g>`;
};

// Build a receding strip polyline: from (xA,yA,hA) near to (xB,yB,hB) far.
const recede = (xA, yA, hA, xB, yB, hB, n = 40, wob = 2, seed = 1) => {
	const r = rng(seed);
	const ph = r() * 6;
	const out = [];
	for (let i = 0; i <= n; i++) {
		const t = i / n;
		const e = Math.pow(t, 0.8);
		out.push([xA + (xB - xA) * e, yA + (yB - yA) * e + Math.sin(ph + t * 9) * wob * (1 - t), hA + (hB - hA) * e]);
	}
	return out;
};

// Ellipse arc points (great circle projection), rotated by deg.
const ellArc = (cx, cy, rx, ry, rot, t0, t1, n = 48) => {
	const c = Math.cos((rot * Math.PI) / 180);
	const s = Math.sin((rot * Math.PI) / 180);
	const pts = [];
	for (let i = 0; i <= n; i++) {
		const t = t0 + ((t1 - t0) * i) / n;
		const x = rx * Math.cos(t);
		const y = ry * Math.sin(t);
		pts.push([cx + x * c - y * s, cy + x * s + y * c]);
	}
	return 'M' + pts.map((p) => p.map(f1).join(',')).join(' L');
};

// The wound sphere. wound in 0..1; view: 'side' (eye level) or 'top' (overhead).
const sphere = ({cx, cy, R, seed, wound = 1, n = 22, ember = 0, emberRy = 0.06, emberRot = 0, view = 'side', crust = true, hollow = false}) => {
	const r = rng(seed);
	const clip = id('sc');
	const count = Math.max(1, Math.round(n * wound));
	let back = '';
	let front = '';
	for (let i = 0; i < count; i++) {
		const rot = r() * 180;
		const k = 0.12 + 0.88 * r();
		const layer = 0.84 + 0.16 * (i / Math.max(1, n - 1));
		const rx = R * layer;
		const ry = rx * k;
		const ink = r() < 0.56;
		const col = ink ? C.INK_NIGHT : C.PAPER_DAY;
		const sw = R * (0.22 + 0.08 * r()) * (0.55 + 0.45 * k);
		front += `<path d="${ellArc(cx, cy, rx, ry, rot, 0, Math.PI)}" stroke="${col}" stroke-width="${f1(sw)}" fill="none" opacity="${ink ? 1 : 0.92}"/>`;
		if (!ink) front += `<path d="${ellArc(cx, cy, rx, ry, rot, 0, Math.PI)}" stroke="#000" stroke-width="${f1(sw)}" fill="none" filter="url(#paperFibre)" opacity="0.35"/>`;
		if (wound < 1) back += `<path d="${ellArc(cx, cy, rx, ry, rot, Math.PI, 2 * Math.PI)}" stroke="${ink ? C.INK_NIGHT : C.PAPER_SHADE}" stroke-width="${f1(sw * 0.9)}" fill="none" opacity="0.55"/>`;
		if (crust && wound > 0.4 && r() < 0.7) {
			// pale clay crust caught along a seam
			front += `<path d="${ellArc(cx, cy, rx, ry, rot, 0.3, Math.PI - 0.3)}" stroke="${C.CLAY_BURR}" stroke-width="1.6" stroke-dasharray="1 5 2 9" fill="none" opacity="0.55" transform="translate(0,${f1(sw / 2)})"/>`;
		}
	}
	const base = wound >= 1 ? `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${C.PAPER_SHADE}"/>` : '';
	const term = view === 'top' ? 'termTop' : 'termR';
	const rim = view === 'top' ? [-80, 20] : [-60, 60];
	const rimPath = ellArc(cx, cy, R * 0.995, R * 0.995, 0, (rim[0] * Math.PI) / 180, (rim[1] * Math.PI) / 180);
	let emberSvg = '';
	if (ember > 0) {
		const ePath = view === 'top' ? ellArc(cx, cy, R * 0.99, R * 0.99, 0, 0, 2 * Math.PI, 96) : ellArc(cx, cy, R * 0.985, R * emberRy, emberRot, 0, Math.PI, 64);
		emberSvg = `<path d="${ePath}" stroke="${C.EMBER}" stroke-width="${f1(R * 0.09)}" fill="none" opacity="${(0.45 * ember).toFixed(2)}" filter="url(#b8)"/>
<path d="${ePath}" stroke="${C.EMBER}" stroke-width="${f1(Math.max(2, R * 0.022))}" fill="none" opacity="${ember.toFixed(2)}"/>
<path d="${ePath}" stroke="${C.LAMP_CORE}" stroke-width="${f1(Math.max(0.8, R * 0.008))}" fill="none" opacity="${(0.8 * ember).toFixed(2)}"/>`;
	}
	return `<g>
  <defs><clipPath id="${clip}"><circle cx="${cx}" cy="${cy}" r="${R * 1.02}"/></clipPath></defs>
  <g clip-path="url(#${clip})">
    ${base}${back}${front}
    <circle cx="${cx}" cy="${cy}" r="${R * 1.02}" fill="url(#${term})" opacity="${hollow ? 0.6 : 1}"/>
  </g>
  <path d="${rimPath}" stroke="${C.LAMP_CORE}" stroke-width="${f1(R * 0.02 + 1)}" fill="none" opacity="0.55" filter="url(#b1)"/>
  ${emberSvg}
</g>`;
};

// The rising part of the strip (lit, no contour).
const liftedStrip = ({d, width, op = 1}) => {
	const g = id('lg');
	return `<g opacity="${op}">
  <defs><linearGradient id="${g}" x1="1" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${C.PAPER_DAY}"/><stop offset="0.45" stop-color="${C.PAPER_SHADE}"/><stop offset="1" stop-color="${C.INK_NIGHT}"/></linearGradient></defs>
  <path d="${d}" stroke="${C.INK_NIGHT}" stroke-width="${width}" fill="none" stroke-linecap="butt"/>
  <path d="${d}" stroke="url(#${g})" stroke-width="${width * 0.55}" fill="none" opacity="0.55" transform="translate(${width * 0.18},${-width * 0.12})"/>
  <path d="${d}" stroke="${C.LAMP_CORE}" stroke-width="1.4" fill="none" opacity="0.7" transform="translate(${width * 0.45},${-width * 0.3})"/>
</g>`;
};

const softShadow = (cx, cy, rx, ry, rot, op) =>
	`<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(rx)}" ry="${f1(ry)}" transform="rotate(${rot} ${f1(cx)} ${f1(cy)})" fill="#000" opacity="${op}" filter="url(#b18)"/>`;

// ---------- overhead clay field with the impressed word ----------
// Measured (Amiri Regular, Chromium): at 300px, centred anchor, the sukūn ring
// centre sits at (-211.5, -280.5) from the anchor; ring Ø ≈ 52 px; word bbox centre (0, -98).
const OH = {font: 500};
OH.s = OH.font / 300;
OH.anchor = [960, 540 + 98 * OH.s];
OH.sukun = [OH.anchor[0] - 211.5 * OH.s, OH.anchor[1] - 280.5 * OH.s];
OH.R = 26 * OH.s; // sphere radius = sukūn ring radius
OH.damma = [OH.anchor[0] + 238 * OH.s, OH.anchor[1] - 298.5 * OH.s];

const clayField = ({seed, light = 1, ext = 0}) => {
	const fid = id('clay');
	const tid = id('word');
	return `
<defs>
  <filter id="${fid}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feColorMatrix in="SourceGraphic" type="luminanceToAlpha" result="txt"/>
    <feComponentTransfer in="txt" result="inv"><feFuncA type="table" tableValues="1 0"/></feComponentTransfer>
    <feGaussianBlur in="inv" stdDeviation="3.2" result="hb"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="4" seed="${seed}" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.6 0 0 0 0" result="na"/>
    <feComposite in="hb" in2="na" operator="arithmetic" k1="0" k2="1" k3="0.10" k4="0" result="height"/>
    <feDiffuseLighting in="height" surfaceScale="14" diffuseConstant="1.25" lighting-color="${C.CLAY}" result="lit">
      <feDistantLight azimuth="-30" elevation="24"/>
    </feDiffuseLighting>
    <feSpecularLighting in="height" surfaceScale="14" specularConstant="0.35" specularExponent="12" lighting-color="${C.LAMP}" result="spec">
      <feDistantLight azimuth="-30" elevation="24"/>
    </feSpecularLighting>
    <feComposite in="spec" in2="lit" operator="arithmetic" k1="0" k2="0.5" k3="1" k4="0" result="ls"/>
    <feFlood flood-color="#fff" result="pit"/>
    <feComposite in="pit" in2="txt" operator="in" result="pitIn"/>
    <feGaussianBlur in="pitIn" stdDeviation="2" result="pitB"/>
    <!-- darken the floor of the impressions: ls * (1 - 0.42 * mask) -->
    <feComposite in="pitB" in2="ls" operator="arithmetic" k1="-0.42" k2="0" k3="1" k4="0"/>
  </filter>
  <linearGradient id="${tid}" x1="1" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.62"/>
  </linearGradient>
</defs>
<g filter="url(#${fid})">
  <rect x="${-ext}" y="${-ext}" width="${W + 2 * ext}" height="${H + 2 * ext}" fill="#000"/>
  <text x="${OH.anchor[0]}" y="${OH.anchor[1]}" font-family="Amiri" font-size="${OH.font}" fill="#fff" text-anchor="middle" direction="rtl">كُوِّرَت</text>
</g>
<rect x="${-ext}" y="${-ext}" width="${W + 2 * ext}" height="${H + 2 * ext}" fill="url(#${tid})"/>
<rect x="${-ext}" y="${-ext}" width="${W + 2 * ext}" height="${H + 2 * ext}" fill="${C.VOID}" opacity="${(1 - light).toFixed(2)}"/>`;
};

// faint dust-drawn trail: from beyond the frame, over the damma, to the sukūn
const trail = (op = 0.22) => {
	const [dx, dy] = OH.damma;
	const [sx, sy] = OH.sukun;
	const d = `M${W + 40},${dy - 70} C${W - 220},${dy - 60} ${dx + 180},${dy - 20} ${dx},${dy - 6} S${dx - 330},${dy + 32} ${(dx + sx) / 2},${sy + 8} S${sx + 120},${sy + 2} ${sx + OH.R * 1.1},${sy}`;
	return `<path d="${d}" stroke="${C.CLAY_BURR}" stroke-width="26" fill="none" opacity="${op * 0.5}" filter="url(#b8)"/>
<path d="${d}" stroke="${C.PAPER_DAY}" stroke-width="2" stroke-dasharray="2 7 1 11" fill="none" opacity="${op}"/>`;
};

// ---------- panels ----------
const panels = [];
const panel = (o) => panels.push(o);

const SH_B0 = {yR: 470, yL: 560, thick: 120};

panel({
	n: 1, f: 0, beat: 'B0', title: 'The Line — before',
	note: 'Warm near-black, never pure black. One horizontal lamp shaft from screen-right. Dust hangs almost still. Nothing has a shape yet.',
	svg: () => [voidBg(), ground({yH: 300, seed: 3, slivers: 5, bright: 0.25}), shaft({...SH_B0, op: 0.45}), dust({n: 700, seed: 10, sh: SH_B0})].join(''),
});

panel({
	n: 2, f: 40, beat: 'B0', title: 'The Line — a hairline',
	note: 'The back-lit deckle edge of the strip, seen edge-on from 135 mm: a single line of warm light across two thirds of the frame. The first form is one-dimensional.',
	svg: () => {
		const pts = recede(330, 640, 3.2, 1750, 600, 1.2, 40, 1.5, 4);
		return [voidBg(), ground({yH: 300, seed: 3, slivers: 5, bright: 0.3}), shaft({...SH_B0, op: 0.55}), flatStrip({pts, seed: 4, contour: false}), dust({n: 750, seed: 11, sh: SH_B0})].join('');
	},
});

const SH_B1 = {yR: 430, yL: 520, thick: 130};
panel({
	n: 3, f: 72, beat: 'B1', title: 'The Terrain — the line opens into a plane',
	note: 'Truck right→left, rising; 135→85 mm. The line becomes a flat painted strip with a pale chalk contour that boils on twos — drawn, not lit. Curved slivers of light in the ground: impressed letters no one can read yet.',
	svg: () => {
		const pts = recede(-40, 700, 46, 1980, 560, 7, 50, 3, 5);
		return [voidBg(), ground({yH: 330, seed: 5, slivers: 12, bright: 0.6}), shaft({...SH_B1, op: 0.7}), flatStrip({pts, seed: 5, boil: 1, day: [[18, 24], [36, 41]]}), dust({n: 800, seed: 12, sh: SH_B1})].join('');
	},
});

panel({
	n: 4, f: 100, beat: 'B1', title: 'The Terrain — the tip breathes',
	note: 'The camera arrives at the end of the strip, under empty darkness where the sphere will be. The tip lifts 0.05 r for four frames and settles: the first sign of will.',
	svg: () => {
		const pts = recede(700, 742, 40, 1990, 640, 9, 46, 2, 6);
		const tip = `<path d="M700,722 q-28,-6 -46,-26" stroke="${C.INK_NIGHT}" stroke-width="16" fill="none"/><path d="M700,722 q-28,-6 -46,-26" stroke="${C.LINE_CHALK}" stroke-width="2" fill="none" opacity="0.8" filter="url(#boil2)" transform="translate(0,-8)"/>`;
		return [voidBg(), ground({yH: 360, seed: 6, slivers: 13, bright: 0.65}), shaft({...SH_B1, op: 0.75}), softShadow(780, 765, 120, 10, 0, 0.5), flatStrip({pts, seed: 6, boil: 2, day: [[20, 27]]}), tip, dust({n: 850, seed: 13, sh: SH_B1})].join('');
	},
});

const SH_B2 = {yR: 380, yL: 500, thick: 150};
panel({
	n: 5, f: 114, beat: 'B2', title: 'Peel-off — the drawing becomes a body',
	note: 'Kasra: the break from the ground. Where the strip lifts, its chalk contour dissolves and light takes over — terminator, thickness, a cast shadow. Line = idea; light = being.',
	svg: () => {
		const pts = recede(860, 760, 40, 1990, 650, 9, 46, 2, 7);
		const lift = `M860,742 C820,740 790,700 790,640 C790,590 820,560 860,548`;
		return [voidBg(), ground({yH: 380, seed: 7, slivers: 13, bright: 0.7}), shaft({...SH_B2, op: 0.85}), softShadow(700, 780, 150, 14, -4, 0.55), flatStrip({pts, seed: 7, boil: 0, contourFade: [1060, 880], day: [[22, 28]]}), liftedStrip({d: lift, width: 40}), dust({n: 900, seed: 14, sh: SH_B2})].join('');
	},
});

panel({
	n: 6, f: 150, beat: 'B2', title: 'The First Turn — a ring around nothing',
	note: 'The first wrap closes. Through the ring: darkness. The strip winds around an absence. The lens widens (85→50 mm) as the camera arcs left — depth itself begins to form.',
	svg: () => {
		const cx = 900, cy = 470, R = 175;
		const pts = recede(1010, 800, 46, 1990, 690, 10, 46, 2, 8);
		const ring = `<path d="${ellArc(cx, cy, R, R * 0.42, -18, Math.PI, 2 * Math.PI)}" stroke="${C.PAPER_SHADE}" stroke-width="40" fill="none" opacity="0.6"/>
<path d="${ellArc(cx, cy, R, R * 0.42, -18, 0, Math.PI)}" stroke="${C.INK_NIGHT}" stroke-width="44" fill="none"/>
<path d="${ellArc(cx, cy, R, R * 0.42, -18, 0, Math.PI)}" stroke="${C.LAMP_CORE}" stroke-width="1.5" fill="none" opacity="0.6" transform="translate(4,-20)"/>
<path d="${ellArc(cx, cy, R * 0.96, R * 0.9, 62, 0.2, 1.3)}" stroke="${C.PAPER_DAY}" stroke-width="38" fill="none" opacity="0.9"/>
<circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#termR)" opacity="0.55"/>`;
		const lift = `M1010,780 C960,775 930,720 960,640 C980,600 1010,560 1040,540`;
		return [voidBg(), ground({yH: 520, seed: 8, slivers: 14, bright: 0.7, near: 1.2}), shaft({...SH_B2, op: 0.9}), softShadow(760, 820, 230, 22, -4, 0.55), flatStrip({pts, seed: 8, boil: 1, contourFade: [1200, 1030], day: [[16, 23]]}), liftedStrip({d: lift, width: 42}), ring, dust({n: 950, seed: 15, sh: SH_B2, converge: {cx, cy, amount: 0.12}})].join('');
	},
});

const SH_B3 = {yR: 340, yL: 470, thick: 170};
panel({
	n: 7, f: 190, beat: 'B3', title: 'The Gathering — night wound over day',
	note: 'Shadda: tightening, doubling. The sphere tumbles in an invisible hand; ink and paper stretches criss-cross. Dust is drawn into the seams. The ground below pulses warm/dark as day and night faces pass the light — days passing on the land.',
	svg: () => {
		const cx = 900, cy = 450, R = 190;
		const pts = recede(1080, 830, 48, 1990, 720, 11, 46, 1.5, 9);
		const lift = `M1080,812 C1040,800 1050,720 1065,640 C1075,590 1080,560 1078,540`;
		const pulse = `<ellipse cx="${cx + 40}" cy="840" rx="420" ry="60" fill="${C.LAMP}" opacity="0.16" filter="url(#b40)"/>`;
		return [voidBg(), ground({yH: 560, seed: 9, slivers: 15, bright: 0.8, near: 1.4}), pulse, shaft({...SH_B3, op: 1}), softShadow(720, 850, 260, 26, -4, 0.55), flatStrip({pts, seed: 9, boil: 2, contourFade: [1260, 1100], day: [[10, 16], [28, 33]]}), liftedStrip({d: lift, width: 44}), sphere({cx, cy, R, seed: 21, wound: 0.5}), dust({n: 1100, seed: 16, sh: SH_B3, converge: {cx, cy, amount: 0.45}})].join('');
	},
});

panel({
	n: 8, f: 228, beat: 'B3', title: 'The Tuck — the verb completes',
	note: 'The last length whips in from the right and tucks. Fatha: an opening — a hairline of ember appears along the closing seam. Nothing 2D remains on the ground except the trail it dragged.',
	svg: () => {
		const cx = 920, cy = 440, R = 200;
		const trailG = `<path d="M1990,720 C1700,740 1300,790 1080,830" stroke="${C.CLAY_BURR}" stroke-width="30" fill="none" opacity="0.10" filter="url(#b8)"/>`;
		return [voidBg(), ground({yH: 580, seed: 10, slivers: 16, bright: 0.85, near: 1.5}), shaft({...SH_B3, op: 1}), softShadow(700, 860, 270, 26, -4, 0.6), trailG, sphere({cx, cy, R, seed: 22, wound: 1, ember: 0.7, emberRy: 0.55, emberRot: -24}), dust({n: 900, seed: 17, sh: SH_B3, converge: {cx, cy, amount: 0.3}})].join('');
	},
});

panel({
	n: 9, f: 250, beat: 'B4', title: 'Sukūn — stillness',
	note: 'The spin has settled; the ember seam has levelled into a horizon across the sphere — a line of light, rhyming with the hairline of B0. Dust frozen. Only the flame-flicker and the ember breathing remain. The held breath of «عندما».',
	svg: () => {
		const cx = 920, cy = 440, R = 210;
		return [voidBg(), ground({yH: 600, seed: 11, slivers: 16, bright: 0.85, near: 1.6}), shaft({...SH_B3, op: 0.95}), softShadow(690, 870, 280, 26, -4, 0.6), sphere({cx, cy, R, seed: 22, wound: 1, ember: 1, emberRy: 0.07, emberRot: 0}), dust({n: 800, seed: 18, sh: SH_B3, frozen: true})].join('');
	},
});

panel({
	n: 10, f: 288, beat: 'B5', title: 'The Ascent — the land becomes letters',
	note: 'The camera cranes up and back. The ravines resolve into impressed strokes; the horizon of ember across the sphere opens into an ellipse. A line seen from the side is a circle seen from above.',
	svg: () => {
		const sx = OH.sukun[0], sy = OH.sukun[1];
		// affine "perspective": foreshorten vertically about the sukūn, lean a little
		const m = `matrix(1.05,0,-0.22,0.52,${f1(-0.05 * sx + 0.22 * sy + 40)},${f1(0.48 * sy + 300)})`;
		const psx = 1.05 * sx - 0.22 * sy + (-0.05 * sx + 0.22 * sy + 40);
		const psy = 0.52 * sy + (0.48 * sy + 300);
		const R = OH.R * 1.9;
		return [voidBg(), `<g transform="${m}">${clayField({seed: 31, light: 0.9, ext: 900})}${trail(0.16)}</g>`, `<rect width="${W}" height="260" fill="${C.VOID}" opacity="0.85" filter="url(#b40)"/>`, softShadow(psx - 150, psy + 70, 170, 30, -12, 0.55), sphere({cx: psx, cy: psy - R * 0.9, R, seed: 22, wound: 1, ember: 1, emberRy: 0.55, emberRot: 0}), shaft({yR: 300, yL: 420, thick: 160, op: 0.5})].join('');
	},
});

panel({
	n: 11, f: 312, beat: 'B5', title: 'The Word — كُوِّرَتْ',
	note: 'Overhead, locked. The terrain was a word pressed into clay; the sphere sits exactly where the sukūn belongs. Its ember seam is now a ring — the sukūn\'s own shape. The trail of the journey runs over the vowels (ḥarakāt, "movements") from the ḍamma to the stillness. The shadow falls left, into the unwritten.',
	svg: () => {
		const [sx, sy] = OH.sukun;
		const R = OH.R;
		return [clayField({seed: 31, light: 1}), trail(0.24), softShadow(sx - 4.0 * R, sy + 2.3 * R, 4.2 * R, 1.05 * R, -30, 0.6), sphere({cx: sx, cy: sy, R, seed: 22, wound: 1, ember: 1, view: 'top'})].join('');
	},
});

panel({
	n: 12, f: 333, beat: 'B5', title: 'Dim — the ring of stillness is last',
	note: 'The lamp fades; clay and word sink back into the void. The ember ring — the sukūn — is the last light, and it goes out on the final frame. Unresolved: waiting for the next line.',
	svg: () => {
		const [sx, sy] = OH.sukun;
		const R = OH.R;
		return [clayField({seed: 31, light: 0.05}), `<circle cx="${sx}" cy="${sy}" r="${R}" fill="${C.VOID}" opacity="0.9"/>`, sphere({cx: sx, cy: sy, R, seed: 22, wound: 1, ember: 0.85, view: 'top', hollow: true}).replace(/<circle cx="[^"]+" cy="[^"]+" r="[^"]+" fill="url\(#termTop\)"[^>]*>/, `<circle cx="${sx}" cy="${sy}" r="${R * 1.02}" fill="${C.VOID}" opacity="0.88"/>`)].join('');
	},
});

// ---------- writers ----------
const frameTime = (f) => (f / TL.fps).toFixed(2) + ' s';
const panelSvg = (p) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs(p.n * 7, p.n >= 10)}<rect width="${W}" height="${H}" fill="${C.VOID}"/>${p.svg()}${vignette()}${grain()}</svg>`;

const harakaOf = (beat) => TL.beats.find((b) => b.id === beat);

const contactHtml = (imgs) => `<!doctype html><html><head><meta charset="utf-8"><style>
${fontFace}
body{margin:0;background:${C.VOID};color:${C.PAPER_DAY};font-family:Georgia,'Times New Roman',serif;width:2400px}
header{padding:40px 48px 18px;display:flex;justify-content:space-between;align-items:flex-end;border-bottom:1px solid #2a211a}
h1{font-weight:400;font-size:34px;margin:0;letter-spacing:.04em}
.ar{font-family:Amiri;font-size:54px;direction:rtl;color:${C.LAMP_CORE}}
.sub{font-size:16px;color:${C.CLAY_BURR};margin-top:8px;letter-spacing:.06em}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:26px 22px;padding:30px 48px 48px}
.cell img{width:100%;display:block;border:1px solid #2a211a}
.meta{display:flex;justify-content:space-between;font-size:15px;margin-top:9px;color:${C.LAMP}}
.t{font-size:17px;margin-top:4px;color:${C.PAPER_DAY}}
.n{font-size:13.5px;line-height:1.4;margin-top:5px;color:#a8977a}
.bar{display:flex;margin:0 48px;height:30px;border:1px solid #2a211a}
.bar div{display:flex;align-items:center;justify-content:center;font-size:13px;color:${C.PAPER_DAY};border-right:1px solid #2a211a}
</style></head><body>
<header><div><h1>SAFAR AL-TAKWEEN — Experiment 01 · Storyboard</h1><div class="sub">ONE CONTINUOUS SHOT · 1920×1080 · 24 FPS · 336 FRAMES (14.0 s) · TONAL SKETCHES, NOT FINAL ART</div></div><div class="ar">عندَما كُوِّرَتْ</div></header>
<div style="height:18px"></div>
<div class="bar">${TL.beats.map((b) => `<div style="width:${((b.end - b.start + 1) / TL.durationInFrames) * 100}%;background:${b.id === 'B4' ? '#2a1a10' : 'transparent'}">${b.id} ${b.name} · ${b.haraka}</div>`).join('')}</div>
<div class="grid">${panels
	.map(
		(p, i) => `<div class="cell"><img src="${imgs[i]}"><div class="meta"><span>P${String(p.n).padStart(2, '0')} · ${p.beat}</span><span>f${p.f} · ${frameTime(p.f)}</span></div><div class="t">${p.title}</div><div class="n">${p.note}</div></div>`,
	)
	.join('')}</div></body></html>`;

const paletteHtml = () => {
	const tokens = Object.entries(C).filter(([k, v]) => typeof v === 'string' && v.startsWith('#'));
	return `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:${C.VOID};font-family:Georgia,serif;color:${C.PAPER_DAY};width:1800px}
.row{display:flex;gap:14px;padding:40px}.s{width:130px}.c{height:130px;border:1px solid #2a211a}.k{font-size:14px;margin-top:8px}.h{font-size:13px;color:${C.CLAY_BURR}}
h1{font-weight:400;font-size:26px;padding:36px 40px 0;margin:0}p{padding:0 40px;color:#a8977a;font-size:15px;margin:8px 0 0}</style></head><body>
<h1>Ṭīn wa Qirṭās — palette</h1><p>No pure black, no pure white. EMBER is the only saturated colour; INK_NIGHT the only cool one.</p>
<div class="row">${tokens.map(([k, v]) => `<div class="s"><div class="c" style="background:${v}"></div><div class="k">${k}</div><div class="h">${v}</div></div>`).join('')}</div></body></html>`;
};

const sukunHtml = () => `<!doctype html><html><head><meta charset="utf-8"><style>${fontFace}
body{margin:0;background:${C.VOID};color:${C.PAPER_DAY};font-family:Georgia,serif;width:1800px}
h1{font-weight:400;font-size:26px;padding:34px 40px 0;margin:0}p{padding:0 40px;color:#a8977a;font-size:16px;line-height:1.45;margin:10px 0}
.row{display:flex;gap:40px;padding:20px 40px 40px}.box{flex:1;border:1px solid #2a211a;padding:10px 20px;position:relative}
.w{font-family:Amiri;font-size:200px;direction:rtl;text-align:center;line-height:1.35;padding-top:70px;color:${C.PAPER_DAY}}
.w .s{color:${C.EMBER}}
.cap{font-size:15px;color:${C.LAMP};display:block;padding-top:6px}</style></head><body>
<h1>Typography check — the sukūn is a ring, not a dot</h1>
<p>The sukūn (ـْ, “stillness”) on the final tāʾ is drawn as a <b>hollow ring</b> in Amiri. A solid disc in its place would read as a third dot over the tāʾ’s two dots — ت becomes ث and the word misreads as «كوّرث». The sphere therefore must resolve, from above, into a <b>ring of light</b>: its ember seam settles onto the equator during B4, so it is a line from the side and a ring from overhead.</p>
<div class="row">
 <div class="box"><div class="cap">Amiri Regular (OFL), prototype choice. The sukūn is the hollow ring above the final letter (far left).</div><div class="w">كُوِّرَتْ</div></div>
 <div class="box"><div class="cap">What a solid sphere would read as — WRONG (three dots: ث)</div><div class="w">كُوِّرَث</div></div>
</div>
<p>Measured at 300 px: word incl. diacritics 660×492 px; sukūn ring ≈ 49×55 px. With the ring’s outer diameter = 2r, the word is ≈ 25.4r × 18.9r and one em ≈ 11.5r (see spec/world.json).</p>
</body></html>`;

// ---------- timing score (static image: one series per small multiple, shared x) ----------
const monotone = (keys) => {
	const xs = keys.map((k) => k[0]);
	const ys = keys.map((k) => k[1]);
	const n = xs.length;
	const d = [];
	const m = [];
	for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
	m[0] = d[0];
	m[n - 1] = d[n - 2];
	// Fritsch–Carlson / Brodlie tangents: monotone, no overshoot
	for (let i = 1; i < n - 1; i++) {
		if (d[i - 1] * d[i] <= 0) m[i] = 0;
		else m[i] = (3 * (xs[i + 1] - xs[i - 1])) / ((2 * xs[i + 1] - xs[i] - xs[i - 1]) / d[i - 1] + (xs[i + 1] + xs[i] - 2 * xs[i - 1]) / d[i]);
	}
	return (x) => {
		if (x <= xs[0]) return ys[0];
		if (x >= xs[n - 1]) return ys[n - 1];
		let i = 0;
		while (x > xs[i + 1]) i++;
		const h = xs[i + 1] - xs[i];
		const t = (x - xs[i]) / h;
		const t2 = t * t;
		const t3 = t2 * t;
		return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
	};
};

const scoreHtml = () => {
	const CAM = JSON.parse(fs.readFileSync(path.join(EXP, 'spec/camera.json'), 'utf8'));
	const SW = 2400;
	const L = 150;
	const Rr = 60;
	const PW = SW - L - Rr;
	const X = (f) => L + (f / (TL.durationInFrames - 1)) * PW;
	const INK = C.PAPER_DAY;
	const MUTED = '#a8977a';
	const GRID = '#2a211a';
	const wind = monotone(TL.curves.wind.keys);
	// Monotone, except the dim, which is inCubic as the spec says (same as timeline_math.py and curves.ts).
	const lampBase = monotone(TL.curves.lamp.keys);
	const lk = TL.curves.lamp.keys;
	const [la, lb] = [lk[lk.length - 2], lk[lk.length - 1]];
	const lamp = (f) => (TL.curves.lamp.easeOnDim === 'inCubic' && f > la[0] ? la[1] + (lb[1] - la[1]) * Math.min(1, (f - la[0]) / (lb[0] - la[0])) ** 3 : lampBase(f));
	const em = TL.curves.ember;
	const ember = (f) => {
		if (f < em.rampIn[0]) return 0;
		let v = f < em.rampIn[1] ? (f - em.rampIn[0]) / (em.rampIn[1] - em.rampIn[0]) : 1 + em.breath.amplitude * Math.sin((2 * Math.PI * (f - em.breath.startFrame)) / em.breath.periodFrames);
		if (f >= em.fadeOut[0]) v *= 1 - (f - em.fadeOut[0]) / (em.fadeOut[1] - em.fadeOut[0]);
		return Math.max(0, v);
	};
	const k = CAM.keys;
	const lens = (f) => {
		for (let i = 0; i < k.length - 1; i++) {
			if (f <= k[i + 1].frame) {
				const t = (f - k[i].frame) / (k[i + 1].frame - k[i].frame);
				const e = t * t * (3 - 2 * t);
				return k[i].lensMm + (k[i + 1].lensMm - k[i].lensMm) * e;
			}
		}
		return k[k.length - 1].lensMm;
	};
	const panelsDef = [
		{title: 'Wound fraction w(f) — sampled on twos (stop-motion steps)', fn: (f) => wind(Math.floor(f / 2) * 2), min: 0, max: 1, ticks: [0, 0.5, 1], fmt: (v) => v.toFixed(1), step: true},
		{title: 'Lamp intensity I(f) — before flicker (±4%, on twos)', fn: lamp, min: 0, max: 1, ticks: [0, 0.5, 1], fmt: (v) => v.toFixed(1)},
		{title: 'Ember seam emission E(f) — independent of the lamp dim', fn: ember, min: 0, max: 1.1, ticks: [0, 0.5, 1], fmt: (v) => v.toFixed(1)},
		{title: 'Lens focal length (mm) — long and flat → wide and deep: space forms with the sphere', fn: lens, min: 20, max: 140, ticks: [35, 85, 135], fmt: (v) => v.toFixed(0)},
	];
	const PH = 150;
	const GAP = 70;
	const top0 = 250;
	let svg = '';
	// beat band
	for (const b of TL.beats) {
		const x0 = X(b.start);
		const x1 = X(b.end + 1);
		svg += `<rect x="${f1(x0)}" y="120" width="${f1(x1 - x0 - 2)}" height="78" fill="${b.id === 'B4' ? '#24170e' : '#16110d'}" stroke="${GRID}"/>
<text x="${f1(x0 + 12)}" y="148" fill="${INK}" font-size="19">${b.id} · ${b.name}</text>
<text x="${f1(x0 + 12)}" y="172" fill="${C.LAMP}" font-size="15">${b.haraka}</text>
<text x="${f1(x0 + 12)}" y="191" fill="${MUTED}" font-size="13">${b.dimension} · f${b.start}–${b.end}</text>`;
	}
	// events (thin neutral rules across all panels)
	const ev = [
		[TL.events.peelOff[0], 'peel-off'],
		[TL.events.firstRingClosed, 'first ring'],
		[TL.events.tuck, 'tuck'],
		[TL.events.seamSettle[1], 'still'],
		[TL.events.crane[0], 'crane'],
		[TL.events.hold[0], 'hold'],
		[TL.events.lampDim[0], 'dim'],
	];
	const bottom = top0 + panelsDef.length * (PH + GAP) - GAP;
	for (const [f, name] of ev) svg += `<line x1="${f1(X(f))}" y1="215" x2="${f1(X(f))}" y2="${bottom}" stroke="#3a2d22" stroke-width="1" stroke-dasharray="3 4"/><text x="${f1(X(f) + 4)}" y="230" fill="${MUTED}" font-size="13">${name} f${f}</text>`;
	panelsDef.forEach((pd, i) => {
		const y0 = top0 + i * (PH + GAP);
		const Y = (v) => y0 + PH - ((v - pd.min) / (pd.max - pd.min)) * PH;
		svg += `<text x="${L}" y="${y0 - 14}" fill="${INK}" font-size="17">${pd.title}</text>`;
		for (const t of pd.ticks) svg += `<line x1="${L}" x2="${L + PW}" y1="${f1(Y(t))}" y2="${f1(Y(t))}" stroke="${GRID}"/><text x="${L - 12}" y="${f1(Y(t) + 5)}" fill="${MUTED}" font-size="13" text-anchor="end">${pd.fmt(t)}</text>`;
		let d = '';
		for (let f = 0; f < TL.durationInFrames; f++) {
			const v = pd.fn(f);
			d += (f === 0 ? 'M' : 'L') + f1(X(f)) + ',' + f1(Y(v));
			if (pd.step) d += 'L' + f1(X(f + 1)) + ',' + f1(Y(v));
		}
		svg += `<path d="${d}" stroke="${C.LAMP}" stroke-width="2" fill="none" stroke-linejoin="round"/>`;
	});
	// shared x axis (seconds)
	for (let sec = 0; sec <= 14; sec++) {
		const x = X(Math.min(TL.durationInFrames - 1, sec * TL.fps));
		svg += `<line x1="${f1(x)}" x2="${f1(x)}" y1="${bottom + 6}" y2="${bottom + 14}" stroke="${MUTED}"/><text x="${f1(x)}" y="${bottom + 34}" fill="${MUTED}" font-size="13" text-anchor="middle">${sec}s</text>`;
	}
	const totalH = bottom + 70;
	return `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:${C.VOID}">
<svg xmlns="http://www.w3.org/2000/svg" width="${SW}" height="${totalH}" font-family="Georgia, serif">
<text x="${L}" y="60" fill="${INK}" font-size="30">Timing score — Experiment 01 «عندما كُوِّرَتْ»</text>
<text x="${L}" y="92" fill="${MUTED}" font-size="16">Drawn from spec/timeline.json and spec/camera.json (single source of truth). 24 fps, frames 0–335. Each panel has its own y-scale; all share the time axis.</text>
${svg}</svg></body></html>`;
};

// ---------- pipeline / layer diagram ----------
const pipelineHtml = () => {
	const box = (x, y, w, h, title, lines, accent) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#16110d" stroke="${accent || '#3a2d22'}" stroke-width="${accent ? 2 : 1}"/>
<text x="${x + 20}" y="${y + 34}" fill="${C.PAPER_DAY}" font-size="21">${title}</text>
${lines.map((l, i) => `<text x="${x + 20}" y="${y + 64 + i * 25}" fill="#a8977a" font-size="15.5">${l}</text>`).join('')}`;
	const arrow = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.CLAY_BURR}" stroke-width="2" marker-end="url(#ah)"/>`;
	const body = [
		box(40, 120, 470, 250, '1 · Reference & scans (physical)', ['Half-day shoot: real kozo strip wound', 'under one tungsten lamp at 14°', 'Scans: strip faces, deckle edges, clay,', 'pressed calligraphy, dust macro, grain', '→ assets/scans/ (outside git if large)']),
		box(40, 410, 470, 210, '2 · Shared spec (JSON)', ['spec/timeline.json  — beats, events, curves', 'spec/camera.json    — keys, lenses, crane', 'spec/world.json     — geometry, word, lamp', 'spec/palette.json · spec/passes.json']),
		box(590, 120, 600, 500, '3 · Blender — 3D, light, matter', ['build_scene.py   builds the .blend from spec', 'strip_math.py    W(s), T(u), L(f), R(f)', 'bake_strip.py    → cache/strip.pc2 (Mesh Cache)', 'bake_dust.py     → cache/dust.pc2', 'word_heightmap   ← Chromium-shaped Arabic', '                   (Blender text cannot shape)', 'Cycles: GI bounce, volume shaft, DOF,', '  paper translucency, light groups, AOV', 'export_contour.py → contour_####.json', 'render: frames 0–335 (only when approved)', 'EXR master + PNG passes'], C.LAMP),
		box(1270, 120, 520, 500, '4 · Handoff (per frame)', ['world_####.png      RGBA, film transparent', 'volume_####.png     shaft scatter (screen)', 'ember_####.png      LG_ember (add + halation)', 'matte_####.png      AOV flat = 1 − lift', 'mist_####.png       optional depth trims', 'contour_####.json   edge polylines + alpha', '', 'AgX view, 8-bit sRGB PNG for Remotion;', 'half-float DWAA EXR master kept outside git']),
		box(1870, 120, 490, 500, '5 · Remotion — 2D, assembly', ['0  VoidPlate (painted, 2D)', '1  world', '2  volume (screen)', '3  ember + halation (add)', '4  Contour — SVG chalk line, boil', '    on twos, masked by matte', '5  Grain (on twos)', '6  Vignette', '', 'Studio + review stills only;', 'no film render before approval'], C.LAMP),
		arrow(510, 245, 588, 245),
		arrow(510, 515, 588, 515),
		arrow(1190, 370, 1268, 370),
		arrow(1790, 370, 1868, 370),
		`<path d="M275,620 L275,680 L2115,680 L2115,622" stroke="${C.CLAY_BURR}" stroke-width="1.5" fill="none" stroke-dasharray="5 5" marker-end="url(#ah)"/><text x="1000" y="705" fill="#a8977a" font-size="15.5">Remotion reads the same timeline.json for 2D timing (contour boil, grain cadence, halation)</text>`,
	].join('');
	return `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:${C.VOID}">
<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="740" font-family="Georgia, serif">
<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${C.CLAY_BURR}"/></marker></defs>
<text x="40" y="60" fill="${C.PAPER_DAY}" font-size="30">Pipeline — 3D is rendered by Blender, 2D is drawn by Remotion</text>
<text x="40" y="92" fill="#a8977a" font-size="16">The lift-off from drawing to body is also the handover between the two engines: the chalk contour lives only in Remotion, the light only in Blender.</text>
${body}</svg></body></html>`;
};

(async () => {
	const browser = await chromium.launch();
	const page = await browser.newPage({viewport: {width: W, height: H}, deviceScaleFactor: 1});
	const outPanels = path.join(SB, 'panels');
	fs.mkdirSync(outPanels, {recursive: true});
	const imgs = [];
	for (const p of panels) {
		const name = `P${String(p.n).padStart(2, '0')}_f${String(p.f).padStart(3, '0')}`;
		const svg = panelSvg(p);
		fs.writeFileSync(path.join(outPanels, name + '.svg'), svg);
		await page.setContent(`<html><body style="margin:0;background:${C.VOID}">${svg}</body></html>`);
		await page.evaluate(() => document.fonts.ready);
		const file = path.join(outPanels, name + '.jpg');
		await page.screenshot({path: file, type: 'jpeg', quality: 86, clip: {x: 0, y: 0, width: W, height: H}});
		imgs.push('data:image/jpeg;base64,' + fs.readFileSync(file).toString('base64'));
		console.log('panel', name);
	}
	// Panel index shared with the Remotion animatic (single source for frames, titles, notes).
	const index = panels.map((p) => ({
		n: p.n,
		id: `P${String(p.n).padStart(2, '0')}`,
		frame: p.f,
		beat: p.beat,
		title: p.title,
		note: p.note,
		image: `panels/P${String(p.n).padStart(2, '0')}_f${String(p.f).padStart(3, '0')}.jpg`,
	}));
	fs.writeFileSync(path.join(SB, 'panels.json'), JSON.stringify({$comment: 'Generated by tools/build-storyboard.js. Do not edit by hand.', panels: index}, null, 2) + '\n');
	const sheet = await browser.newPage({viewport: {width: 2400, height: 800}, deviceScaleFactor: 1});
	await sheet.setContent(contactHtml(imgs));
	await sheet.waitForLoadState('load');
	await sheet.evaluate(() => document.fonts.ready);
	await sheet.screenshot({path: path.join(SB, 'contact-sheet.jpg'), type: 'jpeg', quality: 85, fullPage: true});
	const pal = await browser.newPage({viewport: {width: 1800, height: 400}});
	await pal.setContent(paletteHtml());
	await pal.screenshot({path: path.join(SB, 'palette.jpg'), type: 'jpeg', quality: 90, fullPage: true});
	const typ = await browser.newPage({viewport: {width: 1800, height: 600}});
	await typ.setContent(sukunHtml());
	await typ.evaluate(() => document.fonts.ready);
	await typ.screenshot({path: path.join(SB, 'typography', 'sukun-check.jpg'), type: 'jpeg', quality: 88, fullPage: true});
	fs.mkdirSync(path.join(SB, 'diagrams'), {recursive: true});
	const sc = await browser.newPage({viewport: {width: 2400, height: 400}});
	await sc.setContent(scoreHtml());
	await sc.screenshot({path: path.join(SB, 'diagrams', 'timing-score.jpg'), type: 'jpeg', quality: 90, fullPage: true});
	const pl = await browser.newPage({viewport: {width: 2400, height: 740}});
	await pl.setContent(pipelineHtml());
	await pl.screenshot({path: path.join(SB, 'diagrams', 'pipeline.jpg'), type: 'jpeg', quality: 90, fullPage: true});
	await browser.close();
	console.log('done');
})();
