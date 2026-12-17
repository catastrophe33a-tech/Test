import path from 'node:path';
import {STUDIO, readJSON, writeJSON, fail} from './util.mjs';

export const STATUSES = ['idea', 'research', 'scripting', 'factcheck', 'production', 'review', 'scheduled', 'published', 'killed'];
const CAL = () => process.env.IPMS_CALENDAR || path.join(STUDIO, 'editorial', 'calendar.json');
export const loadCalendar = () => readJSON(CAL());
export const loadPillars = () => readJSON(path.join(STUDIO, 'editorial', 'pillars.json'));
const save = (c) => writeJSON(CAL(), c);

export function addEntry({date, time, pillar, title, angle = '', template, owner = '', platforms}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) fail('--date YYYY-MM-DD required');
  const P = loadPillars();
  const pil = P.pillars.find((p) => p.id === pillar) ?? fail(`unknown pillar "${pillar}" (${P.pillars.map((p) => p.id).join(', ')})`);
  if (!title) fail('--title required');
  const cal = loadCalendar();
  let id = `${date}-${pillar}`;
  for (let n = 2; cal.entries.some((e) => e.id === id); n++) id = `${date}-${pillar}-${n}`;
  const e = {id, date, time: time ?? '20:30', pillar, template: template ?? pil.template, title, angle, status: 'idea', owner, project: null,
    platforms: platforms ?? ['instagram-reels', 'tiktok', 'youtube-shorts'], notes: ''};
  cal.entries.push(e);
  cal.entries.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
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
  if (e.status === 'idea') e.status = 'research';
  save(cal);
  return e;
}

/** Pillar balance over a date range vs the target shares in pillars.json. */
export function balance({from, to} = {}) {
  const cal = loadCalendar();
  const P = loadPillars();
  const live = cal.entries.filter((e) => e.status !== 'killed' && (!from || e.date >= from) && (!to || e.date <= to));
  const n = live.length || 1;
  return P.pillars.map((p) => {
    const c = live.filter((e) => e.pillar === p.id).length;
    return {pillar: p.id, ar: p.ar, count: c, share: +(c / n).toFixed(2), target: p.share};
  });
}

/** Suggest open slots for the next `weeks` from the weekly cadence (dates not already planned). */
export function suggestSlots(fromDate, weeks = 2) {
  const P = loadPillars();
  const cal = loadCalendar();
  const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const start = new Date(`${fromDate}T12:00:00Z`);
  const out = [];
  for (let d = 0; d < weeks * 7; d++) {
    const dt = new Date(start.getTime() + d * 86400000);
    const iso = dt.toISOString().slice(0, 10);
    for (const s of P.cadence.slots) if (days[dt.getUTCDay()] === s.day && !cal.entries.some((e) => e.date === iso && e.pillar === s.pillar)) out.push({date: iso, time: s.time, pillar: s.pillar});
  }
  return out;
}
