import { bad, conflict, json, readJson, text } from './http.js';
import { addDays, isDay, showWeek, weekStart } from '../public/js/dates.js';
import { logStatement, notifyStatement } from './audit.js';
import { attendance, makeFiles, total, weeklyReport } from './reports.js';

const LIST = 12;

function checkWeek(ctx) {
  const { week } = ctx.params;
  if (!isDay(week) || weekStart(week) !== week) throw bad('الأسبوع يبدأ بيوم سبت.');
  if (week > ctx.today) throw bad('هذا الأسبوع لم يبدأ بعد.');
  return week;
}

async function listWeeks(ctx) {
  const before = ctx.query.get('before');
  const newest = isDay(before) ? addDays(weekStart(before), -7) : weekStart(ctx.today);
  const first = (await ctx.db.prepare("SELECT MIN(start_day) AS day FROM users WHERE role = 'registrar'").first()).day;
  const weeks = [];
  if (first) for (let week = newest; week >= weekStart(first) && weeks.length < LIST; week = addDays(week, -7)) weeks.push(week);
  if (!weeks.length) return json({ weeks: [], more: false });
  const data = await attendance(ctx, weeks);
  return json({
    weeks: weeks.map(start => {
      const { archive, people } = data.get(start);
      return { start, end: addDays(start, 5), archived: Boolean(archive), archive, totals: total(people) };
    }),
    more: weeks.at(-1) > weekStart(first)
  });
}

async function openWeek(ctx) {
  const week = checkWeek(ctx);
  const data = (await attendance(ctx, [week])).get(week);
  if (data.archive) throw conflict('هذا الأسبوع مؤرشف ومقفل.', 'week_archived');
  return data;
}

const isMissing = cell => cell.expected && cell.state !== 'approved' && cell.state !== 'pending';

async function writeReason(ctx) {
  const { start, people } = await openWeek(ctx);
  const body = await readJson(ctx.request);
  const reason = text(body.reason, 'السبب / الإجراء', { max: 300 });
  if (!isDay(body.day) || weekStart(body.day) !== start) throw bad('اليوم ليس من هذا الأسبوع.');
  const cell = people.find(person => person.userId === body.userId)?.cells.find(({ day }) => day === body.day);
  if (!cell || !isMissing(cell)) throw conflict('هذا اليوم لم يعد ناقصاً. حدّث الصفحة.', 'not_missing');
  await ctx.db.prepare(reason
    ? `INSERT INTO missing_notes (user_id, day, week, reason, written_by, written_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
       ON CONFLICT (user_id, day) DO UPDATE SET reason = ?4, written_by = ?5, written_at = ?6`
    : 'DELETE FROM missing_notes WHERE user_id = ?1 AND day = ?2').bind(...(reason ? [body.userId, body.day, start, reason, ctx.user.id, ctx.now] : [body.userId, body.day])).run();
  return json({ ok: true });
}

// One unread reminder per person and week, so pressing twice does not repeat it.
export function reminderStatements(ctx, start, people) {
  const link = `week-${start}`;
  return people.filter(person => person.cells.some(isMissing)).map(person => {
    const days = person.cells.filter(isMissing).length;
    return notifyStatement(ctx, person.userId, `تذكير: في أسبوع ${showWeek(start)} ${days === 1 ? 'يوم واحد ناقص' : `${days} أيام ناقصة`}. أكمل التسجيل قبل الأرشفة.`, link,
      { sql: 'NOT EXISTS (SELECT 1 FROM notifications WHERE user_id = ? AND link = ? AND read_at IS NULL)', binds: [person.userId, link] });
  });
}

async function remind(ctx) {
  const { start, people } = await openWeek(ctx);
  const statements = reminderStatements(ctx, start, people);
  const results = statements.length ? await ctx.db.batch(statements) : [];
  const sent = results.reduce((sum, result) => sum + result.meta.changes, 0);
  if (sent) await logStatement(ctx, 'reminder_sent', showWeek(start), `${sent}`).run();
  return json({ sent });
}

async function archiveWeek(ctx) {
  const body = await readJson(ctx.request);
  const archivist = text(body.name, 'اسم الأرشيفي', { min: 2, max: 80 });
  const note = text(body.note, 'ملاحظات الأرشفة', { max: 1000, lines: true });
  const { db, now, user } = ctx;
  // Taken first: if any entry of the week changes after this moment, the lock below does not close.
  const { mark } = await db.prepare('SELECT COALESCE(SUM(rev), 0) AS mark FROM entries WHERE week = ?').bind(ctx.params.week).first();
  const { start, people } = await openWeek(ctx);
  if (ctx.today < addDays(start, 5)) throw conflict('الأرشفة تبدأ من يوم الخميس، آخر أيام الأسبوع.', 'too_early');
  const waiting = total(people).pending + people.flatMap(person => person.cells).filter(cell => !cell.expected && cell.state === 'pending').length;
  if (waiting) throw conflict(`بقي ${waiting} بانتظار اعتماد المدير. لا تُقفل الأرشفة قبل مراجعتها.`, 'pending');

  const report = await weeklyReport(ctx, start, { archive: { archivist, at: now, note } });
  const lock = { sql: 'EXISTS (SELECT 1 FROM weeks WHERE start = ? AND archived_at = ? AND archived_by = ?)', binds: [start, now, user.id] };
  const files = await makeFiles(ctx, 'weekly', start, report, 'الأرشفة', lock);
  const [locked] = await db.batch([
    db.prepare(`INSERT INTO weeks (start, archived_at, archived_by, archivist, note) SELECT ?1, ?2, ?3, ?4, ?5
      WHERE NOT EXISTS (SELECT 1 FROM weeks WHERE start = ?1) AND (SELECT COALESCE(SUM(rev), 0) FROM entries WHERE week = ?1) = ?6`)
      .bind(start, now, user.id, archivist, note, mark),
    ...people.map(person => db.prepare(`INSERT INTO week_roster (week, user_id, user_name, team_id, team_name, days) SELECT ?, ?, ?, ?, ?, ? WHERE ${lock.sql}`)
      .bind(start, person.userId, person.name, person.teamId, person.team, person.days.join(','), ...lock.binds)),
    ...files,
    logStatement(ctx, 'week_archived', showWeek(start), `الناقص: ${report.totals.missing}`, lock)
  ]);
  if (!locked.meta.changes) throw conflict('تغيّر تسجيل في هذا الأسبوع أثناء الأرشفة. راجعه ثم أعد المحاولة.', 'changed');
  return json({ ok: true, totals: report.totals }, { status: 201 });
}

export const weekRoutes = [
  { method: 'GET', path: '/api/weeks', roles: ['manager', 'archivist', 'founder'], run: listWeeks },
  { method: 'PUT', path: '/api/weeks/:week/missing', roles: ['archivist'], run: writeReason },
  { method: 'POST', path: '/api/weeks/:week/remind', roles: ['archivist'], run: remind },
  { method: 'POST', path: '/api/weeks/:week/archive', roles: ['archivist'], run: archiveWeek }
];
