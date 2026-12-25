# Archive System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A working trial of the archive system: five roles, daily, weekly and monthly reports, running locally and as a private trial page.

**Architecture:** One Cloudflare Worker in plain JavaScript modules serves `/api/*`, with D1 for data and R2 for files. The interface is static modules in `public/` with no build step. The same `src/` runs in the Worker, in tests and inside the trial page.

**Tech Stack:** JavaScript modules, Wrangler 4 (local D1 and R2, test harness), `node:test`, Preact with htm (one vendored file), sql.js for the trial page, Playwright for the browser checks.

**Spec:** `docs/superpowers/specs/2026-12-25-archive-system-design.md`

## Global Constraints

- Everything lives in `archive-system/`. The old root app, `shawasify/` and `netlify.toml` stay as they are.
- No runtime npm dependency in the Worker. No outside host at run time.
- Week Saturday to Thursday. A week belongs to the month of its Thursday. Default zone `Asia/Baghdad`.
- Client rounds 600,000, server rounds 20,000, PBKDF2-SHA256. Session 12 hours without use. Lock after 5 failures for 15 minutes.
- Files: PDF, PNG, JPG, at most 10 MB (10,485,760 bytes).
- Fonts: Cairo for text, Aref Ruqaa for page titles, with `OFL.txt` beside each. No restricted font.
- Interface text in Arabic. Hash routes use only letters, digits and hyphens.
- All SQL uses bound parameters. All report HTML escapes values. Excel text cells are never formulas.

## Review Focus

1. Two people act on the same entry (manager approves while the registrar saves): the second gets a clear refusal, nothing is lost. Test in Task 3.
2. The day changes at midnight Baghdad, not UTC: at 21:30 UTC the registrar gets the new day. Test in Task 1 and Task 3.
3. Text that is markup or starts with `=`: shown as plain text on screen, in print and in Excel. Test in Task 4.
4. A registrar joins mid-week, or an account is disabled: days outside their period are not counted missing. Test in Task 4.
5. The connection drops while sending: typed text stays and the button works again. Test in Task 7.

## Files

```
archive-system/
  wrangler.jsonc  package.json  README.md
  migrations/0001_init.sql
  src/worker.js      fetch + scheduled
  src/app.js         route table, session and role check, errors
  src/http.js        HttpError, json(), readJson()
  src/dates.js       week, month and zone arithmetic
  src/auth.js        login, sessions, passwords      src/audit.js   log(), notify()
  src/entries.js     registrar and review routes     src/files.js   attachments
  src/reports.js     daily, weekly, monthly data     src/weeks.js   missing reasons, reminder, archive
  src/render.js      print pages                     src/xlsx.js    Excel writer
  src/search.js      normalize(), archive search     src/admin.js   users, teams, settings, audit
  src/backup.js      create, verify, restore         src/jobs.js    hourly run
  public/            index.html, app.css, js/*.js, vendor/, fonts/, _headers
  public/js/password.js   stretch(), shared with tests and scripts
  scripts/seed.js    sample data                     trial/         D1 and R2 stand-ins, page build
  test/              one file per task, test/worker.js, test/helpers.js
```

---

### Task 1: Dates, schema, login and roles

**Files:** create `package.json`, `wrangler.jsonc`, `migrations/0001_init.sql`, `src/{worker,app,http,dates,auth,audit}.js`, `public/js/password.js`, `test/{helpers,worker,dates.test,auth.test}.js`

**Interfaces — produces:**
- `dates.js`: `localNow(ms, zone) → {day, hour}`; `weekStart(day)`, `weekDays(day) → string[6]`, `isFriday(day)`, `monthOf(week) → 'YYYY-MM'`, `weeksOf(month) → string[]`, `addDays(day, n)`; days are `'YYYY-MM-DD'`.
- `password.js`: `stretch(username, password) → Promise<hex64>`, `temporaryPassword() → string`, `sha256Hex(bytes)`.
- `app.js`: `createApp({routes, clock}) → {fetch(request, env)}`; each route `{method, path, roles, run(ctx)}`; `roles: null` = anyone, `'any'` = any signed-in account. `ctx = {env, db, user, params, query, request, now, today, settings}`.
- `audit.js`: `logStatement(ctx, action, target, detail)`, `notifyStatement(ctx, userId, body, link)` return prepared statements for `db.batch`.
- `test/helpers.js`: `startServer()`, `signIn(username)`, a client with `.get/.post/.put/.patch/.del`, and `at(isoTime)` which sets the clock through the test-only worker.

- [ ] Write tests: `weekStart('2026-11-26') === '2026-11-21'`; `monthOf('2026-11-28') === '2026-12'`; `localNow(Date.parse('2026-12-24T21:30Z'),'Asia/Baghdad').day === '2026-12-25'`; right and wrong login; the sixth attempt after five failures gives 429 even with the right password, and works after 15 minutes; an unknown username gives the same status and message; `must_change` blocks other routes with 403; idle 12 hours gives 401; logout ends the session; a write with `Sec-Fetch-Site: cross-site` gives 403; `UPDATE` and `DELETE` on `audit_log` fail.
- [ ] Run `npm test`; expected: fails, modules missing. Implement. Run again; expected: all pass. Commit.

### Task 2: Accounts, teams, settings

**Files:** create `src/admin.js`, `test/admin.test.js`

