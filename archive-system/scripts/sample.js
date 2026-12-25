// Made-up people and work for trying the system. Used by scripts/seed-local.js and the trial page, never by the server.
import { addDays, dayIndex, localNow, weekStart } from '../public/js/dates.js';
import { hashSecret } from '../src/auth.js';
import { createApp } from '../src/app.js';

const ZONE = 'Asia/Baghdad';
const TEAMS = [['الفريق الميداني', '0,1,2,3,4,5'], ['الفريق الإعلامي', '0,1,2,3,4,5'], ['الفريق التقني', '0,1,2,3,4']];
export const ACCOUNTS = [
  { username: 'registrar', name: 'سارة', role: 'registrar', team: 1, title: 'صاحب مهمة تسجيل', about: 'يكتب تقرير يومه ويرفق ملفاته' },
  { username: 'manager', name: 'أبو كرم', role: 'manager', title: 'المدير', about: 'يعتمد أو يعيد، ويرى التقارير الثلاثة' },
  { username: 'archivist', name: 'هدى', role: 'archivist', title: 'المؤرشف', about: 'يتابع النواقص ويقفل الأسبوع' },
  { username: 'founder', name: 'أم ليث', role: 'founder', title: 'المؤسس', about: 'يقرأ التقارير والأرشيف' },
  { username: 'tech', name: 'ياسر', role: 'tech', title: 'المدير التقني', about: 'الحسابات والفرق والسجل والنسخ' }
];
const OTHERS = [['ali', 'علي', 1], ['noor', 'نور', 1], ['zainab', 'زينب', 2], ['mustafa', 'مصطفى', 2], ['hasan', 'حسن', 3], ['maryam', 'مريم', 3]]
  .map(([username, name, team]) => ({ username, name, role: 'registrar', team }));

export const PEOPLE = [...ACCOUNTS, ...OTHERS];

const WORK = {
  1: [['زيارة موقع المشروع', 'فحص الأعمال مع المشرف وتسجيل الملاحظات'], ['جرد مخزن المواد', ''], ['توزيع المعدات على الفرق', 'سُلّمت بموجب قائمة موقّعة'], ['متابعة أعمال الصيانة', ''], ['لقاء مع المقاول', 'اتُّفق على موعد التسليم الأول']],
  2: [['تصوير الفعالية الأسبوعية', '42 صورة و3 مقاطع'], ['كتابة خبر الموقع', ''], ['تصميم إعلان الدورة', 'بانتظار ملاحظات المدير'], ['رد على رسائل الصفحة', ''], ['مونتاج المقطع التعريفي', 'النسخة الثانية جاهزة']],
  3: [['تحديث أجهزة القسم', ''], ['إصلاح عطل الطابعة', 'استُبدلت القطعة التالفة'], ['مراجعة صلاحيات الحسابات', ''], ['تجربة النسخ الاحتياطي', 'نجحت الاستعادة'], ['تركيب نقطة شبكة جديدة', '']]
};
const PAPERS = [['كتاب تجهيز مواد', 'كتاب وارد'], ['طلب صرف', 'كتاب صادر'], ['محضر اجتماع', 'محضر'], ['فاتورة شراء', 'فاتورة'], ['عقد صيانة', 'عقد'], ['صور الموقع', 'صور']];

// The same numbers every time, so the sample does not change between two runs on one day.
function dice(seed) {
  let state = seed;
  return n => { state = (state * 48271) % 2147483647; return state % n; };
}

const step = () => new Promise(resolve => setTimeout(resolve));

/**
 * Fills an empty, migrated database through the real routes: four weeks of work, the older ones archived,
 * and the last finished week left ready for the manager and the archivist.
 */
