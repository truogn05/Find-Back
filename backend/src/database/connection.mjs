import { DatabaseSync } from 'node:sqlite';
import { AsyncLocalStorage } from 'node:async_hooks';
import { performance } from 'node:perf_hooks';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { runMigrations } from './migrations/index.mjs';
import { VN_PROVINCES } from './vn-admin.mjs';

export const id = randomUUID,
    now = () => new Date().toISOString();
export const local = resolve(process.env.DATA_DIR || '.local');
const sampleDir = fileURLToPath(new URL('../../../data/sample', import.meta.url));
const sampleDbPath = resolve(sampleDir, 'findback.sqlite');
const sampleImagesDir = resolve(sampleDir, 'images');

function bootstrapLocalSample(dbPath) {
    if (process.env.NODE_ENV === 'test' || existsSync(dbPath) || !existsSync(sampleDbPath)) {
        return;
    }
    mkdirSync(local, { recursive: true });
    copyFileSync(sampleDbPath, dbPath);
    if ((process.env.STORAGE_DRIVER || 'local') === 'local' && existsSync(sampleImagesDir)) {
        const targetImagesDir = resolve(local, 'images');
        mkdirSync(targetImagesDir, { recursive: true });
        for (const name of readdirSync(sampleImagesDir)) {
            if (!name.endsWith('.jpg')) continue;
            const dest = resolve(targetImagesDir, name);
            if (!existsSync(dest)) copyFileSync(resolve(sampleImagesDir, name), dest);
        }
    }
}

let db,
    pool,
    queue = Promise.resolve();

const dbTimingStore = new AsyncLocalStorage();

export function runWithDbMetrics(fn) {
    const metrics = { dbMs: 0, queries: 0 };
    return dbTimingStore.run(metrics, () => fn(metrics));
}

function pgOptions(url) {
    const isSupabase = /supabase\.(co|com)/i.test(url);
    if (isSupabase && /:6543\b/.test(url)) {
        console.warn(
            '[DB] Đang dùng Supabase Transaction Pooler (port 6543). Khuyên dùng Session Pooler (port 5432) để tương thích hoàn toàn với transaction lock.'
        );
    }
    const disableSsl = /sslmode=disable/i.test(url);
    const needSsl =
        !disableSsl &&
        (isSupabase ||
            /sslmode=require|neon\.tech|render\.com/i.test(url) ||
            process.env.NODE_ENV === 'production');
    return {
        connectionString: url,
        max: Number(process.env.PG_POOL_MAX || 10),
        idleTimeoutMillis: Number(process.env.PG_IDLE_TIMEOUT_MS || 30000),
        connectionTimeoutMillis: 10000,
        keepAlive: true,
        keepAliveInitialDelayMillis: 10000,
        ...(needSsl
            ? {
                  ssl: {
                      rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED === '1',
                  },
              }
            : {}),
    };
}

export function dbInfo() {
    const url = process.env.DATABASE_URL || '';
    return {
        driver: url ? 'postgresql' : 'sqlite',
        isPg: !!url,
        isSupabase: /supabase\.(co|com)/i.test(url),
    };
}

export async function init() {
    const schema =
        readFileSync(new URL('./migrations/001-core.sql', import.meta.url), 'utf8') +
        '\n' +
        readFileSync(new URL('./migrations/002-community.sql', import.meta.url), 'utf8');
    if (process.env.DATABASE_URL) {
        const { Pool } = await import('pg');
        pool = new Pool(pgOptions(process.env.DATABASE_URL));
        // Idle clients dropped by the pooler emit 'error' on the pool; no listener crashes Node.
        pool.on('error', (err) => {
            console.error(`[DB] pg pool error (${err.code || 'unknown'}): ${err.message}`);
        });
        await pool.query(schema);
        await Promise.all([pool.query('SELECT 1'), pool.query('SELECT 1')]).catch(() => {});
    } else {
        mkdirSync(local, { recursive: true });
        const dbPath = resolve(local, 'findback.sqlite');
        bootstrapLocalSample(dbPath);
        db = new DatabaseSync(dbPath);
        db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
        db.exec(schema);
    }
    await runMigrations({ db, pool });
    await transaction(async (d) => {
        for (const name of [
            'Ví & Giấy tờ',
            'Điện thoại & Laptop',
            'Thú cưng',
            'Chìa khóa',
            'Balo & Túi xách',
            'Trang sức',
            'Khác',
        ]) {
            await d.run(
                'INSERT INTO categories(id,name,active) VALUES(?,?,1) ON CONFLICT(name) DO UPDATE SET active=1',
                id(),
                name
            );
        }
        for (const p of VN_PROVINCES) {
            await d.run(
                'INSERT INTO areas(id,name,zone,code,active) VALUES(?,?,?,?,1) ON CONFLICT(name) DO UPDATE SET zone=?,code=?,active=1',
                id(),
                p.name,
                p.zone,
                p.code,
                p.zone,
                p.code
            );
        }
    });
}

function api(c) {
    const query = (s, p) => {
        let n = 0;
        return c.query(
            s.replace(/\?/g, () => '$' + ++n),
            p
        );
    };
    const track = async (fn) => {
        const store = dbTimingStore.getStore();
        if (!store) return fn();
        const t0 = performance.now();
        try {
            return await fn();
        } finally {
            store.queries += 1;
            store.dbMs += performance.now() - t0;
        }
    };
    return {
        all: (s, ...p) => track(async () => (c ? (await query(s, p)).rows : db.prepare(s).all(...p))),
        get: (s, ...p) =>
            track(async () => (c ? (await query(s, p)).rows[0] : db.prepare(s).get(...p))),
        run: (s, ...p) => track(async () => (c ? query(s, p) : db.prepare(s).run(...p))),
    };
}

// Concurrent read-only helper without taking the global write lock.
export async function read(fn) {
    return fn(api(pool || null));
}

// SQLite writes serialize locally; PostgreSQL transactions run concurrently on the pool and only take an advisory lock when lockKey is provided.
export function transaction(fn, { lockKey = null } = {}) {
    if (pool) {
        return (async () => {
            const c = await pool.connect();
            try {
                await c.query('BEGIN');
                if (lockKey === 'global') {
                    await c.query('SELECT pg_advisory_xact_lock(70122026)');
                } else if (typeof lockKey === 'string' && lockKey) {
                    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [lockKey]);
                }
                const result = await fn(api(c));
                await c.query('COMMIT');
                return result;
            } catch (e) {
                await c.query('ROLLBACK').catch(() => {});
                throw e;
            } finally {
                c.release();
            }
        })();
    }
    const next = queue.then(async () => {
        try {
            db.exec('BEGIN IMMEDIATE');
            const result = await fn(api(null));
            db.exec('COMMIT');
            return result;
        } catch (e) {
            db.exec('ROLLBACK');
            throw e;
        }
    });
    queue = next.catch(() => {});
    return next;
}

export async function close() {
    if (pool) await pool.end();
    else db?.close();
}
