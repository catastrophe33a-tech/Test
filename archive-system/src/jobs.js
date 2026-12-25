import { addDays, addMonths, dayIndex, isFriday, localNow, monthOf, showDay, weekStart } from '../public/js/dates.js';
import { notifyStatement } from './audit.js';
import { IDLE_MS } from './auth.js';
import { createBackup } from './backup.js';
import { attendance, storeReport } from './reports.js';
import { reminderStatements } from './weeks.js';

const LOOK_BACK = 3; // days made up for if the hourly run was down
const DAY = 86400e3;
const CUT_OFF = 3 * 3600e3; // a job still not done after this long was cut off
const EVENING = 20; // the hour of the reminder to people whose report for today has not been sent

/**
 * The hourly run. Does the first thing that is due and not done yet, and returns its name.
 * One heavy job per run keeps each run short; the next one waits an hour.
 */
export async function runJobs(env, now) {
  const db = env.DB;
  const settings = Object.fromEntries((await db.prepare('SELECT key, value FROM settings').all()).results.map(row => [row.key, row.value]));
  const { day: today, hour } = localNow(now, settings.time_zone);
  const ctx = { env, db, settings, now, today, user: null };

  // The name is written first, so two runs at once cannot both do the job. A failure takes it back.
  // The host can also stop a run without a word. The hours before the next try leave room for the other jobs.
  async function once(key, job) {
    const claimed = await db.prepare(`INSERT INTO job_runs (key, at, done) VALUES (?1, ?2, 0)
      ON CONFLICT (key) DO UPDATE SET at = ?2 WHERE done = 0 AND at <= ?3`).bind(key, now, now - CUT_OFF).run();
    if (!claimed.meta.changes) return false;
    try {
      await job();
      await db.prepare('UPDATE job_runs SET done = 1 WHERE key = ?').bind(key).run();
      return true;
    } catch (error) {
      console.error(key, error);
      await db.prepare('DELETE FROM job_runs WHERE key = ?').bind(key).run();
      return false;
    }
  }

  await once(`clean:${today}`, () => db.batch([
    db.prepare('DELETE FROM sessions WHERE seen_at <= ?').bind(now - IDLE_MS),
    db.prepare('DELETE FROM login_attempts WHERE updated_at < ?').bind(now - DAY),
    db.prepare('DELETE FROM login_addresses WHERE updated_at < ?').bind(now - DAY),
    db.prepare('DELETE FROM notifications WHERE read_at < ?').bind(now - 90 * DAY),
    db.prepare("DELETE FROM job_runs WHERE at < ? AND key NOT LIKE 'monthly:%'").bind(now - 60 * DAY)
  ]));

  const { first } = await db.prepare("SELECT MIN(start_day) AS first FROM users WHERE role = 'registrar'").first();
  const due = [];
  if (first) {
    for (let back = 1; back <= LOOK_BACK; back++) {
      const day = addDays(today, -back);
      if (day >= first && !isFriday(day)) due.push([`daily:${day}`, () => storeReport(ctx, 'daily', day, 'نهاية اليوم')]);
    }
    if (dayIndex(today) === 5 && hour >= 18) due.push([`remind:${weekStart(today)}`, () => remind(ctx, weekStart(today))]);
    if (!isFriday(today) && hour >= EVENING) due.push([`evening:${today}`, () => remindToday(ctx)]);
  }
  if (isFriday(today)) due.push([`backup:${today}`, () => createBackup(ctx)]);
  const lastMonth = addMonths(today.slice(0, 7), -1);
  if (first && lastMonth >= monthOf(weekStart(first))) due.push([`monthly:${lastMonth}`, () => storeReport(ctx, 'monthly', lastMonth, 'نهاية الشهر')]);

  for (const [key, job] of due) if (await once(key, job)) return [key];
  return refresh(ctx);
}

async function remind(ctx, week) {
  const { archive, people } = (await attendance(ctx, [week])).get(week);
  if (archive) return;
  const archivists = (await ctx.db.prepare("SELECT id FROM users WHERE role = 'archivist' AND active = 1").all()).results;
  await ctx.db.batch([
    ...reminderStatements(ctx, week, people),
    ...archivists.map(({ id }) => notifyStatement(ctx, id, `انتهى أسبوع ${showDay(week)}. راجع النواقص ثم أرشف الأسبوع.`, `week-${week}`))
  ]);
}

// In the evening, a note to each registrar who owes today's report and has not sent it. A draft is not sent.
async function remindToday(ctx) {
  const { db, today } = ctx;
  const { results } = await db.prepare(`SELECT u.id FROM users u JOIN teams t ON t.id = u.team_id
    WHERE u.role = 'registrar' AND u.active = 1 AND t.active = 1 AND u.start_day <= ?1 AND (u.end_day IS NULL OR u.end_day >= ?1)
      AND instr(',' || t.expected_days || ',', ',' || ?2 || ',') > 0
      AND NOT EXISTS (SELECT 1 FROM weeks WHERE start = ?3)
      AND NOT EXISTS (SELECT 1 FROM entries e WHERE e.user_id = u.id AND e.day = ?1 AND e.status IN ('pending', 'approved'))`)
    .bind(today, String(dayIndex(today)), weekStart(today)).all();
  if (!results.length) return;
  await db.batch(results.map(({ id }) => notifyStatement(ctx, id, 'تقرير اليوم لم يصل بعد. اكتبه وأرسله قبل نهاية اليوم.', `day-${today}`)));
}

// Files that fell behind their content: a correction whose files failed, or a week archived after its month was stored.
async function refresh(ctx) {
  const { db, now } = ctx;
  const [weekly, stored] = await db.batch([
    db.prepare(`SELECT e.week, MAX(v.changed_at) AS changed FROM entry_versions v JOIN entries e ON e.id = v.entry_id JOIN weeks w ON w.start = e.week
      WHERE v.changed_at > ? AND v.version > 1 GROUP BY e.week
      HAVING changed > (SELECT MAX(created_at) FROM report_files WHERE kind = 'weekly' AND period = e.week)`).bind(now - 3 * DAY),
    db.prepare("SELECT kind, period, MAX(created_at) AS at FROM report_files WHERE kind IN ('weekly', 'monthly') GROUP BY kind, period")
  ]);
  if (weekly.results.length) {
    const { week } = weekly.results[0];
    await storeReport(ctx, 'weekly', week, 'تحديث بعد تصحيح');
    return [`refresh:weekly:${week}`];
  }
  const months = new Map(stored.results.filter(row => row.kind === 'monthly').map(row => [row.period, row.at]));
  const late = stored.results.find(row => row.kind === 'weekly' && row.at > (months.get(monthOf(row.period)) ?? Infinity));
  if (!late) return [];
  const month = monthOf(late.period);
  await storeReport(ctx, 'monthly', month, 'تغيّر أسبوع مؤرشف في هذا الشهر');
  return [`refresh:monthly:${month}`];
}
