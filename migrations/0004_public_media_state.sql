-- Marks a revision for which the guest media index has been populated.
-- Legacy installations rebuild this index on first use after migration.
CREATE TABLE IF NOT EXISTS public_media_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL
);
