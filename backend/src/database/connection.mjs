import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
export const id = randomUUID,
    now = () => new Date().toISOString();
export const local = resolve(process.env.DATA_DIR || '.local');
mkdirSync(local, { recursive: true });
let db,
    pool,
    queue = Promise.resolve();
export async function init() {
    const schema =
        readFileSync(new URL('./migrations/001-core.sql', import.meta.url), 'utf8') +
        '\n' +
        readFileSync(new URL('./migrations/002-community.sql', import.meta.url), 'utf8');
    if (process.env.DATABASE_URL) {
        const { Pool } = await import('pg');
        pool = new Pool({ connectionString: process.env.DATABASE_URL });
        await pool.query(schema);
    } else {
        db = new DatabaseSync(resolve(local, 'findback.sqlite'));
        db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
        db.exec(schema);
    }
    await transaction(async (d) => {
        for (const [name] of [
            ['Điện tử'],
            ['Sách và văn phòng phẩm'],
            ['Đồ dùng cá nhân'],
            ['Quần áo'],
            ['Phụ kiện'],
            ['Khác'],
        ])
            await d.run(
                'INSERT INTO categories(id,name) VALUES(?,?) ON CONFLICT(name) DO NOTHING',
                id(),
                name
            );
        for (const [name, zone] of [
            ['Thư viện', 'Học tập'],
            ['Khu giảng đường', 'Học tập'],
            ['Sân thể thao', 'Sinh hoạt'],
            ['Căn tin', 'Sinh hoạt'],
            ['Khu khác', 'Khác'],
        ])
            await d.run(
                'INSERT INTO areas(id,name,zone) VALUES(?,?,?) ON CONFLICT(name) DO NOTHING',
                id(),
                name,
                zone
            );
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
    return {
        all: async (s, ...p) => (c ? (await query(s, p)).rows : db.prepare(s).all(...p)),
        get: async (s, ...p) => (c ? (await query(s, p)).rows[0] : db.prepare(s).get(...p)),
        run: async (s, ...p) => (c ? query(s, p) : db.prepare(s).run(...p)),
    };
}
// All API reads and writes are serialized locally. PostgreSQL also takes a shared application-wide transaction lock across instances.
export function transaction(fn) {
    const next = queue.then(async () => {
        const c = pool ? await pool.connect() : null;
        try {
            if (c) {
                await c.query('BEGIN');
                await c.query('SELECT pg_advisory_xact_lock(70122026)');
            } else db.exec('BEGIN IMMEDIATE');
            const result = await fn(api(c));
            if (c) await c.query('COMMIT');
            else db.exec('COMMIT');
            return result;
        } catch (e) {
            if (c) await c.query('ROLLBACK');
            else db.exec('ROLLBACK');
            throw e;
        } finally {
            c?.release();
        }
    });
    queue = next.catch(() => {});
    return next;
}
export async function close() {
    if (pool) await pool.end();
    else db?.close();
}