**Interfaces — produces:** `GET/POST /api/admin/users`, `PATCH /api/admin/users/:id`, `POST /api/admin/users/:id/reset`, `GET/POST /api/admin/teams`, `PATCH /api/admin/teams/:id`, `GET/PUT /api/admin/settings`, `GET /api/admin/audit?before=`. A new user body is `{username, name, role, teamId, startDay, secret}` with `secret = stretch(...)`.

- [ ] Write tests: the technical manager creates a registrar who must change the password; a duplicate username gives 409 in any letter case; a registrar without a team gives 400; disabling ends the person's sessions; the last active technical manager cannot be disabled or change role; an invalid time zone gives 400; no response holds a hash or salt.
- [ ] Fail, implement, pass, commit.

### Task 3: Daily entries, files and review

**Files:** create `src/{entries,files,search}.js`, `test/{entries,files}.test.js`

**Interfaces — produces:** `GET /api/my/week?week=`, `GET/PUT /api/my/entries/:day` with `{rev, notes, reply, items:[{id, kind, title, detail, ref, category}], submit}`; `POST /api/my/entries/:day/files?item=` (raw body, `x-file-name`, `x-file-sha256`), `DELETE /api/my/files/:id`, `GET /api/files/:id`; `GET /api/review`, `GET /api/entries/:id`, `POST /api/entries/:id/{approve,return,correct}`. `loadEntries(db, where, binds) → Entry[]` with items and files. `normalize(text)`.

- [ ] Write tests: draft, submit, return with note, reply, approve; Friday, a future day and an archived week are refused; an empty entry cannot be submitted; a stale `rev` gives 409 for both sides; version 1 on approval and version 2 with the reason on correction; one registrar cannot read another's entry or file; the technical manager gets 403 on both; a text file named `.pdf` is refused and not kept; a file over the limit is refused; a wrong checksum is refused; at 21:30 UTC the new day is open.
- [ ] Fail, implement, pass, commit.

### Task 4: Daily, weekly and monthly reports, Excel, print, archiving

**Files:** create `src/{reports,render,xlsx,weeks}.js`, `test/{reports,weeks,xlsx}.test.js`

**Interfaces — produces:** `dailyReport(ctx, day)`, `weeklyReport(ctx, week)`, `monthlyReport(ctx, month)`; `workbook(sheets:[{name, widths, rows, headerRows}]) → Uint8Array`; `printPage(kind, report, org) → string`; `storeReport(ctx, kind, period, reason)`; routes `GET /api/reports/:kind/:period`, `…/xlsx`, `…/print`, `POST …/comments`, `GET /api/report-files/:id`, `GET /api/weeks`, `PUT /api/weeks/:week/missing`, `POST /api/weeks/:week/{remind,archive}`, `GET /api/archive`.

- [ ] Write tests: counts for a week with one missing, one draft, one returned, one pending; the sum of teams equals the total; archive refused on Wednesday and with a pending entry; after archiving, saving gives 409 and two files exist; a correction adds revision 2 and keeps revision 1; monthly counts archived weeks only and lists the open one; a mid-week joiner and a disabled account are not missing outside their period; `=1+1` and `<b>` stay text; the workbook opens in openpyxl right to left with the same numbers; search finds `أحمد` by `احمد` and `١٢` by `12`; monthly is refused to the archivist.
- [ ] Fail, implement, pass, commit.

### Task 5: Hourly jobs and backups

**Files:** create `src/{jobs,backup}.js`, `test/jobs.test.js`

**Interfaces — produces:** `runJobs(env, now) → string[]`; `createBackup(ctx)`, `verifyBackup(ctx, id)`, `restoreInto(db, bytes)`; `GET/POST /api/admin/backups`, `POST /api/admin/backups/:id/verify`.

- [ ] Write tests: the first run after midnight stores yesterday's report once, a second run does nothing; no daily report for Friday; the Thursday 18:00 run notifies only people with missing days; a restored copy equals the original table by table; a changed backup fails the check.
- [ ] Fail, implement, pass, commit.

### Task 6: Every role against every route

**Files:** create `test/roles.test.js`; read the route table from `src/app.js`

- [ ] Write a test that calls every route as each role and as a visitor: 401 for a visitor, 403 for a role not listed, anything else for a listed role. The expected table is written out in the test, not read from the code.
- [ ] Run, fix, pass, commit.

### Task 7: Interface

**Files:** create `public/**`, `scripts/seed.js`, `test/e2e.mjs`

**Interfaces — consumes** all routes above. **Produces:** `platform = {request(url, init), openFile(url, name, type), canPrint, demo}` in `public/js/platform.js`, which the trial page replaces.

- [ ] Screens: login, password change; registrar (day, week strip, history); manager (approval, reports, archive); archivist (weeks, archive screen, reports, search); founder (month, reports, search); technical manager (accounts, teams, settings, log, backups).
- [ ] Browser test at 390 px and 1280 px: each role signs in and does its main action; no sideways scroll; no console error; a failed request keeps the typed text.
- [ ] Look at the screenshots, fix, pass, commit.

### Task 8: Trial page

**Files:** create `trial/{d1.js,r2.js,main.js,build.js}`, `test/trial.test.js`

- [ ] Test that the D1 and R2 stand-ins run a full week through the same `createApp`. Build the page, check it under the artifact's content policy with Playwright, publish it privately, declare `downloads` and `ui`.

### Task 9: Measure, document, update the map

- [ ] Measure login and Excel processor time at 20 people for a week and a month. Write `README.md`. Update the map page: free plan as the base, paid as the fallback, the new R2 price, the search tag. Commit and push.
