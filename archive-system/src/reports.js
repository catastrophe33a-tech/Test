import { bad, forbidden, id, json, missing, readJson, text } from './http.js';
import { addDays, dayIndex, isDay, isFriday, isMonth, weekDays, weeksOf, weekStart } from '../public/js/dates.js';
import { REPORTS } from '../public/js/labels.js';
import { sha256Hex } from '../public/js/password.js';
import { logStatement } from './audit.js';
import { loadEntries } from './entries.js';
import { normalize } from './search.js';
import { printPage, reportSheets } from './render.js';
import { workbook } from './xlsx.js';

const marks = list => list.map(() => '?').join(', ');
const RECEIVED = new Set(['approved', 'pending']);

/**
 * Who was expected and who registered, for each of the given weeks. No entry content.
 * An archived week uses the list of people frozen when it was archived; an open week uses today's accounts.
 * Returns Map(week → {start, archive, people: [{userId, name, teamId, team, cells, expected, received, missing}]}).
 */
export async function attendance(ctx, weeks) {
  const { db, today } = ctx;
  const place = marks(weeks);
  const [archives, frozen, accounts, entries, notes] = await db.batch([
    db.prepare(`SELECT start, archivist, archived_at AS at, note FROM weeks WHERE start IN (${place})`).bind(...weeks),
    db.prepare(`SELECT * FROM week_roster WHERE week IN (${place})`).bind(...weeks),
    db.prepare(`SELECT u.id, u.name, u.start_day, u.end_day, t.id AS team_id, t.name AS team_name, t.expected_days
      FROM users u JOIN teams t ON t.id = u.team_id WHERE u.role = 'registrar'`),
    db.prepare(`SELECT e.id, e.user_id, e.day, e.week, e.status, u.name, t.id AS team_id, t.name AS team_name
      FROM entries e JOIN users u ON u.id = e.user_id JOIN teams t ON t.id = e.team_id WHERE e.week IN (${place})`).bind(...weeks),
    db.prepare(`SELECT user_id, day, reason FROM missing_notes WHERE week IN (${place})`).bind(...weeks)
  ]);
  const entryAt = new Map(entries.results.map(entry => [`${entry.user_id}/${entry.day}`, entry]));
  const reasonAt = new Map(notes.results.map(note => [`${note.user_id}/${note.day}`, note.reason]));

  return new Map(weeks.map(start => {
    const archive = archives.results.find(row => row.start === start) ?? null;
    const days = weekDays(start);
    const people = new Map();
    if (archive) {
      for (const row of frozen.results) {
        if (row.week === start) people.set(row.user_id, { userId: row.user_id, name: row.user_name, teamId: row.team_id, team: row.team_name, days: row.days.split(',') });
      }
    } else {
      for (const account of accounts.results) {
        const expected = account.expected_days.split(',').map(Number);
        const theirs = days.filter(day => expected.includes(dayIndex(day)) && day >= account.start_day && (!account.end_day || day < account.end_day));
        if (theirs.length) people.set(account.id, { userId: account.id, name: account.name, teamId: account.team_id, team: account.team_name, days: theirs });
      }
      for (const entry of entries.results) {
        if (entry.week === start && !people.has(entry.user_id)) {
          people.set(entry.user_id, { userId: entry.user_id, name: entry.name, teamId: entry.team_id, team: entry.team_name, days: [] });
        }
      }
    }
    const rows = [...people.values()].sort((a, b) => a.teamId - b.teamId || a.userId - b.userId).map(({ days: theirs, ...person }) => {
      const cells = days.map(day => {
        const entry = entryAt.get(`${person.userId}/${day}`);
        const received = RECEIVED.has(entry?.status);
        const expected = theirs.includes(day) && day <= today;
        const state = received ? entry.status : day > today ? 'later' : expected ? entry?.status ?? 'none' : 'off';
        return { day, expected, state, entryId: received ? entry.id : null, reason: reasonAt.get(`${person.userId}/${day}`) ?? '' };
      });
      return { ...person, cells, ...count(cells), days: theirs };
    });
    return [start, { start, archive: archive && { archivist: archive.archivist, at: archive.at, note: archive.note }, people: rows }];
  }));
}

