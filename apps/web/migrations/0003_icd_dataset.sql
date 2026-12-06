-- One row describing the CMS mappings file currently loaded in D1. Maintained
-- by scripts/sync_cms_mappings.py (which also creates it if missing) and read
-- by the website's About page.
CREATE TABLE IF NOT EXISTS icd_dataset (
  id            INTEGER PRIMARY KEY CHECK (id = 1),
  source_file   TEXT NOT NULL,   -- e.g. "2027 Initial ICD-10-CM Mappings.xlsx"
  source_url    TEXT,            -- CMS zip it came from
  payment_years TEXT,            -- payment year(s) of the flag columns, e.g. "2026"
  row_count     INTEGER,
  code_count    INTEGER,
  content_hash  TEXT,
  loaded_at     TEXT,            -- when this content was loaded (UTC)
  checked_at    TEXT NOT NULL    -- last time the sync checked CMS (UTC)
);
