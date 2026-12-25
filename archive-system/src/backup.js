import { HttpError, bad, conflict, id, json, missing, readJson } from './http.js';
import { sha256Hex } from '../public/js/password.js';
import { logStatement } from './audit.js';
import { checkOwnPassword } from './auth.js';

// In the order a restore needs: rows come after the rows they point to, and weeks after the entries they lock.
// Left out: sessions, login_attempts and login_addresses, which mean nothing in a copy.
export const TABLES = [
  'settings', 'teams', 'users', 'entries', 'entry_items', 'attachments', 'entry_versions', 'weeks', 'week_roster',
  'missing_notes', 'report_files', 'report_comments', 'notifications', 'audit_log', 'backups', 'job_runs'
];

const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/** Copies every table, as it stood at one moment, to storage. Attached files are already there and are not copied. */
export async function createBackup(ctx) {
  const results = await ctx.db.batch(TABLES.map(table => ctx.db.prepare(`SELECT * FROM ${table}`)));
  const tables = Object.fromEntries(TABLES.map((table, i) => {
    const rows = results[i].results;
    const columns = rows.length ? Object.keys(rows[0]) : [];
    return [table, { columns, rows: rows.map(row => columns.map(column => row[column])) }];
  }));
  const counts = Object.fromEntries(TABLES.map(table => [table, tables[table].rows.length]));
  const bytes = await pipe(new TextEncoder().encode(JSON.stringify({ format: 1, at: ctx.now, tables })), new CompressionStream('gzip'));
  const sha256 = await sha256Hex(bytes);
  const key = `backups/${ctx.today}-${crypto.randomUUID()}.json.gz`;
  await ctx.env.FILES.put(key, bytes, { sha256 });
  const [made] = await ctx.db.batch([
    ctx.db.prepare('INSERT INTO backups (r2_key, sha256, size, counts, created_at) VALUES (?, ?, ?, ?, ?)').bind(key, sha256, bytes.length, JSON.stringify(counts), ctx.now),
    logStatement(ctx, 'backup_made', ctx.today)
  ]);
  return made.meta.last_row_id;
}

const readWhole = async bytes => JSON.parse(new TextDecoder().decode(await pipe(bytes, new DecompressionStream('gzip'))));
const read = async bytes => (await readWhole(bytes)).tables;

/** Reads a backup back and compares it with what was recorded when it was made. Returns '' or what is wrong. */
async function problem(ctx, backup) {
  const object = await ctx.env.FILES.get(backup.r2_key);
  if (!object) return 'ملف النسخة غير موجود في التخزين.';
  const bytes = new Uint8Array(await object.arrayBuffer());
  if (await sha256Hex(bytes) !== backup.sha256) return 'تغيّر ملف النسخة عمّا حُفظ.';
  try {
    const tables = await read(bytes);
    const wrong = Object.entries(JSON.parse(backup.counts)).filter(([table, count]) => tables[table]?.rows.length !== count);
    return wrong.length ? `عدد الصفوف لا يطابق في: ${wrong.map(([table]) => table).join('، ')}` : '';
  } catch {
    return 'تعذرت قراءة ملف النسخة.';
  }
}

const STEP = 100;

/**
 * Fills an empty, migrated database from a backup.
 * The audit log is only ever added to: rows already there stay, and the copy's rows come after them with new numbers.
 */
export async function restoreInto(db, bytes) {
  const tables = typeof bytes === 'object' && !ArrayBuffer.isView(bytes) ? bytes : await read(bytes);
  const { n: logged } = await db.prepare('SELECT COUNT(*) AS n FROM audit_log').first();
  for (const table of TABLES) {
    const { rows } = tables[table];
    let { columns } = tables[table];
    let pick = row => row;
    if (table === 'audit_log' && logged) {
      const keep = columns.map((column, i) => column === 'id' ? -1 : i).filter(i => i >= 0);
      columns = keep.map(i => columns[i]);
      pick = row => keep.map(i => row[i]);
    }
    const sql = `INSERT OR REPLACE INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`;
    for (let i = 0; i < rows.length; i += STEP) await db.batch(rows.slice(i, i + STEP).map(row => db.prepare(sql).bind(...pick(row))));
  }
}

const PREFIX = 'backups/';
const FILE = /^[\w.-]{1,120}\.json\.gz$/;

// A database is new when it holds nothing but the account of the person signed in, and what the hourly run did on its own.
async function isNew(ctx) {
  const row = await ctx.db.prepare(`SELECT (SELECT COUNT(*) FROM teams) + (SELECT COUNT(*) FROM entries) + (SELECT COUNT(*) FROM weeks)
    + (SELECT COUNT(*) FROM report_files) + (SELECT COUNT(*) FROM users WHERE id <> ?) AS n`).bind(ctx.user.id).first();
  return row.n === 0;
}

