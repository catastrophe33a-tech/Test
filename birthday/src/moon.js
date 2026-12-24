// Draws the moon as seen from the northern half of the world. turn is its angle past the sun: 0 new, 180 full.
// The dark plains are roughly where they are on the real moon. The craters are made up, but the same every time.
const Moon = (() => {
  const PLAINS = [[-.32, .50, .32, 1], [.24, .42, .20, 1], [.40, .13, .23, 1.1], [.78, .28, .105, 1], [.66, -.09, .16, .9], [.50, -.26, .10, .8],
    [-.62, .16, .30, .85], [-.72, -.12, .20, .7], [-.60, -.40, .12, .9], [-.24, -.34, .20, .75], [.06, .80, .26, .35], [-.05, .20, .13, .5]];  // x, y, radius, depth
  const BIG = [[-.13, -.69, .055], [-.34, .17, .05], [-.61, .14, .03], [.05, -.52, .07], [-.02, -.08, .055], [.52, -.40, .05], [-.20, -.86, .09], [.20, -.70, .06], [.30, .66, .05]];  // Tycho, Copernicus, Kepler...
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  let seed = 11; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const table = Float32Array.from({ length: 65536 }, random);
  function noise(x, y) {
    x += 99; y += 99; const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
    const at = (p, q) => table[(p & 255) << 8 | q & 255];
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  }
  const rough = (x, y) => noise(x, y) * .5 + noise(x * 2.1 + 40, y * 2.1) * .3 + noise(x * 4.3 + 80, y * 4.3) * .2;

  // brightness and height of the ground over the disc, made once
  function ground(size) {
    const R = size / 2 - 2, bright = new Float32Array(size * size), height = new Float32Array(size * size), plains = new Float32Array(size * size);
    const craters = [...BIG, ...Array.from({ length: 1500 }, () => { const a = random() * 7, d = Math.sqrt(random()) * .995; return [Math.cos(a) * d, Math.sin(a) * d, .0065 + .05 * random() ** 13]; })];
    for (let py = 0, k = 0; py < size; py++) for (let px = 0; px < size; px++, k++) {
      const x = (px + .5 - size / 2) / R, y = (size / 2 - py - .5) / R; if (x * x + y * y > 1.02) continue;
      let plain = 0; const X = x + (rough(x * 6 + 9, y * 6) - .5) * .24, Y = y + (rough(x * 6, y * 6 + 31) - .5) * .24;
      for (const [a, b, r, depth] of PLAINS) plain = Math.max(plain, depth * smooth(r * 1.18, r * .7, Math.hypot(X - a, Y - b)));
      const t = Math.hypot(x + .13, y + .69), ray = noise(Math.atan2(y + .69, x + .13) * 5, 3);                 // Tycho's rays
      plains[k] = plain; bright[k] = .95 - .36 * plain + (rough(x * 14, y * 14) - .5) * .22 + .20 * smooth(1.1, .1, t) * smooth(.62, .92, ray);
      height[k] = (rough(x * 38, y * 38) - .5) * .008 * (1 - .6 * plain);
    }
    for (const [cx, cy, r] of craters) {
      const cz = Math.sqrt(Math.max(0, 1 - cx * cx - cy * cy)), reach = r * 1.7, middle = Math.floor((size / 2 - cy * R)) * size + Math.floor(size / 2 + cx * R);
      if (r < .03 && plains[middle] > .4 && (cx * 1e4 | 0) % 3) continue;                                     // the plains have fewer craters
      for (let py = Math.max(0, Math.floor(size / 2 - (cy + reach) * R)); py < Math.min(size, size / 2 - (cy - reach) * R); py++) for (let px = Math.max(0, Math.floor(size / 2 + (cx - reach) * R)); px < Math.min(size, size / 2 + (cx + reach) * R); px++) {
        const x = (px + .5 - size / 2) / R, y = (size / 2 - py - .5) / R, z = Math.sqrt(Math.max(0, 1 - x * x - y * y)), t = Math.hypot(x - cx, y - cy, z - cz) / r; if (t > 1.7) continue;
        height[py * size + px] += r * (t < 1 ? -.20 + .32 * t ** 3 : .12 * smooth(1.7, 1, t));                  // a bowl with a raised rim
        if (r > .024) bright[py * size + px] += .10 * smooth(1.5, .3, t);
      }
    }
    return { R, bright, height };
  }

  let made = null;
  function draw(canvas, turn, night) {
    const size = canvas.width, c = canvas.getContext('2d'), image = c.createImageData(size, size), a = turn * Math.PI / 180, { R, bright, height } = made?.bright.length === size * size ? made : (made = ground(size));
    const sx = Math.sin(a), sz = -Math.cos(a), dark = [1, 3, 5].map((i) => parseInt(night.slice(i, i + 2), 16));
    for (let py = 1; py < size - 1; py++) for (let px = 1; px < size - 1; px++) {
      const x = (px + .5 - size / 2) / R, y = (size / 2 - py - .5) / R, r2 = x * x + y * y; if (r2 > 1) continue;
      const k = py * size + px, z = Math.sqrt(1 - r2), g = bright[k], slope = (height[k + 1] - height[k - 1]) * R * .5, flat = x * sx + z * sz;
      // Moon dust sends light back to the sun, so a full moon is as bright at its edge as in the middle (Lommel and Seeliger).
      const facing = Math.max(0, flat - slope * (sx - x * flat) * 2.2) * smooth(-.05, .17, flat), glow = 2 * facing / (facing + z + .02), light = 1.22 * glow / (glow + .36) * g;
      const o = k * 4, d = image.data; d[o] = dark[0] + 13 * g + (252 - dark[0]) * light; d[o + 1] = dark[1] + 9 * g + (243 - dark[1]) * light; d[o + 2] = dark[2] + 14 * g + (222 - dark[2]) * light;
      d[o + 3] = 255 * Math.min(1, (1 - Math.sqrt(r2)) * R * .7);
    }
    c.putImageData(image, 0, 0);
  }
  return { draw };
})();