export async function seedSample(env, now, secrets, progress = () => {}) {
  const db = env.DB;
  const { day: today, hour } = localNow(now, ZONE);
  const thisWeek = weekStart(today);
  const closing = dayIndex(today) >= 5 ? thisWeek : addDays(thisWeek, -7); // the week waiting to be archived
  const first = addDays(closing, -21);
  const roll = dice(7);

  const people = PEOPLE;
  const rows = [];
  for (const person of people) rows.push({ ...person, ...await hashSecret(secrets[person.username]) });
  await db.batch([
    ...['org_name', 'time_zone'].map((key, i) => db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').bind(key, ['مؤسسة تجريبية', ZONE][i])),
    ...TEAMS.map(([name, days]) => db.prepare('INSERT INTO teams (name, expected_days) VALUES (?, ?)').bind(name, days)),
    ...rows.map(row => db.prepare(`INSERT INTO users (username, name, role, team_id, hash, salt, rounds, must_change, start_day, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`)
      .bind(row.username, row.name, row.role, row.team ?? null, row.hash, row.salt, row.rounds, first, now - 30 * 86400e3))
  ]);

  // Requests run as the person and at the time they would have been made.
  let clock = now;
  const app = createApp({ clock: () => clock, session: { read: request => request.headers.get('x-session'), headers: token => ({ 'x-session': token }) } });
  const sessions = new Map();
  async function as(username, method, path, body) {
    if (!sessions.has(username)) {
      const response = await app.fetch(new Request('http://sample/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, secret: secrets[username] }) }), env);
      if (!response.ok) throw new Error(`sample login ${username}: ${await response.text()}`);
      sessions.set(username, response.headers.get('x-session'));
    }
    const response = await app.fetch(new Request(`http://sample${path}`, { method, headers: { 'x-session': sessions.get(username), 'content-type': 'application/json' }, body: body && JSON.stringify(body) }), env);
    const data = await response.json();
    if (!response.ok) throw new Error(`sample ${method} ${path}: ${data.error}`);
    return data;
  }
  const at = (day, hours) => { clock = Math.min(now, Date.parse(`${day}T00:00:00Z`) + (hours - 3) * 3600e3); };

  let paper = 100;
  const registrars = people.filter(person => person.role === 'registrar');
  const lastWork = closing === thisWeek ? addDays(closing, 5) : today;
  for (let day = first; day <= lastWork; day = addDays(day, 1)) {
    if (dayIndex(day) === 6) continue;
    const week = weekStart(day);
    // Nobody signs in again each morning, so the log holds work and not a month of sign-ins.
    await db.prepare('UPDATE sessions SET seen_at = ?').bind(Date.parse(`${day}T18:00:00Z`)).run();
    const sent = [];
    for (const [turn, person] of registrars.entries()) {
      const expected = TEAMS[person.team - 1][1].includes(dayIndex(day));
      if (!expected || roll(11) === 0) continue;
      if (day === today && (hour < 12 || person.username === 'registrar')) continue;
      const isOpen = week >= closing;
      const last = isOpen && day >= addDays(lastWork, -1);
      if (last && person.username === 'registrar') continue; // left for whoever tries the registrar's account
      const list = WORK[person.team];
      const from = roll(list.length);
      const lines = Array.from({ length: 1 + roll(3) }, (_, i) => list[(from + i) % list.length]).map(([title, detail]) => `- ${title}${detail ? `: ${detail}` : ''}`);
      if (roll(3) === 0) {
        const [title] = PAPERS[roll(PAPERS.length)];
        lines.push(`- ${title} رقم ${paper++}/${day.slice(0, 4)}`);
      }
      if (roll(9) === 0) lines.push('', 'أحتاج موافقة على شراء المواد الناقصة.');
      const items = [{ id: crypto.randomUUID(), kind: 'report', title: '', detail: lines.join('\n') }];
      at(day, 15 + turn * 0.7 + roll(30) / 60);
      const draft = last && roll(6) === 0;
      const { entry } = await as(person.username, 'PUT', `/api/my/entries/${day}`, { rev: 0, notes: '', reply: '', items, submit: !draft });
      if (!draft && !last) sent.push([person, entry]);
    }
    at(day, 21);
    for (const [person, entry] of sent) {
      if (week >= closing && person.username === 'ali' && dayIndex(day) === 1) await as('manager', 'POST', `/api/entries/${entry.id}/return`, { rev: entry.rev, note: 'اذكر رقم الكتاب في الوثيقة.' });
      else await as('manager', 'POST', `/api/entries/${entry.id}/approve`, { rev: entry.rev });
    }
    if (dayIndex(day) === 5 && week < closing) {
      at(day, 22);
      const { report } = await as('archivist', 'GET', `/api/reports/weekly/${week}`);
      for (const [i, row] of report.missing.entries()) {
        await as('archivist', 'PUT', `/api/weeks/${week}/missing`, { userId: row.userId, day: row.day, reason: ['إجازة', 'مهمة خارج المدينة', 'لم يسجّل رغم التذكير'][i % 3] });
      }
      await as('archivist', 'POST', `/api/weeks/${week}/archive`, { name: 'هدى', note: '' });
    }
    progress((Date.parse(day) - Date.parse(first)) / Math.max(1, Date.parse(lastWork) - Date.parse(first)));
    await step();
  }
  at(addDays(first, 13), 20);
  await db.prepare('UPDATE sessions SET seen_at = ?').bind(clock).run();
  await as('manager', 'POST', `/api/reports/weekly/${addDays(first, 7)}/comments`, { body: 'التزام جيد هذا الأسبوع. يرجى إرفاق صور الموقع مع كل زيارة.' });
  await db.batch([
    db.prepare('DELETE FROM sessions'),
    db.prepare('UPDATE notifications SET read_at = created_at WHERE created_at < ?').bind(now - 4 * 86400e3)
  ]);
}
