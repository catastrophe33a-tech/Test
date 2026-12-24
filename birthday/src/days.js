// Dates are {y, m, d} with months from 1 to 12. y is null when the year is kept private.
const Days = (() => {
  const DAY = 86400000, rad = Math.PI / 180;
  const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const monthDays = (y, m) => [31, y == null || leap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1] || 0;
  const number = ({ y, m, d }) => Math.round(Date.UTC(y, m - 1, d) / DAY);
  const fromNumber = (n) => { const t = new Date(n * DAY); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; };
  const weekday = (date) => (((number(date) + 4) % 7) + 7) % 7;              // 0 is Sunday
  const today = () => { const t = new Date(); return { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() }; };

  function valid(b, now) {
    if (!b || ![b.m, b.d].every(Number.isInteger) || b.d < 1 || b.d > monthDays(b.y, b.m)) return false;
    return b.y == null || (Number.isInteger(b.y) && b.y >= 1900 && number(b) <= number(now));
  }

  // 29 February is kept on 28 February in years without it.
  const birthdayIn = (b, y) => ({ y, m: b.m, d: b.m === 2 && b.d === 29 && !leap(y) ? 28 : b.d });
  const lived = (b, now) => number(now) - number(b);

  function next(b, now) {
    let y = now.y;
    if (number(birthdayIn(b, y)) < number(now) || y === b.y) y++;
    const date = birthdayIn(b, y);
    return { date, age: b.y == null ? null : y - b.y, days: number(date) - number(now) };
  }

  // The birthday a card is about: the nearest one, so a card opened a few days late still fits.
  function celebrated(b, now) {
    const n = next(b, now), date = birthdayIn(b, n.date.y - 1), since = number(now) - number(date);
    if (n.age === 1 || n.days <= since) return n;
    return { date, age: n.age && n.age - 1, days: -since };
  }

  const after = (b, n) => fromNumber(number(b) + n);

  function birthdays(b, now) {
    const out = [];
    for (let y = b.y; number(birthdayIn(b, y)) <= number(now); y++) {
      const date = birthdayIn(b, y);
      out.push({ age: y - b.y, day: number(date) - number(b), weekday: weekday(date) });
    }
    return out;
  }

  function milestones(b, now) {
    const n = next(b, now), start = number(b), L = lived(b, now);
    const at = (kind, count, day) => ({ kind, n: count, date: fromNumber(day), days: day - number(now) });
    const thousand = Math.max(1, Math.ceil(L / 1000)) * 1000;
    let billion = 1;
    while (Math.floor(billion * 1e9 / 86400) < L) billion++;
    let y = n.date.y;
    while (weekday(birthdayIn(b, y)) !== weekday(b)) y++;
    const list = [at('birthday', n.age, number(n.date)), at('thousand', thousand, start + thousand),
      at('billion', billion, start + Math.floor(billion * 1e9 / 86400))];
    if (y !== n.date.y) list.push(at('weekday', y - b.y, number(birthdayIn(b, y))));
    return list.sort((p, q) => p.days - q.days);
  }

  // Moon at 18:00 UTC. Formulas from Jean Meeus, Astronomical Algorithms, chapters 48 and 49.
  function moon(date) {
    const T = (number(date) + 0.75 + 2440587.5 - 2451545) / 36525, sin = (x) => Math.sin(x * rad);
    const D = 297.8501921 + 445267.1114034 * T, S = 357.5291092 + 35999.0502909 * T, M = 134.9633964 + 477198.8675055 * T;
    const turn = D + 6.289 * sin(M) - 2.1 * sin(S) + 1.274 * sin(2 * D - M) + 0.658 * sin(2 * D) + 0.214 * sin(2 * M) + 0.11 * sin(D);
    const e = ((turn % 360) + 360) % 360, quarter = Math.round(e / 90), near = Math.abs(e - quarter * 90) <= 6.1;
    return { lit: (1 - Math.cos(e * rad)) / 2, waxing: e < 180, turn: e, phase: near ? (quarter % 4) * 2 : Math.floor(e / 90) * 2 + 1 };
  }

  function fullMoonDay(k) {                                                   // k ends in .5
    const T = k / 1236.85, sin = (x) => Math.sin(x * rad);
    const S = 2.5534 + 29.1053567 * k, M = 201.5643 + 385.81693528 * k, F = 160.7108 + 390.67050284 * k;
    return 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T - 0.40614 * sin(M) + 0.17302 * sin(S) + 0.01614 * sin(2 * M)
      + 0.01043 * sin(2 * F) + 0.00734 * sin(M - S) - 0.00515 * sin(M + S) + 0.00209 * sin(2 * S) - 2440587.5;
  }

  function fullMoons(b, now) {
    const from = number(b), to = number(now) + 1;
    let k = Math.floor((from + 2440587.5 - 2451550.09766) / 29.530588861) - 0.5, count = 0;
    for (let day = fullMoonDay(k); day < to; day = fullMoonDay(++k)) if (day >= from) count++;
    return count;
  }

  return { valid, monthDays, leap, weekday, today, lived, after, next, celebrated, birthdays, milestones, moon, fullMoons };
})();
