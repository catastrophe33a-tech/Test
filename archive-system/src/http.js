export class HttpError extends Error {
  constructor(status, code, message, extra) {
    super(message);
    Object.assign(this, { status, code, extra });
  }
}

export const bad = (message, code = 'bad_input') => new HttpError(400, code, message);
export const forbidden = (message = 'هذا الحساب لا يملك صلاحية لهذا الإجراء.', code = 'forbidden') => new HttpError(403, code, message);
export const missing = (message = 'غير موجود.') => new HttpError(404, 'not_found', message);
export const conflict = (message, code = 'conflict') => new HttpError(409, code, message);

export const json = (data, { status = 200, headers = {} } = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers }
});

const MAX_JSON = 256 * 1024;

export async function readJson(request) {
  if (!(request.headers.get('content-type') || '').startsWith('application/json')) throw bad('صيغة الطلب غير صحيحة.');
  const raw = await request.text();
  if (raw.length > MAX_JSON) throw new HttpError(413, 'too_large', 'النص أطول من المسموح.');
  let body;
  try { body = JSON.parse(raw); } catch { throw bad('صيغة الطلب غير صحيحة.'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('صيغة الطلب غير صحيحة.');
  return body;
}

// A trimmed string of at most `max` characters. Control characters other than line breaks are dropped.
export function text(value, label, { max, min = 0, lines = false } = {}) {
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string') throw bad(`${label}: قيمة غير صحيحة.`);
  // eslint-disable-next-line no-control-regex
  const clean = value.replace(/\r\n?/g, '\n').replace(lines ? /[\u0000-\u0009\u000b-\u001f\u007f]/g : /[\u0000-\u001f\u007f]/g, ' ').trim();
  if (clean.length < min) throw bad(min === 1 ? `${label}: هذا الحقل مطلوب.` : `${label}: اكتب ${min} أحرف على الأقل.`);
  if (clean.length > max) throw bad(`${label}: الحد الأعلى ${max} حرف.`);
  return clean;
}

export function id(value) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1) throw missing();
  return number;
}
