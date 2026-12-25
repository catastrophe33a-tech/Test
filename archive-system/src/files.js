import { HttpError, bad, conflict, id, json, missing } from './http.js';
import { isDay } from '../public/js/dates.js';
import { dropFile, loadEntries, purge } from './entries.js';

const MAX_SIZE = 10 * 1024 * 1024;
const MAX_FILES = 12;
const tooLarge = () => new HttpError(413, 'too_large', 'حجم الملف أكبر من 10 MB.');

const KINDS = [
  { mime: 'application/pdf', ending: '.pdf', others: [], first: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  { mime: 'image/png', ending: '.png', others: [], first: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mime: 'image/jpeg', ending: '.jpg', others: ['.jpeg'], first: [0xff, 0xd8, 0xff] }
];
const kindOf = bytes => KINDS.find(kind => kind.first.every((byte, i) => bytes[i] === byte));

function fileName(header, kind) {
  let name;
  try { name = decodeURIComponent(header || ''); } catch { name = ''; }
  // eslint-disable-next-line no-control-regex
  name = name.replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069"\\/:*?<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(-120) || 'ملف';
  const lower = name.toLowerCase();
  return [kind.ending, ...kind.others].some(ending => lower.endsWith(ending)) ? name : name + kind.ending;
}

async function openEntry(ctx, where, binds) {
  const [entry] = await loadEntries(ctx.db, `e.user_id = ? AND ${where}`, [ctx.user.id, ...binds]);
  if (!entry) throw missing('التسجيل غير موجود.');
  if (entry.status !== 'draft' && entry.status !== 'returned') throw conflict('التسجيل مُرسل. افتحه للتعديل أولاً.', 'not_open');
  if (await ctx.db.prepare('SELECT 1 FROM weeks WHERE start = ?').bind(entry.week).first()) throw conflict('هذا الأسبوع مؤرشف ومقفل.', 'week_archived');
  return entry;
}

async function upload(ctx) {
  const { request, db, env, params: { day } } = ctx;
  if (!isDay(day)) throw bad('التاريخ غير صحيح.');
  const sha256 = request.headers.get('x-file-sha256') ?? '';
  if (!/^[0-9a-f]{64}$/.test(sha256)) throw bad('بصمة الملف ناقصة. حدّث الصفحة وحاول من جديد.');
  if (Number(request.headers.get('content-length')) > MAX_SIZE) throw tooLarge();
  const entry = await openEntry(ctx, 'e.day = ?', [day]);
  const item = entry.items.find(candidate => candidate.id === ctx.query.get('item') && candidate.kind === 'document');
  if (!item) throw missing('احفظ الوثيقة أولاً ثم أرفق الملف.');
  if (entry.items.flatMap(({ files }) => files).length >= MAX_FILES) throw bad(`الحد الأعلى ${MAX_FILES} ملفاً في اليوم الواحد.`);

  // The file goes straight to storage under a name nobody is given, so the server never holds all of it.
  // Storage compares the SHA-256. Only then are the first bytes read back and the type decided.
  const holding = `files/${crypto.randomUUID()}`;
  const remove = () => env.FILES.delete(holding);
  let object;
  try {
    object = await env.FILES.put(holding, request.body ?? new Uint8Array(0), { sha256 });
  } catch (error) {
    if (/checksum|sha-?256/i.test(error?.message)) throw bad('الملف لم يصل كاملاً. حاول من جديد.', 'checksum');
    if (/known length/i.test(error?.message)) throw new HttpError(411, 'length', 'حجم الملف غير معروف.');
    throw error;
  }
  if (!object.size) { await remove(); throw bad('الملف فارغ.'); }
  if (object.size > MAX_SIZE) { await remove(); throw tooLarge(); }
  const start = await env.FILES.get(holding, { range: { offset: 0, length: Math.min(8, object.size) } });
  const kind = kindOf(new Uint8Array(await start.arrayBuffer()));
  if (!kind) { await remove(); throw new HttpError(415, 'file_type', 'الملفات المقبولة: PDF أو PNG أو JPG فقط.'); }

  const op = crypto.randomUUID();
  const [written] = await db.batch([
    db.prepare(`UPDATE entries SET rev = rev + 1, op = ?, updated_at = ? WHERE id = ? AND rev = ? AND status IN ('draft', 'returned')`)
      .bind(op, ctx.now, entry.id, entry.rev),
    db.prepare(`INSERT INTO attachments (entry_id, item_id, name, mime, size, sha256, r2_key, created_at)
      SELECT id, ?, ?, ?, ?, ?, ?, ? FROM entries WHERE id = ? AND op = ?`)
      .bind(item.id, fileName(request.headers.get('x-file-name'), kind), kind.mime, object.size, sha256, holding, ctx.now, entry.id, op)
  ]);
  if (!written.meta.changes) { await remove(); throw conflict('تغيّر هذا التسجيل منذ فتحته. حدّثه ثم حاول من جديد.', 'changed'); }
  return json({ entry: (await loadEntries(db, 'e.id = ?', [entry.id]))[0] }, { status: 201 });
}

async function removeMine(ctx) {
  const fileId = id(ctx.params.id);
  const entry = await openEntry(ctx, 'e.id = (SELECT entry_id FROM attachments WHERE id = ? AND removed_at IS NULL)', [fileId]);
  const op = crypto.randomUUID();
  const guard = { sql: 'EXISTS (SELECT 1 FROM entries WHERE id = ? AND op = ?)', binds: [entry.id, op] };
  const [written, dropped] = await ctx.db.batch([
    ctx.db.prepare(`UPDATE entries SET rev = rev + 1, op = ?, updated_at = ? WHERE id = ? AND rev = ? AND status IN ('draft', 'returned')`)
      .bind(op, ctx.now, entry.id, entry.rev),
    dropFile(ctx, entry, fileId, guard)
  ]);
  if (!written.meta.changes) throw conflict('تغيّر هذا التسجيل منذ فتحته. حدّثه ثم حاول من جديد.', 'changed');
  await purge(ctx, dropped.results);
  return json({ entry: (await loadEntries(ctx.db, 'e.id = ?', [entry.id]))[0] });
}

async function show(ctx) {
  const file = await ctx.db.prepare(`SELECT a.*, e.user_id, e.status FROM attachments a JOIN entries e ON e.id = a.entry_id WHERE a.id = ?`)
    .bind(id(ctx.params.id)).first();
  const allowed = file && (ctx.user.role === 'registrar'
    ? file.user_id === ctx.user.id
    : file.status === 'pending' || file.status === 'approved');
  if (!allowed) throw missing('الملف غير متاح.');
  const object = await ctx.env.FILES.get(file.r2_key);
  if (!object) throw missing('الملف غير موجود في التخزين.');
  const place = file.mime === 'application/pdf' ? 'attachment' : 'inline';
  return new Response(object.body, {
    headers: {
      'content-type': file.mime,
      'content-length': String(object.size),
      'content-disposition': `${place}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      'content-security-policy': "default-src 'none'; sandbox",
      'x-content-type-options': 'nosniff',
      'cache-control': 'private, no-store'
    }
  });
}

export const fileRoutes = [
  { method: 'POST', path: '/api/my/entries/:day/files', roles: ['registrar'], run: upload },
  { method: 'DELETE', path: '/api/my/files/:id', roles: ['registrar'], run: removeMine },
  { method: 'GET', path: '/api/files/:id', roles: ['registrar', 'manager', 'archivist', 'founder'], run: show }
];
