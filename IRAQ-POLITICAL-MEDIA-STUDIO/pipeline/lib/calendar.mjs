import path from 'node:path';
import {STUDIO, readJSON, writeJSON, fail} from './util.mjs';
import {loadCategories} from './brand.mjs';

export const STATUSES = ['open', 'idea', 'research', 'scripting', 'factcheck', 'legal', 'production', 'review', 'scheduled', 'published', 'killed'];
const CAL = () => process.env.IPMS_CALENDAR || path.join(STUDIO, 'editorial', 'calendar.json');
export const loadCalendar = () => readJSON(CAL());
export const loadDesks = () => readJSON(path.join(STUDIO, 'editorial', 'desks.json'));
const save = (c) => writeJSON(CAL(), c);
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const sortEntries = (c) => c.entries.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

/** Template for a category/format pair. */
export function templateFor(category, format) {
  const C = loadCategories();
  if (format) return (C.formats[format] ?? fail(`unknown format ${format}`)).template;
  return (C.categories[category] ?? fail(`unknown category ${category}`)).defaultTemplate;
}

function checkCategory(category, format) {
  const C = loadCategories();
  if (!C.categories[category]) fail(`unknown category "${category}" (${Object.keys(C.categories).join(', ')})`);
  if (format && !C.formats[format]) fail(`unknown format "${format}" (${Object.keys(C.formats).join(', ')})`);
  if (format && !C.formats[format].allowedIn.includes(category)) fail(`format ${format} is not allowed in ${category}`);
}

const newId = (cal, date, category) => { let id = `${date}-${category}`; for (let n = 2; cal.entries.some((e) => e.id === id); n++) id = `${date}-${category}-${n}`; return id; };

export function addEntry({date, time, category, format = null, desk = null, title, angle = '', template, owner = '', platforms}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) fail('--date YYYY-MM-DD required');
  checkCategory(category, format);
  if (desk && !loadDesks().desks.some((d) => d.id === desk)) fail(`unknown desk ${desk}`);
  if (!title) fail('--title required');
  const cal = loadCalendar();
  const e = {id: newId(cal, date, category), date, time: time ?? '20:30', category, format, desk, template: template ?? templateFor(category, format), title, angle,
    status: 'idea', owner, project: null, platforms: platforms ?? ['instagram-reels', 'tiktok', 'youtube-shorts'], notes: ''};
  cal.entries.push(e);
  sortEntries(cal);
  save(cal);
  return e;
}

/**
 * Lay the 4-week category rotation (categories.json -> cadence.rotation) onto real dates from `from`
 * as OPEN slots: category, format, template and time, but no topic (topics come from the newsroom).
 * Week 1 starts at the first Saturday on/after `from`. Existing entries on the same date+category are kept.
 */
export function planSlots(from, weeks = 4) {
  const C = loadCategories();
  const rot = C.cadence.rotation;
  const start = new Date(`${from}T12:00:00Z`);
  while (DAYS[start.getUTCDay()] !== 'sat') start.setUTCDate(start.getUTCDate() + 1);
  const order = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'];
  const cal = loadCalendar();
  const created = [];
  for (let w = 0; w < weeks; w++) {
    for (const s of rot[w % rot.length].slots) {
      const d = new Date(start.getTime() + (w * 7 + order.indexOf(s.day)) * 86400000).toISOString().slice(0, 10);
      if (cal.entries.some((e) => e.date === d && e.category === s.category)) continue;
      const e = {id: newId(cal, d, s.category), date: d, time: s.time, category: s.category, format: s.format ?? null, desk: null, template: templateFor(s.category, s.format),
        title: null, angle: '', status: 'open', owner: '', project: null, platforms: ['instagram-reels', 'tiktok', 'youtube-shorts'], notes: `rotation week ${(w % rot.length) + 1}`};
      cal.entries.push(e);
      created.push(e);
    }
  }
  sortEntries(cal);
  save(cal);
  return created;
}

/** Give an open slot its topic. */
export function assign(id, {title, angle, desk, owner}) {
  const cal = loadCalendar();
  const e = cal.entries.find((x) => x.id === id) ?? fail(`no calendar entry ${id}`);
  if (!title) fail('--title required');
  if (desk && !loadDesks().desks.some((d) => d.id === desk)) fail(`unknown desk ${desk}`);
  Object.assign(e, {title, angle: angle ?? e.angle, desk: desk ?? e.desk, owner: owner ?? e.owner});
  if (e.status === 'open') e.status = 'idea';
  save(cal);
  return e;
}

export function setStatus(id, status) {
  if (!STATUSES.includes(status)) fail(`status must be one of ${STATUSES.join(', ')}`);
  const cal = loadCalendar();
  const e = cal.entries.find((x) => x.id === id) ?? fail(`no calendar entry ${id}`);
  e.status = status;
  save(cal);
  return e;
}

export function linkProject(id, slug) {
  const cal = loadCalendar();
  const e = cal.entries.find((x) => x.id === id) ?? fail(`no calendar entry ${id}`);
  e.project = slug;
  if (['open', 'idea'].includes(e.status)) e.status = 'research';
  save(cal);
  return e;
}

/** Category mix over a date range vs the approved targets (killed entries excluded). */
export function balance({from, to, entries} = {}) {
  const C = loadCategories();
  const live = (entries ?? loadCalendar().entries).filter((e) => e.status !== 'killed' && (!from || e.date >= from) && (!to || e.date <= to));
  const n = live.length || 1;
  return Object.entries(C.categories).map(([id, c]) => {
    const count = live.filter((e) => e.category === id).length;
    return {category: id, ar: c.ar, count, share: +(count / n).toFixed(3), target: c.share};
  });
}

/** Mix produced by the rotation itself (used by tests and `calendar balance --rotation`). */
export function rotationMix() {
  const C = loadCategories();
  const entries = C.cadence.rotation.flatMap((w) => w.slots.map((s) => ({category: s.category, date: '', status: 'open'})));
  return balance({entries});
}
