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

ALTER TABLE public.user_usernames ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pending_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_preferences ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON public.user_usernames, public.pending_registrations, public.session_preferences FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL ON public.user_usernames, public.pending_registrations, public.session_preferences FROM authenticated;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
        GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_usernames, public.pending_registrations, public.session_preferences TO service_role;
    END IF;
END $$;

INSERT INTO schema_migrations(version,name,applied_at) VALUES ('004_email_registration','Email registration challenges, usernames and session preferences',now()::text) ON CONFLICT(version) DO NOTHING;