/** Every backup file in storage, newest first. A new database has no list of its own, so this reads storage itself. */
async function storedFiles(ctx) {
  const files = [];
  let cursor;
  do {
    const page = await ctx.env.FILES.list({ prefix: PREFIX, cursor });
    for (const object of page.objects) files.push({ file: object.key.slice(PREFIX.length), size: object.size, at: object.uploaded ? new Date(object.uploaded).getTime() : null });
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return files.sort((a, b) => b.file.localeCompare(a.file));
}

async function restorable(ctx) {
  return json({ isNew: await isNew(ctx), files: await storedFiles(ctx) });
}

const NOT_NEW = 'الاسترجاع يعمل فقط على قاعدة بيانات جديدة فارغة، حتى لا يمسح سجلاً أو أسبوعاً مؤرشفاً. هذه القاعدة فيها بيانات.';

/** Fills a new database from a backup file in storage. Ends with everyone signed out, to sign in with the accounts from the copy. */
async function restore(ctx) {
  const body = await readJson(ctx.request);
  await checkOwnPassword(ctx, body.secret);
  if (typeof body.file !== 'string' || !FILE.test(body.file)) throw bad('اختر ملف نسخة.');
  if (!await isNew(ctx)) throw conflict(NOT_NEW, 'not_new');

  const object = await ctx.env.FILES.get(PREFIX + body.file);
  if (!object) throw missing('ملف النسخة غير موجود في التخزين.');
  const bytes = new Uint8Array(await object.arrayBuffer());
  const kept = object.checksums?.sha256;
  if (kept && toHexBytes(kept) !== await sha256Hex(bytes)) throw bad('تغيّر ملف النسخة عمّا حُفظ، فلم يُسترجع.', 'changed');
  let tables, at;
  try {
    ({ tables, at } = await readWhole(bytes));
    if (!TABLES.every(table => Array.isArray(tables[table]?.columns) && Array.isArray(tables[table]?.rows))) throw new Error('incomplete');
  } catch {
    throw bad('تعذرت قراءة ملف النسخة، فلم يُسترجع شيء.', 'unreadable');
  }
  const users = tables.users;
  const [role, active] = ['role', 'active'].map(column => users.columns.indexOf(column));
  if (!users.rows.some(row => row[role] === 'tech' && row[active] === 1)) throw bad('هذه النسخة ليس فيها حساب مدير تقني فعّال، فلن يستطيع أحد إدارة النظام بعدها.', 'no_tech');

  // Rows of the new database that the copy replaces. The audit log and stored reports cannot be removed, and a new database has no reports.
  const { db } = ctx;
  await db.batch(['sessions', 'login_attempts', 'notifications', 'backups', 'job_runs', 'users', 'settings'].map(table => db.prepare(`DELETE FROM ${table}`)));
  try {
    await restoreInto(db, tables);
  } catch (error) {
    console.error(error);
    throw new HttpError(500, 'restore_failed', 'توقف الاسترجاع في منتصفه. أنشئ قاعدة بيانات جديدة فارغة وحاول من جديد.');
  }
  // A copy never lists itself, because its row is written after it is made. It goes back on the list, checked.
  const counts = Object.fromEntries(TABLES.map(table => [table, tables[table].rows.length]));
  await db.batch([
    db.prepare(`INSERT OR IGNORE INTO backups (r2_key, sha256, size, counts, created_at, checked_at, check_result) VALUES (?, ?, ?, ?, ?, ?, '')`)
      .bind(PREFIX + body.file, await sha256Hex(bytes), bytes.length, JSON.stringify(counts), Number(at) || ctx.now, ctx.now),
    logStatement(ctx, 'backup_restored', body.file, `${Object.values(counts).reduce((sum, count) => sum + count, 0)} صفاً`)
  ]);
  return json({ ok: true }, { headers: ctx.session.headers('') });
}

const toHexBytes = buffer => Array.from(new Uint8Array(buffer), b => b.toString(16).padStart(2, '0')).join('');

/** The backup file itself, to keep a copy somewhere else. */
async function download(ctx) {
  const backup = await ctx.db.prepare('SELECT r2_key, created_at FROM backups WHERE id = ?').bind(id(ctx.params.id)).first();
  const object = backup && await ctx.env.FILES.get(backup.r2_key);
  if (!object) throw missing('ملف النسخة غير موجود في التخزين.');
  await logStatement(ctx, 'backup_downloaded', backup.r2_key.slice(PREFIX.length)).run();
  return new Response(await object.arrayBuffer(), {
    headers: {
      'content-type': 'application/gzip', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff',
      'content-disposition': `attachment; filename="${backup.r2_key.slice(PREFIX.length)}"`
    }
  });
}

async function list(ctx) {
  const { results } = await ctx.db.prepare('SELECT id, size, counts, created_at AS at, checked_at AS checkedAt, check_result FROM backups ORDER BY id DESC LIMIT 30').all();
  return json({
    backups: results.map(({ counts, check_result: result, ...row }) => ({
      ...row, rows: Object.values(JSON.parse(counts)).reduce((sum, count) => sum + count, 0), ok: result === null ? null : result === '', problem: result || ''
    }))
  });
}

async function verify(ctx) {
  const backup = await ctx.db.prepare('SELECT * FROM backups WHERE id = ?').bind(id(ctx.params.id)).first();
  if (!backup) throw missing('النسخة غير موجودة.');
  const result = await problem(ctx, backup);
  await ctx.db.batch([
    ctx.db.prepare('UPDATE backups SET checked_at = ?, check_result = ? WHERE id = ?').bind(ctx.now, result, backup.id),
    logStatement(ctx, 'backup_checked', String(backup.id), result || 'سليمة')
  ]);
  return json({ ok: !result, problem: result });
}

export const backupRoutes = [
  { method: 'GET', path: '/api/admin/backups', roles: ['tech'], run: list },
  { method: 'POST', path: '/api/admin/backups', roles: ['tech'], run: async ctx => json({ id: await createBackup(ctx) }, { status: 201 }) },
  { method: 'POST', path: '/api/admin/backups/:id/verify', roles: ['tech'], run: verify },
  { method: 'GET', path: '/api/admin/backups/:id/file', roles: ['tech'], run: download },
  { method: 'GET', path: '/api/admin/restore', roles: ['tech'], run: restorable },
  { method: 'POST', path: '/api/admin/restore', roles: ['tech'], run: restore }
];
