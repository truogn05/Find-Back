-- New accounts are created only after email verification; existing users stay untouched.
CREATE TABLE IF NOT EXISTS user_usernames (
    user_id TEXT PRIMARY KEY REFERENCES users(id),
    username TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS pending_registrations (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    username TEXT NOT NULL,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    code_digest TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    next_send_at TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    send_count INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pending_registration_expiry ON pending_registrations(expires_at);
CREATE TABLE IF NOT EXISTS session_preferences (
    family_id TEXT PRIMARY KEY,
    remember INTEGER NOT NULL CHECK(remember IN (0,1))
);
