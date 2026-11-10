-- FindBack V1 + V2 + V3 PostgreSQL Schema for Supabase

CREATE TABLE IF NOT EXISTS users(
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE,
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('USER','ADMIN')),
    status TEXT NOT NULL CHECK(status IN ('ACTIVE','LOCKED')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    phone TEXT,
    phone_verified_at TEXT,
    has_password INTEGER NOT NULL DEFAULT 1,
    avatar_key TEXT,
    locale TEXT NOT NULL DEFAULT 'vi',
    theme TEXT NOT NULL DEFAULT 'system'
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_phone ON users(phone) WHERE phone IS NOT NULL;

CREATE TABLE IF NOT EXISTS sessions(
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    family_id TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    revoked_at TEXT,
    replaced_by TEXT
);

CREATE TABLE IF NOT EXISTS categories(
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS areas(
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    zone TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS posts(
    id TEXT PRIMARY KEY,
    author_id TEXT NOT NULL REFERENCES users(id),
    type TEXT NOT NULL CHECK(type IN ('LOST','FOUND')),
    status TEXT NOT NULL CHECK(status IN ('PENDING','OPEN','REJECTED','RESERVED','RESOLVED','CLOSED','HIDDEN')),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    category_id TEXT NOT NULL REFERENCES categories(id),
    area_id TEXT NOT NULL REFERENCES areas(id),
    event_at TEXT NOT NULL,
    moderation_reason TEXT,
    close_reason TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS post_images(
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL REFERENCES posts(id),
    storage_key TEXT NOT NULL UNIQUE,
    mime TEXT NOT NULL,
    bytes INTEGER NOT NULL,
    sort_order INTEGER NOT NULL,
    embedding TEXT,
    model_version TEXT,
    UNIQUE(post_id,sort_order),
    CHECK((embedding IS NULL AND model_version IS NULL) OR (embedding IS NOT NULL AND model_version IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS claims(
    id TEXT PRIMARY KEY,
    found_post_id TEXT NOT NULL REFERENCES posts(id),
    lost_post_id TEXT REFERENCES posts(id),
    claimant_id TEXT NOT NULL REFERENCES users(id),
    finder_id TEXT NOT NULL REFERENCES users(id),
    evidence TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('SUBMITTED','ACCEPTED','REJECTED','CANCELLED','DISPUTED','COMPLETED')),
    decision_reason TEXT,
    finder_confirmed_at TEXT,
    claimant_confirmed_at TEXT,
    finder_cancel_at TEXT,
    claimant_cancel_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK(claimant_id<>finder_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_claim_found_reserved ON claims(found_post_id) WHERE status IN ('ACCEPTED','DISPUTED');
CREATE UNIQUE INDEX IF NOT EXISTS uq_claim_lost_reserved ON claims(lost_post_id) WHERE lost_post_id IS NOT NULL AND status IN ('ACCEPTED','DISPUTED');
CREATE UNIQUE INDEX IF NOT EXISTS uq_claim_active_user ON claims(found_post_id,claimant_id) WHERE status IN ('SUBMITTED','ACCEPTED','DISPUTED');

CREATE TABLE IF NOT EXISTS messages(
    id TEXT PRIMARY KEY,
    claim_id TEXT NOT NULL REFERENCES claims(id),
    sender_id TEXT NOT NULL REFERENCES users(id),
    body TEXT NOT NULL,
    client_msg_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(claim_id,sender_id,client_msg_id)
);

CREATE TABLE IF NOT EXISTS notifications(
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    event_key TEXT NOT NULL,
    type TEXT NOT NULL,
    payload TEXT NOT NULL,
    read_at TEXT,
    created_at TEXT NOT NULL,
    UNIQUE(user_id,event_key)
);

CREATE TABLE IF NOT EXISTS reports(
    id TEXT PRIMARY KEY,
    reporter_id TEXT NOT NULL REFERENCES users(id),
    post_id TEXT REFERENCES posts(id),
    message_id TEXT REFERENCES messages(id),
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'OPEN',
    resolved_by TEXT REFERENCES users(id),
    resolution TEXT,
    resolved_at TEXT,
    created_at TEXT NOT NULL,
    CHECK((post_id IS NULL) <> (message_id IS NULL))
);

CREATE TABLE IF NOT EXISTS disputes(
    id TEXT PRIMARY KEY,
    claim_id TEXT NOT NULL REFERENCES claims(id),
    opened_by TEXT NOT NULL REFERENCES users(id),
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'OPEN',
    resolution TEXT,
    resolved_by TEXT REFERENCES users(id),
    resolved_at TEXT,
    created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_dispute_open ON disputes(claim_id) WHERE status='OPEN';

CREATE TABLE IF NOT EXISTS audit_logs(
    id TEXT PRIMARY KEY,
    actor_id TEXT REFERENCES users(id),
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    reason TEXT,
    metadata TEXT NOT NULL,
    request_id TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cleanup_jobs(
    id TEXT PRIMARY KEY,
    storage_key TEXT NOT NULL UNIQUE,
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    status TEXT NOT NULL DEFAULT 'PENDING',
    next_attempt_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS post_locations(
    post_id TEXT PRIMARY KEY REFERENCES posts(id),
    lat DOUBLE PRECISION NOT NULL CHECK(lat BETWEEN -90 AND 90),
    lng DOUBLE PRECISION NOT NULL CHECK(lng BETWEEN -180 AND 180),
    precision_m INTEGER NOT NULL CHECK(precision_m BETWEEN 100 AND 5000)
);

CREATE TABLE IF NOT EXISTS account_settings(
    user_id TEXT PRIMARY KEY REFERENCES users(id),
    verified_at TEXT,
    email_enabled INTEGER NOT NULL DEFAULT 1,
    message_email INTEGER NOT NULL DEFAULT 0,
    push_enabled INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS account_tokens(
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    purpose TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used_at TEXT
);

CREATE TABLE IF NOT EXISTS email_jobs(
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    event_key TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PENDING',
    attempts INTEGER NOT NULL DEFAULT 0,
    next_at TEXT NOT NULL,
    last_error TEXT,
    UNIQUE(user_id,event_key)
);

CREATE TABLE IF NOT EXISTS conversations(
    id TEXT PRIMARY KEY,
    user_a TEXT NOT NULL REFERENCES users(id),
    user_b TEXT NOT NULL REFERENCES users(id),
    post_id TEXT NOT NULL REFERENCES posts(id),
    status TEXT NOT NULL DEFAULT 'REQUESTED',
    requested_by TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL,
    UNIQUE(user_a,user_b,post_id),
    CHECK(user_a<>user_b)
);

CREATE TABLE IF NOT EXISTS conversation_members(
    conversation_id TEXT NOT NULL REFERENCES conversations(id),
    user_id TEXT NOT NULL REFERENCES users(id),
    read_at TEXT,
    delivered_at TEXT,
    muted INTEGER NOT NULL DEFAULT 0,
    archived INTEGER NOT NULL DEFAULT 0,
    pinned INTEGER NOT NULL DEFAULT 0,
    typing_until TEXT,
    PRIMARY KEY(conversation_id,user_id)
);

CREATE TABLE IF NOT EXISTS chat_messages(
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id),
    sender_id TEXT NOT NULL REFERENCES users(id),
    client_id TEXT NOT NULL,
    body TEXT NOT NULL,
    storage_key TEXT,
    reply_id TEXT REFERENCES chat_messages(id),
    removed_at TEXT,
    created_at TEXT NOT NULL,
    UNIQUE(conversation_id,sender_id,client_id)
);

CREATE TABLE IF NOT EXISTS blocks(
    user_id TEXT NOT NULL REFERENCES users(id),
    blocked_id TEXT NOT NULL REFERENCES users(id),
    PRIMARY KEY(user_id,blocked_id)
);

CREATE TABLE IF NOT EXISTS chat_reports(
    id TEXT PRIMARY KEY,
    message_id TEXT NOT NULL REFERENCES chat_messages(id),
    reporter_id TEXT NOT NULL REFERENCES users(id),
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'OPEN',
    resolution TEXT,
    resolved_by TEXT REFERENCES users(id),
    created_at TEXT NOT NULL,
    UNIQUE(message_id,reporter_id)
);

CREATE TABLE IF NOT EXISTS appointments(
    id TEXT PRIMARY KEY,
    claim_id TEXT NOT NULL REFERENCES claims(id),
    proposed_by TEXT NOT NULL REFERENCES users(id),
    starts_at TEXT NOT NULL,
    place TEXT NOT NULL,
    lat DOUBLE PRECISION,
    lng DOUBLE PRECISION,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_appointment ON appointments(claim_id) WHERE status IN ('PROPOSED','ACCEPTED');

CREATE TABLE IF NOT EXISTS handover_codes(
    code_hash TEXT PRIMARY KEY,
    claim_id TEXT NOT NULL REFERENCES claims(id),
    expires_at TEXT NOT NULL,
    used_at TEXT
);

CREATE TABLE IF NOT EXISTS reviews(
    claim_id TEXT NOT NULL REFERENCES claims(id),
    reviewer_id TEXT NOT NULL REFERENCES users(id),
    reviewee_id TEXT NOT NULL REFERENCES users(id),
    rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY(claim_id,reviewer_id)
);

CREATE TABLE IF NOT EXISTS watches(
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    keyword TEXT NOT NULL,
    category_id TEXT REFERENCES categories(id),
    lat DOUBLE PRECISION,
    lng DOUBLE PRECISION,
    radius_m INTEGER NOT NULL,
    expires_at TEXT NOT NULL,
    embedding TEXT,
    model_version TEXT,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS push_subscriptions(
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    endpoint TEXT NOT NULL UNIQUE,
    subscription TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS centers(
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    address TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS center_members(
    center_id TEXT NOT NULL REFERENCES centers(id),
    user_id TEXT NOT NULL REFERENCES users(id),
    PRIMARY KEY(center_id,user_id)
);

CREATE TABLE IF NOT EXISTS center_items(
    id TEXT PRIMARY KEY,
    center_id TEXT NOT NULL REFERENCES centers(id),
    post_id TEXT NOT NULL UNIQUE REFERENCES posts(id),
    shelf TEXT NOT NULL,
    status TEXT NOT NULL,
    received_by TEXT NOT NULL REFERENCES users(id),
    released_by TEXT REFERENCES users(id),
    created_at TEXT NOT NULL,
    released_at TEXT
);

CREATE TABLE IF NOT EXISTS security_events(
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    action TEXT NOT NULL,
    created_at TEXT NOT NULL,
    ip TEXT,
    user_agent TEXT,
    metadata TEXT
);

CREATE TABLE IF NOT EXISTS presence(
    user_id TEXT PRIMARY KEY REFERENCES users(id),
    seen_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS push_deliveries(
    notification_id TEXT NOT NULL REFERENCES notifications(id),
    subscription_id TEXT NOT NULL REFERENCES push_subscriptions(id),
    status TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    next_at TEXT NOT NULL,
    PRIMARY KEY(notification_id,subscription_id)
);

CREATE TABLE IF NOT EXISTS google_identities(
    subject TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE REFERENCES users(id),
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS totp_settings(
    user_id TEXT PRIMARY KEY REFERENCES users(id),
    secret_cipher TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 0,
    last_counter BIGINT NOT NULL DEFAULT -1
);

CREATE TABLE IF NOT EXISTS recovery_codes(
    code_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    used_at TEXT
);

CREATE TABLE IF NOT EXISTS deletion_requests(
    user_id TEXT PRIMARY KEY REFERENCES users(id),
    status TEXT NOT NULL,
    reason TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS digest_preferences(
    user_id TEXT PRIMARY KEY REFERENCES users(id),
    enabled INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS otp_codes(
    id TEXT PRIMARY KEY,
    target TEXT NOT NULL,
    channel TEXT NOT NULL CHECK(channel IN ('EMAIL','SMS')),
    purpose TEXT NOT NULL CHECK(purpose IN ('REGISTER','LOGIN','VERIFY_PHONE','VERIFY_EMAIL','RESET_PASSWORD')),
    user_id TEXT REFERENCES users(id),
    code_hash TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mfa_challenges(
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    provider TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS schema_migrations(
    version TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    applied_at TEXT NOT NULL
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_posts_filter ON posts(status,type,category_id,area_id,event_at);
CREATE INDEX IF NOT EXISTS idx_posts_author ON posts(author_id);
CREATE INDEX IF NOT EXISTS idx_posts_created ON posts(created_at DESC, id ASC);
CREATE INDEX IF NOT EXISTS idx_posts_status_created ON posts(status, created_at DESC, id ASC);
CREATE INDEX IF NOT EXISTS idx_claim_lost ON claims(lost_post_id);
CREATE INDEX IF NOT EXISTS idx_claim_found ON claims(found_post_id);
CREATE INDEX IF NOT EXISTS idx_claim_users ON claims(claimant_id,finder_id);
CREATE INDEX IF NOT EXISTS idx_messages_claim ON messages(claim_id,created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id,created_at);
CREATE INDEX IF NOT EXISTS idx_chat_messages ON chat_messages(conversation_id,created_at,id);
CREATE INDEX IF NOT EXISTS idx_otp_target_purpose ON otp_codes(target, purpose, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_user ON security_events(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_jobs_status_next ON email_jobs(status, next_at);
CREATE INDEX IF NOT EXISTS idx_sessions_user_active ON sessions(user_id, revoked_at, expires_at);

-- Default categories and areas
INSERT INTO categories(id,name) VALUES
    (gen_random_uuid()::text, 'Điện tử'),
    (gen_random_uuid()::text, 'Sách và văn phòng phẩm'),
    (gen_random_uuid()::text, 'Đồ dùng cá nhân'),
    (gen_random_uuid()::text, 'Quần áo'),
    (gen_random_uuid()::text, 'Phụ kiện'),
    (gen_random_uuid()::text, 'Khác')
ON CONFLICT(name) DO NOTHING;

INSERT INTO areas(id,name,zone) VALUES
    (gen_random_uuid()::text, 'Thư viện', 'Học tập'),
    (gen_random_uuid()::text, 'Khu giảng đường', 'Học tập'),
    (gen_random_uuid()::text, 'Sân thể thao', 'Sinh hoạt'),
    (gen_random_uuid()::text, 'Căn tin', 'Sinh hoạt'),
    (gen_random_uuid()::text, 'Khu khác', 'Khác')
ON CONFLICT(name) DO NOTHING;

-- Mark Node.js app migrations as applied
INSERT INTO schema_migrations(version, name, applied_at) VALUES
    ('001_v3_auth_phone_profile', 'Applied via Supabase migration init_findback_v3_schema', now()::text),
    ('002_v3_indexes', 'Applied via Supabase migration init_findback_v3_schema', now()::text),
    ('003_supabase_rls_lockdown', 'Applied via Supabase migration init_findback_v3_schema', now()::text)
ON CONFLICT(version) DO NOTHING;

-- Enable Row Level Security on all public tables (backend uses postgres/service_role, anon PostgREST blocked by default)
DO $$
DECLARE
    r record;
BEGIN
    FOR r IN
        SELECT tablename
        FROM pg_tables
        WHERE schemaname = 'public'
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tablename);
    END LOOP;
END $$;
