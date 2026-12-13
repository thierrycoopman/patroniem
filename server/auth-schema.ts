// SQLite and D1 share these statements. Run the entire script, including each trigger body.
export const authSchema = `
CREATE TABLE IF NOT EXISTS users (
  email TEXT PRIMARY KEY NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('reader','admin')),
  status TEXT NOT NULL CHECK (status IN ('invited','active','disabled')),
  created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS login_tokens (
  digest TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL REFERENCES users(email) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS login_tokens_email ON login_tokens(email);
CREATE INDEX IF NOT EXISTS login_tokens_expiry ON login_tokens(expires);
CREATE TABLE IF NOT EXISTS sessions (
  digest TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL REFERENCES users(email) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_email ON sessions(email);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);
CREATE TABLE IF NOT EXISTS login_attempts (
  subject TEXT NOT NULL,
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS login_attempts_subject ON login_attempts(subject,created);
CREATE INDEX IF NOT EXISTS login_attempts_time ON login_attempts(created);

CREATE TRIGGER IF NOT EXISTS consume_login_links AFTER INSERT ON sessions
BEGIN
  DELETE FROM login_tokens WHERE email=NEW.email;
  UPDATE users SET status='active' WHERE email=NEW.email AND status='invited';
END;
CREATE TRIGGER IF NOT EXISTS revoke_disabled_user AFTER UPDATE OF status ON users
WHEN NEW.status='disabled'
BEGIN
  DELETE FROM login_tokens WHERE email=NEW.email;
  DELETE FROM sessions WHERE email=NEW.email;
END;
`
