import { id } from '../../database/connection.mjs';

export const getInsights = async ({ d }) => ({
    categories: await d.all(
        'SELECT c.name,COUNT(p.id) AS count FROM categories c LEFT JOIN posts p ON p.category_id=c.id GROUP BY c.name'
    ),
    returned: await d.all(
        "SELECT substr(updated_at,1,10) AS day,COUNT(*) AS count FROM claims WHERE status='COMPLETED' GROUP BY substr(updated_at,1,10) ORDER BY day DESC LIMIT 30"
    ),
    ai: await d.get(
        'SELECT COUNT(*) AS total,SUM(CASE WHEN embedding IS NOT NULL THEN 1 ELSE 0 END) AS embedded FROM post_images'
    ),
    locations: await d.get('SELECT COUNT(*) AS count FROM post_locations'),
    email: await d.all('SELECT status,COUNT(*) AS count FROM email_jobs GROUP BY status'),
    chats: await d.get('SELECT COUNT(*) AS count FROM conversations'),
});
