import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { register, startServer, WEEK } from './helpers.js';
import { routes } from '../src/app.js';

// Written by hand from the design, not read from the code: r registrar, m manager, a archivist, f founder, t technical manager.
const ACCESS = `
POST   /api/login                             everyone
POST   /api/logout                            rmaft
GET    /api/me                                rmaft
POST   /api/password                          rmaft
GET    /api/notifications                     rmaft
POST   /api/notifications/read                rmaft
GET    /api/my/week                           r
PUT    /api/my/entries/:day                   r
POST   /api/my/entries/:day/files             r
DELETE /api/my/files/:id                      r
GET    /api/files/:id                         rmaf
GET    /api/review                            m
GET    /api/entries/:id                       maf
POST   /api/entries/:id/approve               m
POST   /api/entries/:id/return                m
POST   /api/entries/:id/correct               m
GET    /api/reports/daily/:period             maf
GET    /api/reports/daily/:period/xlsx        maf
GET    /api/reports/daily/:period/print       maf
POST   /api/reports/daily/:period/comments    m
GET    /api/reports/weekly/:period            maf
GET    /api/reports/weekly/:period/xlsx       maf
GET    /api/reports/weekly/:period/print      maf
POST   /api/reports/weekly/:period/comments   m
GET    /api/reports/monthly/:period           mf
GET    /api/reports/monthly/:period/xlsx      mf
GET    /api/reports/monthly/:period/print     mf
POST   /api/reports/monthly/:period/comments  m
GET    /api/report-files/:id                  maf
GET    /api/archive                           maf
GET    /api/archive/filters                   maf
GET    /api/weeks                             maf
PUT    /api/weeks/:week/missing               a
POST   /api/weeks/:week/remind                a
POST   /api/weeks/:week/archive               a
GET    /api/admin/users                       t
POST   /api/admin/users                       t
PATCH  /api/admin/users/:id                   t
POST   /api/admin/users/:id/reset             t
GET    /api/admin/teams                       t
POST   /api/admin/teams                       t
PATCH  /api/admin/teams/:id                   t
GET    /api/admin/settings                    t
PUT    /api/admin/settings                    t
GET    /api/admin/audit                       t
GET    /api/admin/backups                     t
POST   /api/admin/backups                     t
POST   /api/admin/backups/:id/verify          t
GET    /api/admin/backups/:id/file            t
GET    /api/admin/restore                     t
POST   /api/admin/restore                     t
`.trim().split('\n').map(line => line.trim().split(/\s+/));

const WHO = { r: 'sara', m: 'manager', a: 'archivist', f: 'founder', t: 'tech' };
const PERIOD = { daily: '2026-11-25', weekly: WEEK, monthly: '2026-11' };

let s;
before(async () => {
  s = await startServer();
  await register(await s.signIn('sara'), await s.signIn('manager'), '2026-11-25');
});
after(() => s.close());

test('the table covers every route in the code, and no other', () => {
  assert.deepEqual(ACCESS.map(([method, path]) => `${method} ${path}`).sort(), routes.map(route => `${route.method} ${route.path}`).sort());
});

test('each role reaches exactly what the design gives it', async () => {
  let checks = 0;
  for (const [method, path, allowed] of ACCESS) {
    const url = path.replace(':period', PERIOD[path.split('/')[3]]).replace(':day', '2026-11-25').replace(':week', WEEK).replace(':id', '1');
    const body = method === 'GET' ? undefined : {};
    const visitor = await s.call(method, url, body);
    if (allowed === 'everyone') assert.equal(visitor.status, 400, `${method} ${path} as a visitor`);
    else assert.equal(visitor.status, 401, `${method} ${path} as a visitor`);
    if (allowed === 'everyone') continue;
    for (const [letter, username] of Object.entries(WHO)) {
      const { cookie } = await s.signIn(username); // new each time, because logout is one of the routes
      const response = await s.call(method, url, body, { cookie });
      const code = response.data?.code;
      if (allowed.includes(letter)) assert.notEqual(code, 'forbidden', `${method} ${path} should be open to ${username}`);
      else assert.deepEqual([response.status, code], [403, 'forbidden'], `${method} ${path} should be closed to ${username}`);
      assert.notEqual(response.status, 500, `${method} ${path} as ${username}`);
      checks++;
    }
  }
  assert.equal(checks, 50 * 5);
});

test('what the technical manager can read holds no entry content', async () => {
  const tech = await s.signIn('tech');
  for (const path of ['users', 'teams', 'settings', 'audit', 'backups']) {
    const text = JSON.stringify((await tech.get(`/api/admin/${path}`)).data);
    assert.equal(text.includes('عمل يوم'), false, path);
  }
});
