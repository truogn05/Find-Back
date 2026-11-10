import { init, read, close, dbInfo } from '../backend/src/database/connection.mjs';
import { checkStorage, storageInfo } from '../backend/src/integrations/storage/images.mjs';
import { checkSupabaseApi } from '../backend/src/integrations/supabase/client.mjs';

try {
    await init();
    const info = dbInfo();
    const summary = await read(async (d) => {
        const versionRow = info.isPg
            ? await d.get('SELECT version() AS v')
            : await d.get('SELECT sqlite_version() AS v');
        const migrations = await d.all(
            'SELECT version, applied_at FROM schema_migrations ORDER BY version'
        );
        const counts = {
            users: Number((await d.get('SELECT COUNT(*) AS n FROM users')).n),
            posts: Number((await d.get('SELECT COUNT(*) AS n FROM posts')).n),
            post_locations: Number((await d.get('SELECT COUNT(*) AS n FROM post_locations')).n),
            categories: Number((await d.get('SELECT COUNT(*) AS n FROM categories')).n),
            areas: Number((await d.get('SELECT COUNT(*) AS n FROM areas')).n),
        };
        return { version: versionRow?.v, migrations, counts };
    });

    const storageCheck = await checkStorage();
    const supabaseApi = await checkSupabaseApi();

    console.log('=== FindBack Database & Storage Health ===');
    console.log('Database:', info.driver + (info.isSupabase ? ' (Supabase)' : ''));
    console.log('Engine:', summary.version);
    console.log('Migrations:', summary.migrations.map((m) => m.version).join(', ') || '(none)');
    console.log('Row counts:', summary.counts);
    console.log('Storage:', storageCheck);
    console.log('Supabase API:', supabaseApi);

    if (!info.isPg && supabaseApi.configured) {
        console.log(
            '\n[Lưu ý] Storage & API Supabase đã kết nối, nhưng DB SQL trực tiếp vẫn đang dùng SQLite cục bộ.'
        );
        console.log(
            'Để lưu toàn bộ tin đăng & tài khoản trực tiếp vào PostgreSQL trên Supabase, hãy điền mật khẩu DB vào DATABASE_URL và bỏ dấu # trong tệp .env.'
        );
    }
} catch (err) {
    console.error('CHECK FAILED:', err.message);
    if (process.env.DATABASE_URL && /supabase/i.test(process.env.DATABASE_URL)) {
        console.error('\nGợi ý kiểm tra Supabase:');
        console.error(
            '1. Dùng Session Pooler (cổng 5432, host *.pooler.supabase.com) thay cho Direct Connection nếu máy dùng IPv4.'
        );
        console.error(
            '2. Nếu mật khẩu DB có ký tự đặc biệt (@, #, %, &, /...), hãy URL-encode trước khi ghép vào DATABASE_URL.'
        );
        console.error(
            '3. Đảm bảo đã tạo bucket Private tên đúng với SUPABASE_STORAGE_BUCKET (mặc định findback-images) và dùng SUPABASE_SECRET_KEY (sb_secret_...).'
        );
    }
    process.exitCode = 1;
} finally {
    await close().catch(() => {});
}
