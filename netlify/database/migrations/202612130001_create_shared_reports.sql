CREATE TABLE IF NOT EXISTS shared_reports (
  id CHAR(32) PRIMARY KEY,
  username VARCHAR(39) NOT NULL,
  report JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS shared_reports_created_at_idx ON shared_reports (created_at DESC);