// Only expected days count, so a rate never passes 100%.
function count(cells) {
  const expected = cells.filter(cell => cell.expected);
  const received = expected.filter(cell => RECEIVED.has(cell.state));
  return {
    expected: expected.length, received: received.length, missing: expected.length - received.length,
    approved: received.filter(cell => cell.state === 'approved').length, pending: received.filter(cell => cell.state === 'pending').length
  };
}
const NUMBERS = ['expected', 'received', 'missing', 'approved', 'pending'];
export const total = (rows, keys = NUMBERS) => Object.fromEntries(keys.map(key => [key, rows.reduce((sum, row) => sum + row[key], 0)]));

function summarize(people) {
  const teams = [...Map.groupBy(people, person => person.teamId).values()]
    .map(members => ({ id: members[0].teamId, name: members[0].team, members: members.length, ...total(members) }));
  return {
    totals: total(people),
    teams,
    missing: people.flatMap(person => person.cells.filter(cell => cell.expected && !RECEIVED.has(cell.state))
      .map(({ day, state, reason }) => ({ userId: person.userId, name: person.name, teamId: person.teamId, team: person.team, day, state, reason })))
  };
}

const showPerson = ({ days, ...person }) => person;

async function content(ctx, where, binds, people) {
  const known = new Map(people.map(person => [person.userId, person]));
  const entries = await loadEntries(ctx.db, `${where} AND e.status IN ('pending', 'approved')`, binds);
  // Names and teams as they stood in that week.
  return entries.map(entry => {
    const { name, teamId, team } = known.get(entry.userId);
    return { ...entry, user: name, teamId, team };
  });
}

export async function weeklyReport(ctx, week, { archive } = {}) {
  if (!isDay(week) || weekStart(week) !== week) throw bad('الأسبوع يبدأ بيوم سبت.');
  if (week > ctx.today) throw bad('هذا الأسبوع لم يبدأ بعد.');
  const data = (await attendance(ctx, [week])).get(week);
  return {
    week, end: addDays(week, 5), archive: archive ?? data.archive,
    ...summarize(data.people), people: data.people.map(showPerson),
    entries: await content(ctx, 'e.week = ?', [week], data.people)
  };
}

export async function dailyReport(ctx, day) {
  if (!isDay(day)) throw bad('التاريخ غير صحيح.');
  if (isFriday(day)) throw bad('الجمعة خارج أسبوع التسجيل.');
  if (day > ctx.today) throw bad('هذا اليوم لم يأتِ بعد.');
  const week = weekStart(day);
  const data = (await attendance(ctx, [week])).get(week);
  const people = data.people.map(person => {
    const cells = person.cells.filter(cell => cell.day === day);
    return { ...person, cells, ...count(cells) };
  }).filter(person => person.cells[0].state !== 'off');
  return {
    day, week, archive: data.archive, ...summarize(people), people: people.map(showPerson),
    entries: await content(ctx, 'e.day = ?', [day], people)
  };
}

export async function monthlyReport(ctx, month) {
  if (!isMonth(month)) throw bad('الشهر غير صحيح.');
  const weeks = weeksOf(month);
  if (weeks[0] > ctx.today) throw bad('هذا الشهر لم يبدأ بعد.');
  const byWeek = await attendance(ctx, weeks);
  const archived = weeks.filter(week => byWeek.get(week).archive);
  const place = marks(archived);
  const [work, categories] = archived.length ? await ctx.db.batch([
    ctx.db.prepare(`SELECT e.user_id, SUM(i.kind = 'task') AS tasks, SUM(i.kind = 'document') AS documents
      FROM entries e JOIN entry_items i ON i.entry_id = e.id WHERE e.status = 'approved' AND e.week IN (${place}) GROUP BY e.user_id`).bind(...archived),
    ctx.db.prepare(`SELECT CASE i.category WHEN '' THEN 'بلا تصنيف' ELSE i.category END AS name, COUNT(*) AS count
      FROM entries e JOIN entry_items i ON i.entry_id = e.id
      WHERE i.kind = 'document' AND e.status = 'approved' AND e.week IN (${place}) GROUP BY 1 ORDER BY 2 DESC, 1`).bind(...archived)
  ]) : [{ results: [] }, { results: [] }];
  const workOf = new Map(work.results.map(row => [row.user_id, row]));
  const keys = ['expected', 'received', 'missing'];

  const rows = archived.flatMap(week => byWeek.get(week).people);
  const people = [...Map.groupBy(rows, row => row.userId).values()].map(theirs => {
    const { userId, name, teamId, team } = theirs.at(-1);
    return { userId, name, teamId, team, ...total(theirs, keys), tasks: workOf.get(userId)?.tasks ?? 0, documents: workOf.get(userId)?.documents ?? 0 };
  }).sort((a, b) => a.teamId - b.teamId || a.userId - b.userId);
  const teams = [...Map.groupBy(rows, row => row.teamId).values()].map(theirs => ({ id: theirs[0].teamId, name: theirs.at(-1).team, ...total(theirs, keys) }));

  const list = weeks.map(start => {
    const { archive, people: all } = byWeek.get(start);
    return { start, end: addDays(start, 5), state: archive ? 'archived' : start > ctx.today ? 'later' : 'open', archive, ...total(all, keys) };
  });
  return {
    month, weeks: list, openWeeks: list.filter(week => week.state === 'open').length,
    totals: { ...total(people, [...keys, 'tasks', 'documents']) }, teams, people, categories: categories.results
  };
}

