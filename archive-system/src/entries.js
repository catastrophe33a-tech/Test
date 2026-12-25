import { bad, conflict, id, json, missing, readJson, text } from './http.js';
import { dayIndex, isDay, isFriday, showDay, weekDays, weekStart } from '../public/js/dates.js';
import { logStatement, notifyStatement } from './audit.js';
import { normalize } from './search.js';
import { storeReport } from './reports.js';

const MAX_ITEMS = 40;
export const REPORT_TITLE = 'التقرير اليومي';
const REPORT_CATEGORY = 'تقرير يومي';

// Entries with their items and files. `where` is written in this code only, values go through `binds`.
export async function loadEntries(db, where, binds) {
  const inside = `(SELECT e.id FROM entries e WHERE ${where})`;
  const [entries, items, files] = await db.batch([
    db.prepare(`SELECT e.*, u.name AS user_name, t.name AS team_name, r.name AS reviewer
      FROM entries e JOIN users u ON u.id = e.user_id JOIN teams t ON t.id = e.team_id LEFT JOIN users r ON r.id = e.reviewed_by
      WHERE ${where} ORDER BY e.day, e.user_id`).bind(...binds),
    db.prepare(`SELECT * FROM entry_items WHERE entry_id IN ${inside} ORDER BY entry_id, position`).bind(...binds),
    db.prepare(`SELECT id, entry_id, item_id, name, mime, size FROM attachments WHERE removed_at IS NULL AND entry_id IN ${inside} ORDER BY id`).bind(...binds)
  ]);
  const itemKey = (entry, item) => `${entry}/${item}`;
  const filesOf = Map.groupBy(files.results, file => itemKey(file.entry_id, file.item_id));
  const itemsOf = Map.groupBy(items.results, item => item.entry_id);
  return entries.results.map(row => ({
    id: row.id, rev: row.rev, day: row.day, week: row.week, status: row.status, version: row.version,
    userId: row.user_id, user: row.user_name, teamId: row.team_id, team: row.team_name,
    notes: row.notes, reply: row.reply, reviewNote: row.review_note, reviewer: row.reviewer,
    submittedAt: row.submitted_at, reviewedAt: row.reviewed_at, updatedAt: row.updated_at,
    items: (itemsOf.get(row.id) ?? []).map(item => ({
      id: item.id, kind: item.kind, title: item.title, detail: item.detail, ref: item.ref, category: item.category,
      files: (filesOf.get(itemKey(row.id, item.id)) ?? []).map(({ id, name, mime, size }) => ({ id, name, mime, size }))
    }))
  }));
}

const loadEntry = async (db, entryId) => (await loadEntries(db, 'e.id = ?', [entryId]))[0];
export const isArchived = async (db, week) => Boolean(await db.prepare('SELECT 1 FROM weeks WHERE start = ?').bind(week).first());

// What a version keeps.
const contentOf = entry => JSON.stringify({
  notes: entry.notes,
  items: entry.items.map(({ id, kind, title, detail, ref, category, files }) => ({ id, kind, title, detail, ref, category, files }))
});

function checkItems(items) {
  if (!Array.isArray(items) || items.length > MAX_ITEMS) throw bad(`الحد الأعلى ${MAX_ITEMS} بنداً في اليوم الواحد.`);
  const seen = new Set();
  return items.map(item => {
    if (!item || typeof item !== 'object' || !/^[A-Za-z0-9-]{8,40}$/.test(item.id) || seen.has(item.id)) throw bad('أحد البنود غير صحيح. حدّث الصفحة وحاول من جديد.');
    if (!['report', 'task', 'document'].includes(item.kind)) throw bad('نوع البند غير معروف.');
    seen.add(item.id);
    if (item.kind === 'report') {
      if (items.filter(other => other?.kind === 'report').length > 1) throw bad('اليوم له تقرير واحد.');
      return { id: item.id, kind: 'report', title: REPORT_TITLE, detail: text(item.detail, 'نص التقرير', { min: 1, max: 8000, lines: true }), ref: '', category: REPORT_CATEGORY };
    }
    const isDocument = item.kind === 'document';
    return {
      id: item.id, kind: item.kind,
      title: text(item.title, isDocument ? 'عنوان الوثيقة' : 'المهمة', { min: 1, max: 200 }),
      detail: text(item.detail, 'التفاصيل', { max: 2000, lines: true }),
      ref: isDocument ? text(item.ref, 'رقم الوثيقة', { max: 60 }) : '',
      category: isDocument ? text(item.category, 'التصنيف', { max: 40 }) : ''
    };
  });
}

