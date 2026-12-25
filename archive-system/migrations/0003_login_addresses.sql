-- Failed sign-ins counted by where they come from, so one place cannot try thousands of usernames.
-- The address is kept only as a SHA-256, never as it was.
CREATE TABLE login_addresses (
  address TEXT PRIMARY KEY,
  failed INTEGER NOT NULL,
  since INTEGER NOT NULL,                 -- when this count started
  blocked_until INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
