-- Existing revisions have no recorded actor.
ALTER TABLE versions ADD COLUMN actor TEXT;

CREATE TABLE IF NOT EXISTS public_media (
  key TEXT PRIMARY KEY NOT NULL
);