const build = { daily: dailyReport, weekly: weeklyReport, monthly: monthlyReport };
const MIME = { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', html: 'text/html; charset=utf-8' };

const nameOf = (kind, period, revision) => `${REPORTS[kind]} ${period}${revision ? ` نسخة ${revision}` : ''}`;
const PRINT_POLICY = "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

function fileResponse(body, format, name) {
  return new Response(body, {
    headers: {
      'content-type': MIME[format],
      'content-disposition': `${format === 'html' ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(`${name}.${format}`)}`,
      'content-security-policy': PRINT_POLICY,
      'x-content-type-options': 'nosniff',
      'cache-control': 'private, no-store'
    }
  });
}

/**
 * Makes both files of a report and puts them in storage. Returns statements that record them as the next revision,
 * so the caller can write them together with whatever caused the new revision.
 */
export async function makeFiles(ctx, kind, period, report, reason, guard = { sql: '1', binds: [] }) {
  const files = [
    ['xlsx', workbook(reportSheets(kind, report, ctx.settings))],
    ['html', new TextEncoder().encode(printPage(kind, report, ctx.settings, ctx.now))]
  ];
  return Promise.all(files.map(async ([format, bytes]) => {
    const key = `reports/${kind}/${period}/${crypto.randomUUID()}.${format}`;
    const sha256 = await sha256Hex(bytes);
    await ctx.env.FILES.put(key, bytes, { sha256 });
    return ctx.db.prepare(`INSERT INTO report_files (kind, period, revision, format, r2_key, sha256, size, reason, created_by, created_at)
      SELECT ?1, ?2, 1 + COALESCE((SELECT MAX(revision) FROM report_files WHERE kind = ?1 AND period = ?2 AND format = ?3), 0), ?3, ?4, ?5, ?6, ?7, ?8, ?9
      WHERE ${guard.sql}`).bind(kind, period, format, key, sha256, bytes.length, reason, ctx.user?.id ?? null, ctx.now, ...guard.binds);
  }));
}

export async function storeReport(ctx, kind, period, reason) {
  const report = await build[kind](ctx, period);
  await ctx.db.batch([...await makeFiles(ctx, kind, period, report, reason), logStatement(ctx, 'report_stored', nameOf(kind, period))]);
}

async function showReport(ctx, kind, period) {
  const report = await build[kind](ctx, period);
  const [files, comments] = await ctx.db.batch([
    ctx.db.prepare(`SELECT f.id, f.revision, f.format, f.reason, f.size, f.created_at AS at, COALESCE(u.name, 'النظام') AS by
      FROM report_files f LEFT JOIN users u ON u.id = f.created_by WHERE f.kind = ? AND f.period = ? ORDER BY f.revision DESC, f.format DESC`).bind(kind, period),
    ctx.db.prepare(`SELECT c.id, c.body, c.created_at AS at, u.name AS by FROM report_comments c JOIN users u ON u.id = c.user_id
      WHERE c.kind = ? AND c.period = ? ORDER BY c.id`).bind(kind, period)
  ]);
  return json({ report, files: files.results, comments: comments.results });
}

async function showXlsx(ctx, kind, period) {
  const report = await build[kind](ctx, period);
  return fileResponse(workbook(reportSheets(kind, report, ctx.settings)), 'xlsx', nameOf(kind, period));
}

async function showPrint(ctx, kind, period) {
  const report = await build[kind](ctx, period);
  return fileResponse(printPage(kind, report, ctx.settings, ctx.now), 'html', nameOf(kind, period));
}

async function comment(ctx, kind, period) {
  const body = text((await readJson(ctx.request)).body, 'التعليق', { min: 1, max: 2000, lines: true });
  await build[kind](ctx, period); // refuses a period that does not exist
  await ctx.db.batch([
    ctx.db.prepare('INSERT INTO report_comments (kind, period, user_id, body, created_at) VALUES (?, ?, ?, ?, ?)').bind(kind, period, ctx.user.id, body, ctx.now),
    logStatement(ctx, 'report_comment', nameOf(kind, period))
  ]);
  return json({ ok: true }, { status: 201 });
}

async function showFile(ctx) {
  const file = await ctx.db.prepare('SELECT * FROM report_files WHERE id = ?').bind(id(ctx.params.id)).first();
  if (!file) throw missing('الملف غير موجود.');
  if (file.kind === 'monthly' && ctx.user.role === 'archivist') throw forbidden();
  const object = await ctx.env.FILES.get(file.r2_key);
  if (!object) throw missing('الملف غير موجود في التخزين.');
  return fileResponse(object.body, file.format, nameOf(file.kind, file.period, file.revision));
}

const MAX_PAGE = 50;

async function searchArchive(ctx) {
  const { db, query } = ctx;
  const where = ["x.status = 'approved'"];
  const binds = [];
  const add = (sql, value) => { where.push(sql); binds.push(value); };
  for (const word of normalize((query.get('q') ?? '').slice(0, 200)).split(' ').filter(Boolean)) add('instr(x.search, ?) > 0', word); // LIKE in D1 stops at 50 bytes
  for (const [name, column] of [['team', 'x.team_id'], ['user', 'x.user_id']]) if (query.get(name)) add(`${column} = ?`, id(query.get(name)));
  for (const [name, sign] of [['from', '>='], ['to', '<=']]) {
    if (!query.get(name)) continue;
    if (!isDay(query.get(name))) throw bad('التاريخ غير صحيح.');
    add(`x.day ${sign} ?`, query.get(name));
  }
  const before = /^(\d{4}-\d{2}-\d{2})\.(\d+)$/.exec(query.get('before') ?? '');
  if (before) { where.push('(x.day, x.id) < (?, ?)'); binds.push(before[1], Number(before[2])); }
  const size = Math.min(Math.max(Number(query.get('size')) || 20, 1), MAX_PAGE);

  const found = await loadEntries(db, `e.id IN (SELECT x.id FROM entries x WHERE ${where.join(' AND ')} ORDER BY x.day DESC, x.id DESC LIMIT ${size + 1})`, binds);
  found.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : b.id - a.id));
  const entries = found.slice(0, size);
  const last = entries.at(-1);
  return json({ entries, next: found.length > size ? `${last.day}.${last.id}` : null });
}

