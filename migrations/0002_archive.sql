CREATE TABLE IF NOT EXISTS archive_chunks (
  digest TEXT NOT NULL,
  part INTEGER NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY (digest, part)
);

CREATE TABLE IF NOT EXISTS archive_manifest (
  digest TEXT PRIMARY KEY NOT NULL,
  people INTEGER NOT NULL,
  families INTEGER NOT NULL,
  parts INTEGER NOT NULL,
  bytes INTEGER NOT NULL,
  created TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_archive_manifest_created ON archive_manifest(created DESC);
