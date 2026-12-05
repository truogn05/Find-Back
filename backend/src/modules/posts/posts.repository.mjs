import { uuid } from '../../middlewares/security.mjs';
import { need } from '../common/errors.mjs';

const selectPost = `SELECT p.*,u.display_name AS author_name,u.username AS author_username,u.phone AS author_phone,u.avatar_key AS author_avatar,u.created_at AS author_created_at,u.phone_verified_at AS author_phone_verified,ac.verified_at AS author_verified,c.name AS category_name,a.name AS area_name,a.zone FROM posts p JOIN users u ON u.id=p.author_id LEFT JOIN account_settings ac ON ac.user_id=u.id JOIN categories c ON c.id=p.category_id JOIN areas a ON a.id=p.area_id`;
async function getPost(d, pid) {
    return need(await d.get(selectPost + ' WHERE p.id=?', uuid(pid)));
}

export { selectPost, getPost };