// Names for the search filters. Holds no account details.
async function filters(ctx) {
  const [teams, people] = await ctx.db.batch([
    ctx.db.prepare('SELECT id, name FROM teams ORDER BY id'),
    ctx.db.prepare("SELECT id, name FROM users WHERE role = 'registrar' OR id IN (SELECT user_id FROM entries) ORDER BY name")
  ]);
  return json({ teams: teams.results, people: people.results });
}

const readers = ['manager', 'archivist', 'founder'];
const seenBy = { daily: readers, weekly: readers, monthly: ['manager', 'founder'] };
const reportRoutes = Object.entries(seenBy).flatMap(([kind, roles]) => {
  const path = `/api/reports/${kind}/:period`;
  const to = action => ctx => action(ctx, kind, ctx.params.period);
  return [
    { method: 'GET', path, roles, run: to(showReport) },
    { method: 'GET', path: `${path}/xlsx`, roles, run: to(showXlsx) },
    { method: 'GET', path: `${path}/print`, roles, run: to(showPrint) },
    { method: 'POST', path: `${path}/comments`, roles: ['manager'], run: to(comment) }
  ];
});

export const readerRoutes = [
  ...reportRoutes,
  { method: 'GET', path: '/api/report-files/:id', roles: readers, run: showFile },
  { method: 'GET', path: '/api/archive', roles: readers, run: searchArchive },
  { method: 'GET', path: '/api/archive/filters', roles: readers, run: filters }
];
