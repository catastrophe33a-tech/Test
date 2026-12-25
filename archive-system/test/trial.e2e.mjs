// Opens the built trial page in a browser, inside a frame and under a content policy like the ones claude.ai uses.
// `node test/trial.e2e.mjs <folder>` also saves pictures there.
import assert from 'node:assert/strict';
import { createReadStream, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../dist/trial/', import.meta.url));
const pictures = process.argv[2];
const PORT = 8821;
const POLICY = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self' data: blob:; frame-src 'self' blob: data:; base-uri 'none'; form-action 'none'";
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.txt': 'text/plain' };

const server = createServer((request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  if (pathname.startsWith('/host-')) {
    const allow = pathname === '/host-open' ? ' allow-same-origin' : '';
    response.setHeader('content-type', 'text/html');
    return response.end(`<!DOCTYPE html><style>body{margin:0}iframe{border:0;width:100%;height:100vh;display:block}</style><iframe name="page" sandbox="allow-scripts allow-forms${allow}" src="/page/index.html"></iframe>`);
  }
  const path = join(root, pathname.replace(/^\/page\//, ''));
  if (!pathname.startsWith('/page/') || !existsSync(path)) { response.statusCode = 404; return response.end(); }
  response.setHeader('content-type', TYPES[extname(path)] ?? 'application/octet-stream');
  response.setHeader('content-security-policy', POLICY);
  response.setHeader('access-control-allow-origin', '*');
  createReadStream(path).pipe(response);
}).listen(PORT);

const browser = await chromium.launch();
const problems = [];
async function open(host, { width = 390, height = 844, downloads = true } = {}, context) {
  context ??= await browser.newContext({ viewport: { width, height }, locale: 'ar', timezoneId: 'Asia/Baghdad' });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', error => problems.push(error.message));
  page.on('console', message => { if (message.type() === 'error') problems.push(message.text()); });
  await page.addInitScript(on => {
    globalThis.saved = [];
    globalThis.claude = { use: async name => name === 'downloads' && on ? { save: async ({ filename, data }) => { globalThis.saved.push([filename, data.length]); return { status: 'saved' }; } } : null };
  }, downloads);
  const began = Date.now();
  await page.goto(`http://localhost:${PORT}/${host}`);
  const frame = page.frame({ name: 'page' });
  await frame.getByRole('heading', { name: 'نظام الفريق التنظيمي' }).waitFor();
  assert.ok(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the intro is too wide');
  if (pictures) await page.screenshot({ path: join(pictures, `trial-intro-${host}.png`) });
  await frame.getByRole('button', { name: 'الدخول' }).click();
  await frame.getByRole('heading', { name: 'نظام الأرشفة' }).waitFor();
  return { page, frame, context, took: Date.now() - began };
}
const show = async (page, frame, name) => {
  await frame.locator('.skeleton').first().waitFor({ state: 'detached' });
  assert.ok(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} is too wide`);
  if (pictures) await page.screenshot({ path: join(pictures, `trial-${name}.png`) });
};
const enter = (frame, title) => frame.locator('.accounts button', { hasText: title }).click();
const leave = async frame => { await frame.evaluate(() => { location.hash = 'account'; }); await frame.getByRole('button', { name: 'تسجيل الخروج' }).click(); await frame.locator('.accounts').waitFor(); };

try {
  const { page, frame, context, took } = await open('host-open');
  console.log(`first opening, with the sample data being made: ${took} ms`);
  await show(page, frame, 'login');

  await enter(frame, 'صاحب مهمة تسجيل');
  await frame.getByLabel('نص التقرير').fill('تجربة من المتصفح');
  const picture = await page.screenshot({ clip: { x: 0, y: 0, width: 60, height: 60 } });
  await frame.locator('input[type=file]').setInputFiles({ name: 'الموقع.png', mimeType: 'image/png', buffer: picture });
  await frame.getByRole('button', { name: /^الموقع.png/ }).click();
  await frame.locator('dialog img').waitFor();
  assert.ok(await frame.locator('dialog img').evaluate(async image => { await image.decode(); return image.naturalWidth > 0; }));
  await show(page, frame, 'image');
  await frame.getByRole('button', { name: 'إغلاق' }).click();
  await frame.getByRole('button', { name: 'إرسال للاعتماد' }).click();
  await frame.getByRole('button', { name: 'فتحه للتعديل' }).waitFor();
  await show(page, frame, 'registrar');

  // A second tab of the same browser is the manager, and sees it at once. The first tab stays the registrar.
  const other = await open('host-open', {}, context);
  assert.ok(other.took < took, 'the data is kept, not made again');
  await enter(other.frame, 'المديريعتمد');
  const card = other.frame.locator('li.panel', { hasText: 'تجربة من المتصفح' });
  await card.getByRole('button', { name: 'اعتماد' }).click();
  await card.waitFor({ state: 'detached' });
  await other.frame.evaluate(() => { location.hash = 'reports'; });
  await other.frame.getByRole('button', { name: 'صفحة الطباعة' }).click();
  const print = other.frame.frameLocator('dialog iframe');
  await print.getByRole('heading', { name: 'التقرير اليومي' }).waitFor();
  assert.equal(await print.locator('#print').count(), 0);
  await show(other.page, other.frame, 'print');
  await other.frame.getByRole('button', { name: 'حفظ' }).click();
  await other.frame.waitForFunction(() => saved.length === 1);
  await other.frame.getByRole('button', { name: 'إغلاق' }).click();
  await other.frame.getByRole('button', { name: 'Excel' }).first().click();
  await other.frame.waitForFunction(() => saved.length === 2);
  const files = await other.frame.evaluate(() => saved);
  assert.match(files[0][0], /\.html$/);
  assert.match(files[1][0], /\.xlsx$/);
  assert.ok(files[0][1] > 200000, 'the saved page carries its fonts');

  await frame.evaluate(() => { location.hash = 'news'; });
  await frame.getByRole('heading', { name: 'الإشعارات' }).waitFor();
  await frame.evaluate(() => { location.hash = 'day'; });
  await frame.getByText('معتمد').first().waitFor();

  await leave(other.frame);
  await enter(other.frame, 'المؤرشف');
  await other.frame.getByRole('heading', { name: 'الأسابيع' }).waitFor();
  await show(other.page, other.frame, 'weeks');
  await leave(other.frame);
  await enter(other.frame, 'المدير التقني');
  await other.frame.getByRole('heading', { name: 'الحسابات' }).waitFor();
  await other.frame.evaluate(() => { location.hash = 'account'; });
  await other.frame.getByRole('button', { name: 'إعادة البيانات التجريبية' }).click();
  await other.frame.getByRole('button', { name: 'نعم، أعدها' }).click();
  await other.frame.locator('.accounts').waitFor();
  await enter(other.frame, 'صاحب مهمة تسجيل');
  await other.frame.getByLabel('نص التقرير').waitFor();
  assert.equal(await other.frame.getByLabel('نص التقرير').inputValue(), '', 'the sample is as it was');

  // Without storage and without downloads it still works, and says what does not.
  const bare = await open('host-closed', { width: 1280, height: 800, downloads: false });
  await enter(bare.frame, 'المؤسس');
  await bare.frame.getByRole('heading', { name: 'التقرير الشهري' }).waitFor();
  await show(bare.page, bare.frame, 'founder-wide');
  await bare.frame.getByRole('button', { name: 'Excel' }).first().click();
  await bare.frame.getByText('حفظ الملفات غير متاح هنا').waitFor();

  assert.deepEqual(problems, []);
  console.log('the trial page works: five accounts, two tabs, files, print view, reset, and a browser that keeps nothing');
} finally {
  await browser.close();
  server.close();
}
