-- The service is now free and login-free: bulk jobs are no longer owned by a
-- user (the unguessable job ID is the access token). Rebuild bulk_jobs without
-- the NOT NULL user_id → users(id) foreign key.
--
-- The legacy users / api_keys / usage_logs tables are left in place (unused)
-- so no historical data is destroyed. Drop them manually if you don't need it.

CREATE TABLE bulk_jobs_new (
  id            TEXT PRIMARY KEY,
  r2_input_key  TEXT NOT NULL,
  r2_output_key TEXT,
  status        TEXT NOT NULL DEFAULT 'queued'
                CHECK (status IN ('queued','processing','completed','failed')),
  row_count     INTEGER,
  error         TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at  TEXT
);

INSERT INTO bulk_jobs_new
  (id, r2_input_key, r2_output_key, status, row_count, error, created_at, completed_at)
SELECT id, r2_input_key, r2_output_key, status, row_count, error, created_at, completed_at
FROM bulk_jobs;

DROP TABLE bulk_jobs;
ALTER TABLE bulk_jobs_new RENAME TO bulk_jobs;

CREATE INDEX IF NOT EXISTS idx_bulk_jobs_status ON bulk_jobs(status);