const searchText = (name, items, notes) => normalize([name, ...items.flatMap(item => [item.title, item.ref, item.category, item.detail]), notes].join(' '));

// Every write marks the entry with a fresh `op`. The rest of its batch runs only where that mark is in place.
const won = (entryId, op) => ({ sql: 'EXISTS (SELECT 1 FROM entries WHERE id = ? AND op = ?)', binds: [entryId, op] });

const itemStatements = (db, where, items) => [
  db.prepare(`DELETE FROM entry_items WHERE entry_id = (SELECT id FROM entries WHERE ${where.sql})`).bind(...where.binds),
  ...items.map((item, position) => db.prepare(`INSERT INTO entry_items (entry_id, id, kind, title, detail, ref, category, position)
    SELECT id, ?, ?, ?, ?, ?, ?, ? FROM entries WHERE ${where.sql}`)
    .bind(item.id, item.kind, item.title, item.detail, item.ref, item.category, position, ...where.binds))
];

const CHANGED = () => conflict('تغيّر هذا التسجيل منذ فتحته. حدّثه ثم حاول من جديد.', 'changed');
const ARCHIVED = () => conflict('هذا الأسبوع مؤرشف ومقفل.', 'week_archived');

function checkOpenDay(ctx, day) {
  if (!isDay(day)) throw bad('التاريخ غير صحيح.');
  if (isFriday(day)) throw bad('الجمعة خارج أسبوع التسجيل.');
  if (day > ctx.today) throw bad('لا يمكن التسجيل ليوم لم يأتِ بعد.');
  if (day < ctx.user.start_day) throw bad('هذا اليوم قبل بداية عملك في النظام.');
}

const ownEntry = async (ctx, day) => (await loadEntries(ctx.db, 'e.user_id = ? AND e.day = ?', [ctx.user.id, day]))[0];

async function myWeek(ctx) {
  const asked = ctx.query.get('week') ?? ctx.today;
  if (!isDay(asked)) throw bad('التاريخ غير صحيح.');
  const start = weekStart(asked);
  const [archived, team, returned] = await ctx.db.batch([
    ctx.db.prepare('SELECT 1 FROM weeks WHERE start = ?').bind(start),
    ctx.db.prepare('SELECT expected_days FROM teams WHERE id = ?').bind(ctx.user.team_id),
    ctx.db.prepare("SELECT day FROM entries WHERE user_id = ? AND status = 'returned' AND week NOT IN (SELECT start FROM weeks) ORDER BY day").bind(ctx.user.id)
  ]);
  const entries = await loadEntries(ctx.db, 'e.user_id = ? AND e.week = ?', [ctx.user.id, start]);
  const expected = team.results[0].expected_days.split(',').map(Number);
  return json({
    start,
    archived: archived.results.length > 0,
    returned: returned.results.map(row => row.day),
    startDay: ctx.user.start_day,
    days: weekDays(start).map(day => ({
      day,
      expected: expected.includes(dayIndex(day)) && day >= ctx.user.start_day,
      open: !archived.results.length && day <= ctx.today && day >= ctx.user.start_day,
      entry: entries.find(entry => entry.day === day) ?? null
    }))
  });
}

