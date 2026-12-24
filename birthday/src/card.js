// A card is what the form collects. In a link it follows the #, which browsers never send to a server.
const Card = (() => {
  const cakes = ['pistachio', 'strawberry', 'chocolate', 'orange'], langs = ['en', 'ar'];
  const max = { name: 30, message: 300, from: 40 };
  const marks = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;
  const cut = (s, n) => [...s].slice(0, n).join('');
  const line = (s, n) => (typeof s === 'string' ? cut(s.replace(marks, '').replace(/\s+/g, ' ').trim(), n).trim() : '');
  const text = (s, n) => (typeof s === 'string' ? cut(s.replace(/\r\n?/g, '\n').replace(marks, '').replace(/\n{3,}/g, '\n\n').trim(), n) : '');

  function clean(c, today) {
    const d = c?.date && { y: c.date.y ?? null, m: c.date.m, d: c.date.d };
    return {
      name: line(c?.name, max.name), date: d && Days.valid(d, today) ? d : null, message: text(c?.message, max.message),
      from: line(c?.from, max.from), cake: cakes.includes(c?.cake) ? c.cake : cakes[0], lang: langs.includes(c?.lang) ? c.lang : langs[0]
    };
  }

  const filled = (c) => !!(c.name || c.date || c.message || c.from);

  // What the three date fields say: { date }, with date null when they are empty, or a problem and the fields it is in.
  function readDate(day, month, year, today) {
    const d = +day || 0, m = +month || 0, text = year.trim().replace(/[٠-٩۰-۹]/g, (c) => c.charCodeAt(0) & 15), y = text ? +text : null;
    const wrong = (kind, at, more) => ({ date: null, problem: { kind, ...more, at } });
    if (!d && !m && !text) return { date: null };
    if (!d || !m) return wrong('pickBoth', [...(d ? [] : ['d']), ...(m ? [] : ['m'])]);
    if (text && (!/^\d{4}$/.test(text) || y < 1900)) return wrong('badYear', ['y']);
    if (d > Days.monthDays(y, m)) return wrong('tooLong', ['d'], { y, m, days: Days.monthDays(y, m) });
    return Days.valid({ y, m, d }, today) ? { date: { y, m, d } } : wrong('future', ['y']);
  }

  // Two letters at the end catch links that were cut short, and keep the link from ending in - or _.
  const check = (s) => { let n = 7; for (const ch of s) n = (n * 31 + ch.charCodeAt(0)) % 1296; return n.toString(36).padStart(2, '0'); };

  function encode(c) {
    const list = [1, c.name, c.date ? [c.date.y ?? 0, c.date.m, c.date.d] : 0, c.message, c.from, c.cake, c.lang];
    const bytes = new TextEncoder().encode(JSON.stringify(list));
    const s = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return s + check(s);
  }

  function decode(s, today) {
    try {
      const body = s.slice(0, -2);
      if (!body || check(body) !== s.slice(-2)) return null;
      const bytes = Uint8Array.from(atob(body.replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0));
      const [version, name, d, message, from, cake, lang] = JSON.parse(new TextDecoder().decode(bytes));
      return version === 1 ? clean({ name, date: d && { y: d[0] || null, m: d[1], d: d[2] }, message, from, cake, lang }, today) : null;
    } catch { return null; }
  }

  return { cakes, langs, max, clean, filled, readDate, encode, decode };
})();
