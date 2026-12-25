-- Days are 'YYYY-MM-DD' in the zone from settings. Times are milliseconds since 1970 UTC.
-- A week is named by its Saturday.

CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO settings (key, value) VALUES ('org_name', 'نظام الأرشفة'), ('time_zone', 'Asia/Baghdad');

CREATE TABLE teams (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  expected_days TEXT NOT NULL DEFAULT '0,1,2,3,4,5', -- 0 is Saturday, 5 is Thursday
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('registrar', 'manager', 'archivist', 'founder', 'tech')),
  team_id INTEGER REFERENCES teams (id),
  hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  rounds INTEGER NOT NULL,
  must_change INTEGER NOT NULL DEFAULT 1,
  active INTEGER NOT NULL DEFAULT 1,
  start_day TEXT NOT NULL,
  end_day TEXT,
  created_at INTEGER NOT NULL,
  CHECK (role <> 'registrar' OR team_id IS NOT NULL)
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users (id),
  created_at INTEGER NOT NULL,
  seen_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);

-- Counted by username, known or not, so an unknown name behaves like a known one.
CREATE TABLE login_attempts (
  username TEXT PRIMARY KEY,
  failed INTEGER NOT NULL,
  locked_until INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

CREATE TABLE entries (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users (id),
  team_id INTEGER NOT NULL REFERENCES teams (id),
  day TEXT NOT NULL,
  week TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'pending', 'returned', 'approved')),
  notes TEXT NOT NULL DEFAULT '',
  reply TEXT NOT NULL DEFAULT '',
  review_note TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 0, -- 0 until the first approval
  rev INTEGER NOT NULL DEFAULT 1,     -- raised by every save
  op TEXT NOT NULL,                   -- marks the last write, so a batch can tell whether it won
  search TEXT NOT NULL DEFAULT '',
  submitted_at INTEGER,
  reviewed_at INTEGER,
  reviewed_by INTEGER REFERENCES users (id),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (user_id, day)
);
CREATE INDEX entries_day ON entries (day);
CREATE INDEX entries_week ON entries (week);
CREATE INDEX entries_status ON entries (status, day);

CREATE TABLE entry_items (
  entry_id INTEGER NOT NULL REFERENCES entries (id),
  id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('task', 'document')),
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  ref TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL,
  PRIMARY KEY (entry_id, id)
);

CREATE TABLE attachments (
  id INTEGER PRIMARY KEY,
  entry_id INTEGER NOT NULL REFERENCES entries (id),
  item_id TEXT NOT NULL,
  name TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  r2_key TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  removed_at INTEGER
);
CREATE INDEX attachments_entry ON attachments (entry_id);

-- Every approved form of an entry: version 1 on approval, then one per correction.
CREATE TABLE entry_versions (
  id INTEGER PRIMARY KEY,
  entry_id INTEGER NOT NULL REFERENCES entries (id),
  version INTEGER NOT NULL,
  content TEXT NOT NULL,
  reason TEXT NOT NULL,
  changed_by INTEGER NOT NULL REFERENCES users (id),
  changed_at INTEGER NOT NULL,
  UNIQUE (entry_id, version)
);
CREATE INDEX entry_versions_time ON entry_versions (changed_at);

-- A row here means the week is archived and locked.
CREATE TABLE weeks (
  start TEXT PRIMARY KEY,
  archived_at INTEGER NOT NULL,
  archived_by INTEGER NOT NULL REFERENCES users (id),
  archivist TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT ''
);

-- Who was expected on which days, frozen when the week is archived.
CREATE TABLE week_roster (
  week TEXT NOT NULL REFERENCES weeks (start),
  user_id INTEGER NOT NULL REFERENCES users (id),
  user_name TEXT NOT NULL,
  team_id INTEGER NOT NULL,
  team_name TEXT NOT NULL,
  days TEXT NOT NULL, -- expected days, comma separated
  PRIMARY KEY (week, user_id)
);

CREATE TABLE missing_notes (
  user_id INTEGER NOT NULL REFERENCES users (id),
  day TEXT NOT NULL,
  week TEXT NOT NULL,
  reason TEXT NOT NULL,
  written_by INTEGER NOT NULL REFERENCES users (id),
  written_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, day)
);
CREATE INDEX missing_notes_week ON missing_notes (week);

