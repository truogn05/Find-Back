import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

export async function runMigrations({ db, pool }) {
    const isPg = !!pool;
    const nowIso = () => new Date().toISOString();

    const exec = async (sql) => {
        if (isPg) await pool.query(sql);
        else db.exec(sql);
    };

    const qAll = async (sql, ...params) => {
        if (isPg) {
            let n = 0;
            return (
                await pool.query(
                    sql.replace(/\?/g, () => '$' + ++n),
                    params
                )
            ).rows;
        }
        return db.prepare(sql).all(...params);
    };

    const qGet = async (sql, ...params) => (await qAll(sql, ...params))[0] || null;

    const qRun = async (sql, ...params) => {
        if (isPg) {
            let n = 0;
            return pool.query(
                sql.replace(/\?/g, () => '$' + ++n),
                params
            );
        }
        return db.prepare(sql).run(...params);
    };

    const hasColumn = async (table, column) => {
        if (isPg) {
            return !!(await qGet(
                "SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=? AND column_name=?",
                table,
                column
            ));
        }
        const cols = db.prepare(`PRAGMA table_info(${table})`).all();
        return cols.some((c) => c.name === column);
    };

    const addColumnIfMissing = async (table, column, definition) => {
        if (!(await hasColumn(table, column))) {
            await exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
        }
    };

    await exec(
        'CREATE TABLE IF NOT EXISTS schema_migrations(version TEXT PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL);'
    );

    const migrations = [
        {
            version: '001_v3_auth_phone_profile',
            name: 'Relax users.email for phone accounts, add user profile/phone fields, otp_codes, mfa_challenges, and extended security_events',
            async up() {
                if (isPg) {
                    await exec('ALTER TABLE users ALTER COLUMN email DROP NOT NULL;');
                } else {
                    const cols = db.prepare('PRAGMA table_info(users)').all();
                    const emailCol = cols.find((c) => c.name === 'email');
                    if (emailCol && emailCol.notnull === 1) {
                        const existingCols = cols.map((c) => c.name);
                        const colDefs = cols.map((c) => {
                            if (c.name === 'id') return 'id TEXT PRIMARY KEY';
                            if (c.name === 'email') return 'email TEXT UNIQUE';
                            if (c.name === 'role')
                                return "role TEXT NOT NULL CHECK(role IN ('USER','ADMIN'))";
                            if (c.name === 'status')
                                return "status TEXT NOT NULL CHECK(status IN ('ACTIVE','LOCKED'))";
                            const nn = c.notnull ? ' NOT NULL' : '';
                            const def = c.dflt_value != null ? ` DEFAULT ${c.dflt_value}` : '';
                            return `${c.name} ${c.type || 'TEXT'}${nn}${def}`;
                        });
                        db.exec('PRAGMA foreign_keys=OFF;');
                        db.exec('BEGIN;');
                        try {
                            db.exec(`CREATE TABLE users_v3_tmp(${colDefs.join(',')});`);
                            const list = existingCols.join(',');
                            db.exec(`INSERT INTO users_v3_tmp(${list}) SELECT ${list} FROM users;`);
                            db.exec('DROP TABLE users;');
                            db.exec('ALTER TABLE users_v3_tmp RENAME TO users;');
                            db.exec('COMMIT;');
                        } catch (err) {
                            db.exec('ROLLBACK;');
                            throw err;
                        } finally {
                            db.exec('PRAGMA foreign_keys=ON;');
                        }
                    }
                }

                await addColumnIfMissing('users', 'phone', 'TEXT');
                await addColumnIfMissing('users', 'phone_verified_at', 'TEXT');
                await addColumnIfMissing('users', 'has_password', 'INTEGER NOT NULL DEFAULT 1');
                await addColumnIfMissing('users', 'avatar_key', 'TEXT');
                await addColumnIfMissing('users', 'locale', "TEXT NOT NULL DEFAULT 'vi'");
                await addColumnIfMissing('users', 'theme', "TEXT NOT NULL DEFAULT 'system'");

                await exec(
                    'CREATE UNIQUE INDEX IF NOT EXISTS uq_users_phone ON users(phone) WHERE phone IS NOT NULL;'
                );

                await exec(
                    "CREATE TABLE IF NOT EXISTS otp_codes(id TEXT PRIMARY KEY, target TEXT NOT NULL, channel TEXT NOT NULL CHECK(channel IN ('EMAIL','SMS')), purpose TEXT NOT NULL CHECK(purpose IN ('REGISTER','LOGIN','VERIFY_PHONE','VERIFY_EMAIL','RESET_PASSWORD')), user_id TEXT REFERENCES users(id), code_hash TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, max_attempts INTEGER NOT NULL DEFAULT 5, expires_at TEXT NOT NULL, used_at TEXT, created_at TEXT NOT NULL);"
                );
                await exec(
                    'CREATE TABLE IF NOT EXISTS mfa_challenges(token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), provider TEXT NOT NULL, expires_at TEXT NOT NULL, used_at TEXT, created_at TEXT NOT NULL);'
                );

                await addColumnIfMissing('security_events', 'ip', 'TEXT');
                await addColumnIfMissing('security_events', 'user_agent', 'TEXT');
                await addColumnIfMissing('security_events', 'metadata', 'TEXT');
            },
        },
        {
            version: '002_v3_indexes',
            name: 'Add indexes for post listing, OTP lookup, security events, email jobs, and sessions',
            async up() {
                await exec(
                    'CREATE INDEX IF NOT EXISTS idx_posts_created ON posts(created_at DESC, id ASC);'
                );
                await exec(
                    'CREATE INDEX IF NOT EXISTS idx_posts_status_created ON posts(status, created_at DESC, id ASC);'
                );
                await exec(
                    'CREATE INDEX IF NOT EXISTS idx_otp_target_purpose ON otp_codes(target, purpose, created_at DESC);'
                );
                await exec(
                    'CREATE INDEX IF NOT EXISTS idx_security_events_user ON security_events(user_id, created_at DESC);'
                );
                await exec(
                    'CREATE INDEX IF NOT EXISTS idx_email_jobs_status_next ON email_jobs(status, next_at);'
                );
                await exec(
                    'CREATE INDEX IF NOT EXISTS idx_sessions_user_active ON sessions(user_id, revoked_at, expires_at);'
                );
            },
        },
        {
            version: '003_supabase_rls_lockdown',
            name: 'Enable Row Level Security on PostgreSQL public tables when role bypasses RLS (protects Supabase PostgREST anon access)',
            async up() {
                if (!isPg || process.env.SUPABASE_ENABLE_RLS === '0') return;
                await exec(`
                    DO $$
                    DECLARE
                        can_bypass boolean := false;
                        r record;
                    BEGIN
                        SELECT (rolbypassrls OR rolsuper) INTO can_bypass
                        FROM pg_roles
                        WHERE rolname = current_user;

                        IF can_bypass THEN
                            FOR r IN
                                SELECT tablename
                                FROM pg_tables
                                WHERE schemaname = 'public'
                            LOOP
                                EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tablename);
                            END LOOP;
                        END IF;
                    END $$;
                `);
            },
        },
        {
            version: '004_email_registration',
            name: 'Email registration challenges, usernames and session preferences',
            async up() {
                await exec(
                    readFileSync(new URL('./003-registration.sql', import.meta.url), 'utf8')
                );
                if (isPg) {
                    await exec(
                        readFileSync(
                            new URL('./004-registration-postgres.sql', import.meta.url),
                            'utf8'
                        )
                    );
                }
            },
        },
        {
            version: '005_v3_user_profile_username',
            name: 'Add username, gender, address, and profile_completed columns to users table',
            async up() {
                await addColumnIfMissing('users', 'username', 'TEXT');
                await addColumnIfMissing('users', 'gender', 'TEXT');
                await addColumnIfMissing('users', 'address', 'TEXT');
                await addColumnIfMissing(
                    'users',
                    'profile_completed',
                    'INTEGER NOT NULL DEFAULT 0'
                );
                await exec(
                    'CREATE UNIQUE INDEX IF NOT EXISTS uq_users_username ON users(username) WHERE username IS NOT NULL;'
                );
            },
        },
        {
            version: '006_vn_admin_and_post_reward',
            name: 'Add province code on areas and ward, location_detail, has_reward on posts; deactivate legacy campus catalogs',
            async up() {
                await addColumnIfMissing('areas', 'code', 'TEXT');
                await addColumnIfMissing('posts', 'ward', 'TEXT');
                await addColumnIfMissing('posts', 'location_detail', 'TEXT');
                await addColumnIfMissing('posts', 'has_reward', 'INTEGER NOT NULL DEFAULT 0');
                for (const oldCat of [
                    'Điện tử',
                    'Sách và văn phòng phẩm',
                    'Đồ dùng cá nhân',
                    'Quần áo',
                    'Phụ kiện',
                ]) {
                    await qRun('UPDATE categories SET active=0 WHERE name=?', oldCat);
                }
                for (const oldArea of [
                    'Thư viện',
                    'Khu giảng đường',
                    'Sân thể thao',
                    'Căn tin',
                    'Khu khác',
                ]) {
                    await qRun('UPDATE areas SET active=0 WHERE name=?', oldArea);
                }
            },
        },
        {
            version: '007_settings_privacy_recovery',
            name: 'Add recovery_email on users and privacy/2FA settings columns on account_settings',
            async up() {
                await addColumnIfMissing('users', 'recovery_email', 'TEXT');
                await addColumnIfMissing('users', 'recovery_email_verified_at', 'TEXT');
                await addColumnIfMissing(
                    'account_settings',
                    'show_personal_info',
                    'INTEGER NOT NULL DEFAULT 1'
                );
                await addColumnIfMissing(
                    'account_settings',
                    'allow_messages',
                    'INTEGER NOT NULL DEFAULT 1'
                );
                await addColumnIfMissing(
                    'account_settings',
                    'two_factor_email',
                    'INTEGER NOT NULL DEFAULT 1'
                );
            },
        },
        {
            version: '008_user_info_and_recovery_emails',
            name: 'Add extended personal/contact fields on users and user_recovery_emails table',
            async up() {
                await addColumnIfMissing('users', 'birth_date', 'TEXT');
                await addColumnIfMissing(
                    'users',
                    'show_birth_date',
                    'INTEGER NOT NULL DEFAULT 1'
                );
                await addColumnIfMissing('users', 'nationality', 'TEXT');
                await addColumnIfMissing('users', 'hometown', 'TEXT');
                await addColumnIfMissing('users', 'province_id', 'TEXT');
                await addColumnIfMissing('users', 'ward', 'TEXT');
                await addColumnIfMissing('users', 'address_detail', 'TEXT');
                await exec(
                    'CREATE TABLE IF NOT EXISTS user_recovery_emails(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),email TEXT NOT NULL,verified_at TEXT NOT NULL,created_at TEXT NOT NULL,UNIQUE(user_id,email));'
                );
                const existing = await qAll(
                    'SELECT id,recovery_email,recovery_email_verified_at FROM users WHERE recovery_email IS NOT NULL AND recovery_email_verified_at IS NOT NULL'
                );
                for (const row of existing) {
                    await qRun(
                        'INSERT INTO user_recovery_emails(id,user_id,email,verified_at,created_at) VALUES(?,?,?,?,?) ON CONFLICT(user_id,email) DO NOTHING',
                        randomUUID(),
                        row.id,
                        row.recovery_email,
                        row.recovery_email_verified_at,
                        row.recovery_email_verified_at
                    );
                }
            },
        },
        {
            version: '009_profile_detail_messenger_upgrades',
            name: 'Add user bio, post view_count, review is_default, saved_posts, and user_reports tables',
            async up() {
                await addColumnIfMissing('users', 'bio', 'TEXT');
                await addColumnIfMissing('posts', 'view_count', 'INTEGER NOT NULL DEFAULT 0');
                await addColumnIfMissing('reviews', 'is_default', 'INTEGER NOT NULL DEFAULT 0');
                await exec(
                    'CREATE TABLE IF NOT EXISTS saved_posts(user_id TEXT NOT NULL REFERENCES users(id), post_id TEXT NOT NULL REFERENCES posts(id), created_at TEXT NOT NULL, PRIMARY KEY(user_id, post_id));'
                );
                await exec(
                    "CREATE TABLE IF NOT EXISTS user_reports(id TEXT PRIMARY KEY, reporter_id TEXT NOT NULL REFERENCES users(id), target_user_id TEXT NOT NULL REFERENCES users(id), category TEXT NOT NULL DEFAULT 'Hành vi tiêu cực', reason TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'OPEN' CHECK(status IN ('OPEN','VERIFIED','DISMISSED')), resolved_by TEXT REFERENCES users(id), resolution TEXT, resolved_at TEXT, created_at TEXT NOT NULL, CHECK(reporter_id <> target_user_id));"
                );
                await exec(
                    'CREATE INDEX IF NOT EXISTS idx_user_reports_target ON user_reports(target_user_id, status, created_at DESC);'
                );
            },
        },
        {
            version: '010_post_contact_fields',
            name: 'Add per-post contact fields and hide_contact flag on posts',
            async up() {
                await addColumnIfMissing('posts', 'contact_name', 'TEXT');
                await addColumnIfMissing('posts', 'contact_phone', 'TEXT');
                await addColumnIfMissing('posts', 'contact_note', 'TEXT');
                await addColumnIfMissing('posts', 'hide_contact', 'INTEGER NOT NULL DEFAULT 0');
            },
        },
        {
            version: '011_account_lock_and_appeals',
            name: 'Add lock_reason column on users and account_appeals table',
            async up() {
                await addColumnIfMissing('users', 'lock_reason', 'TEXT');
                await exec(
                    "CREATE TABLE IF NOT EXISTS account_appeals(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), lock_reason TEXT, reason TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'OPEN' CHECK(status IN ('OPEN','APPROVED','REJECTED')), resolved_by TEXT REFERENCES users(id), resolution TEXT, resolved_at TEXT, created_at TEXT NOT NULL);"
                );
                await exec(
                    'CREATE INDEX IF NOT EXISTS idx_account_appeals_user ON account_appeals(user_id, status, created_at DESC);'
                );
            },
        },
    ];

    for (const m of migrations) {
        const applied = await qGet(
            'SELECT version FROM schema_migrations WHERE version=?',
            m.version
        );
        if (applied) continue;
        await m.up();
        await qRun(
            'INSERT INTO schema_migrations(version,name,applied_at) VALUES(?,?,?) ON CONFLICT(version) DO NOTHING',
            m.version,
            m.name,
            nowIso()
        );
    }
}
