import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { startServer, THURSDAY } from './helpers.js';

let s, sara, ali, manager, tech, founder;
const DAY = '2026-11-25';
const document = { id: 'doc-000001', kind: 'document', title: 'كتاب وارد', ref: '1123', category: 'كتاب وارد' };
const pdf = new TextEncoder().encode('%PDF-1.7\nنص تجريبي');
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const upload = (who, bytes, name, { item = document.id, hash = sha(bytes), day = DAY } = {}) =>
  who.post(`/api/my/entries/${day}/files?item=${item}`, bytes, { 'x-file-name': encodeURIComponent(name), 'x-file-sha256': hash });
const stored = async () => (await s.env.FILES.list()).objects.length;

before(async () => {
  s = await startServer();
  [sara, ali, manager, tech, founder] = await Promise.all(['sara', 'ali', 'manager', 'tech', 'founder'].map(name => s.signIn(name)));
  assert.equal((await sara.put(`/api/my/entries/${DAY}`, { rev: 0, items: [document], notes: '', submit: false })).status, 200);
});
beforeEach(() => s.at(THURSDAY));
after(() => s.close());

test('a PDF is stored and comes back byte for byte', async () => {
  const made = await upload(sara, pdf, 'كتاب ١١٢٣.pdf');
  assert.equal(made.status, 201, JSON.stringify(made.data));
  const [file] = made.data.entry.items[0].files;
  assert.equal(file.name, 'كتاب ١١٢٣.pdf');
  const back = await sara.get(`/api/files/${file.id}`);
  assert.equal(back.status, 200);
  assert.deepEqual(Buffer.from(back.data), Buffer.from(pdf));
  assert.equal(back.headers.get('content-type'), 'application/pdf');
  assert.equal(back.headers.get('x-content-type-options'), 'nosniff');
  assert.match(back.headers.get('content-disposition'), /^attachment/);
  assert.match(back.headers.get('cache-control'), /no-store/);
});

test('the real type counts, not the name, and nothing refused is kept', async () => {
  const before = await stored();
  assert.equal((await upload(sara, new TextEncoder().encode('<html>x</html>'), 'x.pdf')).status, 415);
  assert.equal((await upload(sara, new TextEncoder().encode('%PD'), 'x.pdf')).status, 415);
  assert.equal((await upload(sara, new Uint8Array(0), 'x.pdf')).status, 400);
  assert.equal((await upload(sara, pdf, 'x.pdf', { hash: '0'.repeat(64) })).status, 400);
  assert.equal((await upload(sara, pdf, 'x.pdf', { hash: 'no' })).status, 400);
  const big = new Uint8Array(10 * 1024 * 1024 + 1);
  big.set(pdf);
  assert.equal((await upload(sara, big, 'big.pdf')).status, 413);
  assert.equal(await stored(), before);
});

test('a wrong ending is put right from the real type', async () => {
  const made = await upload(sara, png, 'صورة.exe');
  assert.equal(made.status, 201);
  assert.equal(made.data.entry.items[0].files.at(-1).name, 'صورة.exe.png');
});

test('files go only on the person\'s own open entry', async () => {
  assert.equal((await upload(sara, pdf, 'x.pdf', { item: 'missing-item' })).status, 404);
  assert.equal((await upload(ali, pdf, 'x.pdf')).status, 404);
  const { id } = await s.db.prepare('SELECT id FROM attachments LIMIT 1').first();
  assert.equal((await ali.del(`/api/my/files/${id}`)).status, 404);
});

test('others see a file only after it is sent, and the technical manager never', async () => {
  const { id } = await s.db.prepare('SELECT id FROM attachments LIMIT 1').first();
  for (const who of [ali, manager, founder]) assert.equal((await who.get(`/api/files/${id}`)).status, 404);
  assert.equal((await tech.get(`/api/files/${id}`)).status, 403);
  assert.equal((await s.visitor.get(`/api/files/${id}`)).status, 401);

  let entry = (await sara.get('/api/my/week')).data.days.find(d => d.day === DAY).entry;
  entry = (await sara.put(`/api/my/entries/${DAY}`, { rev: entry.rev, items: [document], notes: '', submit: true })).data.entry;
  assert.equal(entry.items[0].files.length, 2, 'saving keeps the files');
  assert.equal((await manager.get(`/api/files/${id}`)).status, 200);
  assert.equal((await founder.get(`/api/files/${id}`)).status, 200);
  assert.equal((await ali.get(`/api/files/${id}`)).status, 404);
  assert.equal((await tech.get(`/api/files/${id}`)).status, 403);
  assert.equal((await upload(sara, pdf, 'late.pdf')).status, 409, 'a sent entry takes no new file until it is opened again');
});

test('a file from a draft is really deleted, a file once sent is kept', async () => {
  const day = '2026-11-24';
  let entry = (await ali.put(`/api/my/entries/${day}`, { rev: 0, items: [document], notes: '', submit: false })).data.entry;
  entry = (await upload(ali, pdf, 'a.pdf', { day })).data.entry;
  const before = await stored();
  entry = (await ali.del(`/api/my/files/${entry.items[0].files[0].id}`)).data.entry;
  assert.equal(entry.items[0].files.length, 0);
  assert.equal(await stored(), before - 1);

  entry = (await upload(ali, pdf, 'b.pdf', { day })).data.entry;
  entry = (await ali.put(`/api/my/entries/${day}`, { rev: entry.rev, items: [document], notes: '', submit: true })).data.entry;
  await manager.post(`/api/entries/${entry.id}/return`, { rev: entry.rev, note: 'الملف غير واضح' });
  const kept = await stored();
  entry = (await ali.del(`/api/my/files/${entry.items[0].files[0].id}`)).data.entry;
  assert.equal(entry.items[0].files.length, 0);
  assert.equal(await stored(), kept);
  await assert.rejects(s.db.prepare('DELETE FROM attachments').run(), /submitted file/);
});

test('removing a document from the entry takes its files with it', async () => {
  const day = '2026-11-23';
  let entry = (await ali.put(`/api/my/entries/${day}`, { rev: 0, items: [document], notes: '', submit: false })).data.entry;
  entry = (await upload(ali, png, 'a.png', { day })).data.entry;
  const before = await stored();
  entry = (await ali.put(`/api/my/entries/${day}`, { rev: entry.rev, items: [], notes: 'بلا وثائق', submit: false })).data.entry;
  assert.equal(entry.items.length, 0);
  assert.equal(await stored(), before - 1);
});