CREATE TABLE report_files (
  id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('daily', 'weekly', 'monthly')),
  period TEXT NOT NULL,
  revision INTEGER NOT NULL,
  format TEXT NOT NULL CHECK (format IN ('xlsx', 'html')),
  r2_key TEXT NOT NULL UNIQUE,
  sha256 TEXT NOT NULL,
  size INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_by INTEGER REFERENCES users (id), -- empty when the system made it
  created_at INTEGER NOT NULL,
  UNIQUE (kind, period, revision, format)
);

CREATE TABLE report_comments (
  id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL,
  period TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users (id),
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX report_comments_period ON report_comments (kind, period);

CREATE TABLE notifications (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users (id),
  body TEXT NOT NULL,
  link TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  read_at INTEGER
);
CREATE INDEX notifications_user ON notifications (user_id, id);

CREATE TABLE audit_log (
  id INTEGER PRIMARY KEY,
  at INTEGER NOT NULL,
  user_id INTEGER,
  user_name TEXT NOT NULL,
  role TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT ''
);

CREATE TABLE backups (
  id INTEGER PRIMARY KEY,
  r2_key TEXT NOT NULL UNIQUE,
  sha256 TEXT NOT NULL,
  size INTEGER NOT NULL,
  counts TEXT NOT NULL, -- rows per table
  created_at INTEGER NOT NULL,
  checked_at INTEGER,
  check_result TEXT
);

CREATE TABLE job_runs (key TEXT PRIMARY KEY, at INTEGER NOT NULL);

-- The rules below hold even if the code has a mistake.

CREATE TRIGGER audit_log_no_update BEFORE UPDATE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit_log cannot be changed'); END;
CREATE TRIGGER audit_log_no_delete BEFORE DELETE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit_log cannot be deleted'); END;

CREATE TRIGGER entry_versions_no_update BEFORE UPDATE ON entry_versions
BEGIN SELECT RAISE(ABORT, 'entry_versions cannot be changed'); END;
CREATE TRIGGER entry_versions_no_delete BEFORE DELETE ON entry_versions
BEGIN SELECT RAISE(ABORT, 'entry_versions cannot be deleted'); END;

CREATE TRIGGER report_files_no_update BEFORE UPDATE ON report_files
BEGIN SELECT RAISE(ABORT, 'report_files cannot be changed'); END;
CREATE TRIGGER report_files_no_delete BEFORE DELETE ON report_files
BEGIN SELECT RAISE(ABORT, 'report_files cannot be deleted'); END;

CREATE TRIGGER weeks_no_update BEFORE UPDATE ON weeks
BEGIN SELECT RAISE(ABORT, 'an archived week cannot be changed'); END;
CREATE TRIGGER weeks_no_delete BEFORE DELETE ON weeks
BEGIN SELECT RAISE(ABORT, 'an archived week cannot be reopened'); END;

CREATE TRIGGER entries_no_delete BEFORE DELETE ON entries WHEN OLD.version > 0
BEGIN SELECT RAISE(ABORT, 'an approved entry cannot be deleted'); END;
CREATE TRIGGER entries_new_version BEFORE UPDATE ON entries
WHEN OLD.status = 'approved' AND (NEW.status <> 'approved' OR NEW.version <> OLD.version + 1)
BEGIN SELECT RAISE(ABORT, 'an approved entry changes only by a new version'); END;
CREATE TRIGGER entries_locked_insert BEFORE INSERT ON entries
WHEN EXISTS (SELECT 1 FROM weeks WHERE start = NEW.week)
BEGIN SELECT RAISE(ABORT, 'week_archived'); END;
CREATE TRIGGER entries_locked_update BEFORE UPDATE ON entries
WHEN OLD.status <> 'approved' AND EXISTS (SELECT 1 FROM weeks WHERE start = NEW.week)
BEGIN SELECT RAISE(ABORT, 'week_archived'); END;

-- A file that was ever sent for approval stays, even if it was taken off the entry.
CREATE TRIGGER attachments_no_delete BEFORE DELETE ON attachments
WHEN EXISTS (SELECT 1 FROM entries WHERE id = OLD.entry_id AND submitted_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'a submitted file cannot be deleted'); END;
