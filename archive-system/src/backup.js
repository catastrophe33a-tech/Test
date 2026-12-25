import { id, json, missing } from './http.js';
import { sha256Hex } from '../public/js/password.js';
import { logStatement } from './audit.js';

// In the order a restore needs: rows come after the rows they point to, and weeks after the entries they lock.
// Left out: sessions and login_attempts, which mean nothing in a copy.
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

async function read(bytes) {
  return JSON.parse(new TextDecoder().decode(await pipe(bytes, new DecompressionStream('gzip')))).tables;
}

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

/** Fills an empty, migrated database from a backup. */
export async function restoreInto(db, bytes) {
  const tables = await read(bytes);
  for (const table of TABLES) {
    const { columns, rows } = tables[table];
    const sql = `INSERT OR REPLACE INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`;
    for (let i = 0; i < rows.length; i += STEP) await db.batch(rows.slice(i, i + STEP).map(row => db.prepare(sql).bind(...row)));
  }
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
  { method: 'POST', path: '/api/admin/backups/:id/verify', roles: ['tech'], run: verify }
];
