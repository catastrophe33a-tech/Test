-- A run writes its name before the work and `done` after it, so work that was cut off can be told apart and tried again.
ALTER TABLE job_runs ADD COLUMN done INTEGER NOT NULL DEFAULT 1;
