// Curve helpers. They must match storyboard/tools/build-storyboard.js, which draws the timing score.

/** Monotone cubic (Fritsch–Carlson / Brodlie tangents): no overshoot between keys. */
export const monotone = (keys: [number, number][]) => {
	const xs = keys.map((k) => k[0]);
	const ys = keys.map((k) => k[1]);
	const n = xs.length;
	const d: number[] = [];
	const m: number[] = new Array(n).fill(0);
	for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
	m[0] = d[0];
	m[n - 1] = d[n - 2];
	for (let i = 1; i < n - 1; i++) {
		m[i] =
			d[i - 1] * d[i] <= 0
				? 0
				: (3 * (xs[i + 1] - xs[i - 1])) / ((2 * xs[i + 1] - xs[i] - xs[i - 1]) / d[i - 1] + (xs[i + 1] + xs[i] - 2 * xs[i - 1]) / d[i]);
	}
	return (x: number) => {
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

/** Stop-motion cadence: hold every pose for two frames. */
export const onTwos = (f: number) => Math.floor(f / 2) * 2;

export const smoothstep = (t: number) => {
	const c = Math.min(1, Math.max(0, t));
	return c * c * (3 - 2 * c);
};

/**
 * Lamp multiplier before flicker: monotone cubic, except the last segment (the dim),
 * which is inCubic when the spec says `easeOnDim: "inCubic"`. Same as blender/scripts/timeline_math.py.
 */
export const lampCurve = (keys: [number, number][], easeOnDim?: string) => {
	const base = monotone(keys);
	const a = keys[keys.length - 2];
	const b = keys[keys.length - 1];
	return (f: number) => {
		if (easeOnDim === 'inCubic' && f > a[0]) {
			const t = Math.min(1, (f - a[0]) / (b[0] - a[0]));
			return a[1] + (b[1] - a[1]) * t * t * t;
		}
		return base(f);
	};
};
