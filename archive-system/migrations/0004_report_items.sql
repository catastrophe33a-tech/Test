-- A day's entry is now one written report with its files: an item of kind 'report'.
-- Tasks and documents written before stay as they are. SQLite cannot change a CHECK, so the table is made again.
CREATE TABLE entry_items_new (
  entry_id INTEGER NOT NULL REFERENCES entries (id),
  id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('report', 'task', 'document')),
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  ref TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL,
  PRIMARY KEY (entry_id, id)
);
INSERT INTO entry_items_new (entry_id, id, kind, title, detail, ref, category, position)
  SELECT entry_id, id, kind, title, detail, ref, category, position FROM entry_items;
DROP TABLE entry_items;
ALTER TABLE entry_items_new RENAME TO entry_items;
