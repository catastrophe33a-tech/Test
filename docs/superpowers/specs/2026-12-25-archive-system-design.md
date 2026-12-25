# Archive system: design of the first trial version

Date: 2026-12-25. The owner approved the map («خريطة نظام الأرشفة») and asked for a first trial system, standalone, with hosting left for later.

## Intent

A team registers its work every day. A manager approves it, an archivist closes each week, and a founder reads the result. Today this is done with loose documents, so missing days and late changes are hard to see. The system must make three things certain: who registered and who did not, what was approved, and that an archived week does not change silently.

## Goals

- Five roles, each with its own account: registrar, manager, archivist, founder, technical manager.
- Daily, weekly and monthly reports, on screen, as Excel and as a print page.
- Nothing approved or archived is deleted or overwritten. Corrections add a version with a name and a reason.
- Runs on Cloudflare's free plan later without a rewrite. Runs locally now.
- The owner can try all five accounts from a phone.

## Non-goals for this version

Hosting, a domain, PDF files made on the server (needs Browser Run), email or WhatsApp, public holidays, adding a day's entry after its week is archived.

Anti-goals: a hidden change to approved content; a role check that exists only on the screen; sample data that looks real.

## Approaches

1. **One Cloudflare Worker with D1 and R2 (chosen, approved in the map).** One place for logic, no outside login service, free to start. Limits: 10 ms of processor time per request on the free plan, 50 subrequests, and SQLite only.
2. **Supabase with a static site.** Faster login setup, but the free plan pauses after a week without use and has no automatic backups.
3. **Extend the old Node app at the repository root.** Runs on one computer with files on its disk, so it has no path to the approved hosting.

## Data rules

- The week runs Saturday to Thursday. Friday cannot be registered. A week belongs to the month its Thursday falls in.
- Each team has expected days (a subset of the six). A registrar is expected from their start day to their end day.
- One entry per person per day: a daily report, one written text (up to 8,000 characters) with attached files. The owner confirmed this on 25 Dec 2026 («تقرير وملف»). Entries written before that hold tasks (title, detail), documents (title, reference number, category, attached files) and notes, and still read, count and can be corrected. An entry needs its report text, or for older entries a task or document, to be submitted.
- Today and earlier days of open weeks can be registered. Later days cannot.
- Status: `draft` → `pending` → `approved`, or `returned` with a note. Submitting again after a return can carry a reply. Saving a pending entry without submitting makes it a draft again.
- Received = pending or approved. Missing = an expected day, up to today, with nothing, a draft, or a returned entry.
- Approval stores version 1. A correction (manager only, reason required) stores the next version. Versions and the audit log cannot be updated or deleted: database triggers refuse it. An approved entry cannot be deleted either.
- Every save raises a revision number. Approving, returning or correcting an entry that changed since it was opened is refused.

## Weekly archive

- The archivist can archive from Thursday on. It is refused while an entry of that week is pending. Missing days are allowed. The archivist can write a reason for each, and the screen warns about those without one.
- Archiving locks the week, records the archivist's name, and stores the Excel file and the print page, with SHA-256 of each.
- A correction in an archived week stores a new revision of its files. Earlier revisions stay.

## Reports

| Report | Holds | Seen by |
|---|---|---|
| Daily | per team: expected, received, missing, awaiting approval, and each entry | manager, archivist, founder |
| Weekly | the same for six days as a grid, missing days with reasons, sign-off, files | manager, archivist, founder |
| Monthly | archived weeks only, rate per team and per person, attached files per person, and documents by category for older entries. A week not archived is listed as «أسبوع غير مؤرشف» and not counted | founder, manager |

Managers can comment on a report. The founder and the archivist see the comments.

The archive search covers approved entries by title, reference number, person, team and date. It ignores Arabic spelling variants (أ/ا، ة/ه، ى/ي، diacritics) and reads Arabic and Western digits alike.

## Accounts and security

- No self-registration. The technical manager creates accounts, teams, expected days and settings, reads the audit log, makes and checks backups. They do not see entry content or files, and get no backup download.
- **Passwords.** Measured here: 100,000 rounds of PBKDF2 take about 15 ms, over the free plan's 10 ms. So the browser does the heavy part: 600,000 rounds of PBKDF2-SHA256, salted with the username. The server runs 20,000 more with a random salt and stores only that. The password itself never reaches the server. Consequence: length rules (10 characters or more) are checked in the browser only.
- The temporary password is made in the technical manager's browser and shown once. The first login forces a change.
- The session is a random token in a `__Host-` cookie: HttpOnly, Secure, SameSite=Strict. The server stores only its hash. It ends after 12 hours without use, on logout, on a password change, and when an account is disabled.
- Five wrong passwords lock that username for 15 minutes. Unknown usernames behave the same. Wrong current passwords typed inside the system count too, and the fifth ends that account's sessions.
- Thirty wrong sign-ins from one address within 15 minutes, under any usernames, stop that address for 15 minutes. The address is kept only as a SHA-256. Each lock and stop sends a notification to the technical managers.
- Every route lists the roles it allows, and the server checks them on every request. Writes from another site are refused.
- Attachments: PDF, PNG or JPG up to 10 MB. The first bytes are checked, not only the name. The browser sends the SHA-256 and storage verifies it. Files are served with `nosniff` and a sandbox policy.
- The audit log records logins, failures, submissions, reviews, corrections, archiving, account changes, settings and backups.

## Scheduled work

One hourly run reads the time zone from settings (default Asia/Baghdad) and does what is due, each job once (a job that was cut off is tried again after three hours): yesterday's daily report stored after midnight, a note to registrars with missing days on Thursday at 18:00, a backup on Friday, and the monthly report stored on the first day of the next month. Reminders are notices inside the system.

A backup is a compressed copy of every table except sessions and login attempts, stored in R2. Checking it reads it back, compares its SHA-256, and compares the row count of each table. A test restores a backup into an empty database and compares the contents. The technical manager can download each backup, and can restore one from storage into a new database only: one that holds no teams, entries, archived weeks or stored reports, and no account but their own. The restore asks for their password, keeps the audit log's rows and adds the copy's after them, puts the copy back on the list of backups, and signs everyone out.

## Interface

Arabic, right to left, phone first. Archive Desk colours (dark), Cairo for text, Aref Ruqaa for page titles, both copied into the app's folder. Dates as DD/MM/YYYY with Western digits. The week grid of people and days is the main picture of the archive, manager and founder screens.

## How the owner tries it

A private page runs the same interface and the same server code inside the browser, with SQLite in the page in place of D1. It holds sample data marked as such and one-tap entry to each account. What is typed there stays in that browser. It is for trying, not for real work.

## Left to the builder

File layout, wording of messages, table layout on phones, and internal function names.
