// Opens the real pages in a browser, as each account, on a phone and on a wide screen.
// Runs on its own copy of the sample data. `npm run e2e -- <folder>` also saves pictures there.
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { addDays, isFriday, localNow, showDay, weekStart } from '../public/js/dates.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const run = promisify(execFile);
const pictures = process.argv[2];
const PASSWORD = 'تجربة-النظام-2026';
const env = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' };
const today = localNow(Date.now(), 'Asia/Baghdad').day;
const workday = isFriday(today) ? addDays(today, -1) : today;

const state = await mkdtemp(join(tmpdir(), 'archive-e2e-'));
await run('npx', ['wrangler', 'd1', 'migrations', 'apply', 'archive', '--local', '--persist-to', state], { env });
await run('node', ['scripts/seed-local.js', state], { env });
const ports = { phone: 8811, wide: 8812 };

// Each size works on its own copy, so both can run at once.
const sizes = { phone: { width: 390, height: 844 }, wide: { width: 1280, height: 800 } };
const copies = [];
async function serve(size) {
  const folder = `${state}-${size}`;
  await run('cp', ['-r', state, folder]);
  const server = spawn('npx', ['wrangler', 'dev', '--local', '--port', String(ports[size]), '--inspector-port', String(ports[size] + 100), '--persist-to', folder], { env, stdio: 'ignore', detached: true });
  copies.push({ folder, server });
  const url = `http://localhost:${ports[size]}/`;
  for (let i = 0; i < 80; i++) {
    if (await fetch(url).then(response => response.ok, () => false)) return url;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error('the local server did not start');
}

const browser = await chromium.launch({ env: { ...process.env, LC_ALL: 'C.UTF-8' } }); // for Arabic file names
async function flows(size) {
  const url = await serve(size);
  const problems = [];

  async function as(username, password = PASSWORD) {
    const context = await browser.newContext({ viewport: sizes[size], locale: 'ar', timezoneId: 'Asia/Baghdad', hasTouch: size === 'phone' });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', error => problems.push(`${username}: ${error.message}`));
    page.on('console', message => { if (message.type() === 'error' && !/status of (401|400|409)|ERR_FAILED|ERR_INTERNET/.test(message.text())) problems.push(`${username}: ${message.text()}`); });
    await page.goto(url);
    await page.getByLabel('اسم المستخدم').fill(username);
    await page.getByLabel('كلمة المرور').fill(password);
    await page.getByRole('button', { name: 'دخول' }).click();
    return page;
  }
  const show = async (page, name) => {
    await page.locator('.skeleton').first().waitFor({ state: 'detached' });
    await page.evaluate(() => document.fonts.ready);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (extra > 0) problems.push(`${name}: ${extra}px too wide`);
    if (pictures) await page.screenshot({ path: join(pictures, `${size}-${name}.png`), fullPage: true });
  };
  const open = async (page, hash) => { await page.evaluate(to => { location.hash = to; }, hash); };
  const heading = (page, name) => page.getByRole('heading', { level: 1, name }).waitFor();

  // The registrar writes, loses the connection, attaches a file and sends.
  const sara = await as('registrar');
  await sara.getByText('لم يسجّل').first().waitFor();
  await sara.getByLabel('ماذا أنجزت؟').fill('متابعة أعمال الصب');
  await sara.route('**/api/my/entries/**', route => route.abort());
  await sara.getByRole('button', { name: 'حفظ مسودة' }).click();
  await sara.getByText('تعذّر الاتصال').waitFor();
  assert.equal(await sara.getByLabel('ماذا أنجزت؟').inputValue(), 'متابعة أعمال الصب', 'typed text survives a failed save');
  await open(sara, 'news');
  await heading(sara, 'الإشعارات');
  await show(sara, 'registrar-news');
  await open(sara, `day-${workday}`);
  assert.equal(await sara.getByLabel('ماذا أنجزت؟').inputValue(), 'متابعة أعمال الصب', 'and a look at another screen');
  await sara.unroute('**/api/my/entries/**');
  await sara.getByRole('button', { name: 'وثيقة', exact: true }).click();
  const file = { name: 'محضر الموقع.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 sample') };
  await sara.locator('input[type=file]').setInputFiles(file);
  await sara.getByText('اكتب عنوان الوثيقة أولاً').waitFor();
  await sara.getByLabel('عنوان الوثيقة').fill('محضر الموقع');
  await sara.getByLabel('رقم الوثيقة').fill('٧٧/2026');
  await sara.locator('input[type=file]').setInputFiles(file);
  await sara.getByRole('link', { name: /محضر الموقع.pdf/ }).waitFor();
  await show(sara, 'registrar-day');
  await sara.getByRole('button', { name: 'إرسال للاعتماد' }).click();
  await sara.getByText('وصل التسجيل إلى المدير.').waitFor();
  await sara.getByRole('button', { name: 'فتحه للتعديل' }).waitFor();
  await show(sara, 'registrar-sent');
  await open(sara, 'users');
  await sara.getByRole('button', { name: 'فتحه للتعديل' }).waitFor(); // an address of another role opens the registrar's own day

  // The manager returns one, approves the rest, and comments.
  const manager = await as('manager');
  await heading(manager, 'الاعتماد');
  await show(manager, 'manager-review');
  const mine = manager.locator('li.panel', { hasText: 'متابعة أعمال الصب' });
  await mine.getByRole('button', { name: 'إعادة للتعديل' }).click();
  await mine.getByLabel('ماذا يعدّل؟').fill('أضف اسم الموقع.');
  await mine.getByRole('button', { name: 'إعادة مع الملاحظة' }).click();
  await mine.waitFor({ state: 'detached' });

  await sara.reload();
  await sara.getByText('أضف اسم الموقع.').waitFor();
  await sara.getByLabel('ماذا أنجزت؟').fill('متابعة أعمال الصب في الموقع الشمالي');
  await sara.getByLabel(/ردك على ملاحظة المدير/).fill('أضفته.');
  await show(sara, 'registrar-returned');
  await sara.getByRole('button', { name: 'إرسال للاعتماد' }).click();
  await sara.getByRole('button', { name: 'فتحه للتعديل' }).waitFor();

  await manager.reload();
  await manager.getByText('الموقع الشمالي').waitFor();
  for (;;) {
    const cards = manager.locator('li.panel');
    const left = await cards.count();
    if (!left) break;
    await cards.first().getByRole('button', { name: 'اعتماد' }).click();
    await manager.waitForFunction(n => document.querySelectorAll('li.panel').length < n, left);
  }
  await manager.getByText('لا شيء بانتظارك').waitFor();
  await open(manager, 'reports');
  await heading(manager, 'التقرير اليومي');
  await show(manager, 'manager-daily');
  await manager.getByLabel('ملاحظة على هذا التقرير').fill('عمل جيد.');
  await manager.getByRole('button', { name: 'إضافة الملاحظة' }).click();
  await manager.locator('.comment', { hasText: 'عمل جيد.' }).waitFor();

  // The archivist writes a reason and locks the week that has ended.
  const archivist = await as('archivist');
  await heading(archivist, 'الأسابيع');
  await show(archivist, 'archivist-weeks');
  await archivist.locator('a.record', { hasText: 'ينتظر الأرشفة' }).click();
  await heading(archivist, 'التقرير الأسبوعي');
  const reasons = archivist.locator('.reason');
  const first = reasons.filter({ has: archivist.getByRole('button', { name: 'حفظ' }) }).first();
  await first.getByLabel('السبب أو الإجراء').fill('إجازة مرضية');
  await first.getByRole('button', { name: 'حفظ' }).click();
  await archivist.getByRole('button', { name: 'محفوظ' }).first().waitFor();
  await archivist.getByRole('button', { name: 'ذكّر من عليهم نقص' }).click();
  await archivist.locator('.toast.on').waitFor();
  await show(archivist, 'archivist-closing');
  await archivist.getByRole('button', { name: 'أرشفة الأسبوع وقفله' }).click();
  await archivist.getByRole('button', { name: 'نعم، أرشفه' }).click();
  await archivist.getByText('مؤرشف ومقفل').waitFor();
  await archivist.locator('.versions li').waitFor();
  await show(archivist, 'archivist-locked');
  assert.equal(await archivist.locator('.segments').getByText('الشهري').count(), 0, 'no monthly report for the archivist');
  const [download] = await Promise.all([archivist.waitForEvent('download'), archivist.getByRole('link', { name: 'Excel' }).first().click()]);
  assert.match(download.suggestedFilename(), /\.xlsx$/);
  const [print] = await Promise.all([archivist.context().waitForEvent('page'), archivist.getByRole('link', { name: 'طباعة أو PDF' }).click()]);
  await print.getByText('اسم الأرشيفي').waitFor();
  await print.evaluate(() => document.fonts.ready);
  if (pictures) await print.screenshot({ path: join(pictures, `${size}-print.png`), fullPage: true });

  // The founder reads the month and finds the document.
  const founder = await as('founder');
  await heading(founder, 'التقرير الشهري');
  await founder.getByRole('heading', { name: 'الأشخاص' }).waitFor();
  await show(founder, 'founder-month');
  await open(founder, 'archive');
  await founder.getByLabel(/ابحث بكلمة/).fill('77/2026');
  await founder.waitForFunction(() => document.querySelectorAll('article.panel').length === 1);
  await founder.getByText('متابعة أعمال الصب في الموقع الشمالي').waitFor();
  await show(founder, 'founder-search');
  await founder.getByRole('link', { name: 'سارة' }).click();
  await founder.getByText('اعتمده').first().waitFor();
  assert.equal(await founder.getByRole('button', { name: /تصحيح/ }).count(), 0);

  // The manager corrects an entry of the locked week, and the week gets a second set of files.
  await open(manager, 'archive');
  await manager.getByLabel(/ابحث بكلمة/).fill('77/2026');
  await manager.waitForFunction(() => document.querySelectorAll('article.panel').length === 1);
  await manager.getByRole('link', { name: 'سارة' }).click();
  await manager.getByRole('button', { name: 'تصحيح هذا التسجيل' }).click();
  await manager.getByLabel('سبب التصحيح').fill('خطأ في رقم الوثيقة');
  await manager.getByLabel('رقم الوثيقة').fill('78/2026');
  await manager.getByRole('button', { name: 'حفظ التصحيح' }).click();
  await manager.getByText('النسخ السابقة').waitFor();
  await show(manager, 'manager-corrected');

  // The technical manager makes an account, and its owner replaces the temporary password.
  const tech = await as('tech');
  await heading(tech, 'الحسابات');
  await tech.getByText('حساب جديد').click();
  const form = tech.locator('details.panel form');
  await form.getByLabel('الاسم', { exact: true }).fill('كريم');
  await form.getByLabel('اسم المستخدم').fill('Karim');
  await form.getByLabel('الفريق').selectOption({ label: 'الفريق الميداني' });
  await form.getByRole('button', { name: 'إنشاء الحساب' }).click();
  const temporary = await tech.locator('.secret').innerText();
  await show(tech, 'tech-users');
  for (const [hash, name] of [['teams', 'الفرق'], ['log', 'سجل العمليات'], ['settings', 'الإعدادات'], ['backups', 'النسخ الاحتياطية']]) {
    await open(tech, hash);
    await heading(tech, name);
    await show(tech, `tech-${hash}`);
  }
  await tech.getByRole('button', { name: 'نسخة جديدة الآن' }).click();
  await tech.getByRole('button', { name: 'فحص' }).click();
  await tech.getByText(/^سليمة/).waitFor();

  const karim = await as('karim', temporary.trim());
  await karim.getByText('كلمة المرور التي دخلت بها مؤقتة').waitFor();
  await karim.getByLabel('كلمة المرور المؤقتة').fill(temporary.trim());
  await karim.getByLabel('كلمة المرور الجديدة').fill('قصيرة');
  await karim.getByLabel('أعد كتابة الجديدة').fill('قصيرة');
  await karim.getByRole('button', { name: 'حفظ كلمة المرور' }).click();
  await karim.getByText('10 أحرف على الأقل.', { exact: false }).first().waitFor();
  await karim.getByLabel('كلمة المرور الجديدة').fill('مفتاح البيت القديم');
  await karim.getByLabel('أعد كتابة الجديدة').fill('مفتاح البيت القديم');
  await karim.getByRole('button', { name: 'حفظ كلمة المرور' }).click();
  await karim.locator('.tabs').waitFor();
  await show(karim, 'new-registrar');

  // The account is disabled while its owner is signed in.
  await open(tech, 'users');
  const account = tech.locator('.record-box', { hasText: 'karim' });
  await account.locator('summary').click();
  await account.getByRole('button', { name: 'تعطيل الحساب' }).click();
  await account.getByRole('button', { name: 'نعم، عطّله' }).click();
  await tech.getByText('معطّل').waitFor();
  await karim.reload();
  await karim.getByRole('button', { name: 'دخول' }).waitFor();

  assert.deepEqual(problems, []);
  console.log(`${size}: every account did its work, no page error, nothing wider than the screen`);
}

let failed = false;
try {
  const results = await Promise.allSettled(Object.keys(sizes).map(flows));
  for (const result of results) if (result.status === 'rejected') { failed = true; console.error(result.reason); }
} finally {
  await browser.close();
  for (const { folder, server } of copies) {
    try { process.kill(-server.pid); } catch { /* already gone */ }
    await rm(folder, { recursive: true, force: true });
  }
  await rm(state, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