async function saveMine(ctx) {
  const { db, user, now, params: { day } } = ctx;
  checkOpenDay(ctx, day);
  const body = await readJson(ctx.request);
  const items = checkItems(body.items);
  const notes = text(body.notes, 'الملاحظات', { max: 4000, lines: true });
  const reply = text(body.reply, 'الرد', { max: 1000, lines: true });
  const submit = body.submit === true;
  if (submit && !items.length) throw bad('اكتب تقرير اليوم قبل الإرسال.', 'empty');

  const week = weekStart(day);
  const current = await ownEntry(ctx, day);
  if (await isArchived(db, week)) throw ARCHIVED();
  if (current?.status === 'approved') throw conflict('هذا التسجيل معتمد. التصحيح عند المدير.', 'approved');
  if ((current?.rev ?? 0) !== body.rev) throw CHANGED();

  const op = crypto.randomUUID();
  const status = submit ? 'pending' : current?.status === 'returned' ? 'returned' : 'draft';
  const search = searchText(user.name, items, notes);
  const where = { sql: 'user_id = ? AND day = ? AND op = ?', binds: [user.id, day, op] };
  const write = current
    ? db.prepare(`UPDATE entries SET team_id = ?, status = ?, notes = ?, reply = ?, search = ?, rev = rev + 1, op = ?,
        submitted_at = CASE WHEN ? THEN ? ELSE submitted_at END, updated_at = ?
        WHERE id = ? AND rev = ? AND status <> 'approved'`)
      .bind(user.team_id, status, notes, reply, search, op, Number(submit), now, now, current.id, current.rev)
    : db.prepare(`INSERT INTO entries (user_id, team_id, day, week, status, notes, reply, search, op, submitted_at, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (user_id, day) DO NOTHING`)
      .bind(user.id, user.team_id, day, week, status, notes, reply, search, op, submit ? now : null, now, now);

  const kept = new Set(items.map(item => item.id));
  const dropped = (current?.items ?? []).filter(item => !kept.has(item.id)).flatMap(item => item.files);
  const guard = { sql: `EXISTS (SELECT 1 FROM entries WHERE ${where.sql})`, binds: where.binds };
  const [written, ...rest] = await db.batch([
    write,
    ...dropped.map(file => dropFile(ctx, current, file.id, guard)),
    ...itemStatements(db, where, items),
    ...(submit ? [logStatement(ctx, 'entry_sent', showDay(day), '', guard)] : [])
  ]);
  if (!written.meta.changes) throw CHANGED();
  await purge(ctx, rest.slice(0, dropped.length).flatMap(result => result.results ?? []));
  return json({ entry: await ownEntry(ctx, day) });
}

// A file that was never sent for approval is really deleted. One that was sent is only taken off the entry.
export const dropFile = (ctx, entry, fileId, guard = { sql: '1', binds: [] }) => entry.submittedAt
  ? ctx.db.prepare(`UPDATE attachments SET removed_at = ? WHERE id = ? AND ${guard.sql}`).bind(ctx.now, fileId, ...guard.binds)
  : ctx.db.prepare(`DELETE FROM attachments WHERE id = ? AND ${guard.sql} RETURNING r2_key`).bind(fileId, ...guard.binds);

// The rows a delete returned say what to remove from storage.
export async function purge(ctx, rows) {
  const keys = rows.map(row => row.r2_key).filter(Boolean);
  if (keys.length) await ctx.env.FILES.delete(keys);
}

async function reviewList(ctx) {
  return json({ entries: await loadEntries(ctx.db, "e.status = 'pending'", []) });
}

async function visibleEntry(ctx) {
  const entry = await loadEntry(ctx.db, id(ctx.params.id));
  if (!entry || (entry.status !== 'pending' && entry.status !== 'approved')) throw missing('التسجيل غير متاح.');
  return entry;
}

async function showEntry(ctx) {
  const entry = await visibleEntry(ctx);
  const { results } = await ctx.db.prepare(`SELECT v.version, v.content, v.reason, v.changed_at AS at, u.name AS by
    FROM entry_versions v JOIN users u ON u.id = v.changed_by WHERE v.entry_id = ? ORDER BY v.version DESC`).bind(entry.id).all();
  return json({ entry: { ...entry, versions: results.map(row => ({ ...row, content: JSON.parse(row.content) })) } });
}

const versionStatement = (ctx, entry, version, content, reason, guard) => ctx.db.prepare(`INSERT INTO entry_versions
    (entry_id, version, content, reason, changed_by, changed_at) SELECT ?, ?, ?, ?, ?, ? WHERE ${guard.sql}`)
  .bind(entry.id, version, content, reason, ctx.user.id, ctx.now, ...guard.binds);

const target = entry => `${entry.user} ${showDay(entry.day)}`;

async function approve(ctx) {
  const { rev } = await readJson(ctx.request);
  const entry = await visibleEntry(ctx);
  if (entry.status !== 'pending' || entry.rev !== rev) throw CHANGED();
  const op = crypto.randomUUID();
  const guard = won(entry.id, op);
  const [written] = await ctx.db.batch([
    ctx.db.prepare(`UPDATE entries SET status = 'approved', version = 1, rev = rev + 1, op = ?, reviewed_at = ?, reviewed_by = ?
      WHERE id = ? AND rev = ? AND status = 'pending'`).bind(op, ctx.now, ctx.user.id, entry.id, rev),
    versionStatement(ctx, entry, 1, contentOf(entry), 'اعتماد', guard),
    logStatement(ctx, 'entry_approved', target(entry), '', guard),
    notifyStatement(ctx, entry.userId, `اعتمد المدير تسجيل ${showDay(entry.day)}.`, `day-${entry.day}`, guard)
  ]);
  if (!written.meta.changes) throw CHANGED();
  return json({ ok: true });
}

async function sendBack(ctx) {
  const body = await readJson(ctx.request);
  const note = text(body.note, 'الملاحظة', { min: 3, max: 1000, lines: true });
  const entry = await visibleEntry(ctx);
  if (entry.status !== 'pending' || entry.rev !== body.rev) throw CHANGED();
  const op = crypto.randomUUID();
  const guard = won(entry.id, op);
  const [written] = await ctx.db.batch([
    ctx.db.prepare(`UPDATE entries SET status = 'returned', review_note = ?, reply = '', rev = rev + 1, op = ?, reviewed_at = ?, reviewed_by = ?
      WHERE id = ? AND rev = ? AND status = 'pending'`).bind(note, op, ctx.now, ctx.user.id, entry.id, body.rev),
    logStatement(ctx, 'entry_returned', target(entry), '', guard),
    notifyStatement(ctx, entry.userId, `أعاد المدير تسجيل ${showDay(entry.day)}: ${note}`, `day-${entry.day}`, guard)
  ]);
  if (!written.meta.changes) throw CHANGED();
  return json({ ok: true });
}

async function correct(ctx) {
  const { db } = ctx;
  const body = await readJson(ctx.request);
  const reason = text(body.reason, 'سبب التصحيح', { min: 3, max: 500, lines: true });
  const items = checkItems(body.items);
  if (!items.length) throw bad('يبقى في التسجيل بند واحد على الأقل.', 'empty');
  const notes = text(body.notes, 'الملاحظات', { max: 4000, lines: true });
  const entry = await visibleEntry(ctx);
  if (entry.status !== 'approved') throw conflict('هذا التسجيل غير معتمد بعد. أعده إلى صاحبه بدل تصحيحه.', 'not_approved');
  if (entry.rev !== body.rev) throw CHANGED();

  const filesOf = new Map(entry.items.map(item => [item.id, item.files]));
  const next = { notes, items: items.map(item => ({ ...item, files: filesOf.get(item.id) ?? [] })) };
  const dropped = entry.items.filter(item => !items.some(({ id }) => id === item.id)).flatMap(item => item.files);
  const op = crypto.randomUUID();
  const guard = won(entry.id, op);
  const version = entry.version + 1;
  const [written] = await db.batch([
    db.prepare(`UPDATE entries SET notes = ?, search = ?, version = ?, rev = rev + 1, op = ?, updated_at = ? WHERE id = ? AND rev = ? AND status = 'approved'`)
      .bind(notes, searchText(entry.user, items, notes), version, op, ctx.now, entry.id, body.rev),
    ...itemStatements(db, { sql: 'id = ? AND op = ?', binds: [entry.id, op] }, items),
    ...dropped.map(file => dropFile(ctx, entry, file.id, guard)),
    versionStatement(ctx, entry, version, contentOf(next), reason, guard),
    logStatement(ctx, 'entry_corrected', target(entry), `النسخة ${version}`, guard),
    notifyStatement(ctx, entry.userId, `صحّح المدير تسجيل ${showDay(entry.day)}. السبب: ${reason}`, `day-${entry.day}`, guard)
  ]);
  if (!written.meta.changes) throw CHANGED();
  // The correction is saved by now. If making the new files fails, the hourly run makes them.
  if (await isArchived(db, entry.week)) {
    try {
      await storeReport(ctx, 'weekly', entry.week, `تصحيح ${target(entry)}: ${reason}`);
    } catch (error) {
      console.error(error);
    }
  }
  return json({ ok: true, version });
}

const readers = ['manager', 'archivist', 'founder'];
export const entryRoutes = [
  { method: 'GET', path: '/api/my/week', roles: ['registrar'], run: myWeek },
  { method: 'PUT', path: '/api/my/entries/:day', roles: ['registrar'], run: saveMine },
  { method: 'GET', path: '/api/review', roles: ['manager'], run: reviewList },
  { method: 'GET', path: '/api/entries/:id', roles: readers, run: showEntry },
  { method: 'POST', path: '/api/entries/:id/approve', roles: ['manager'], run: approve },
  { method: 'POST', path: '/api/entries/:id/return', roles: ['manager'], run: sendBack },
  { method: 'POST', path: '/api/entries/:id/correct', roles: ['manager'], run: correct }
];
