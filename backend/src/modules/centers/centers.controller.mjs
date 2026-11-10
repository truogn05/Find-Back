import { id, now } from '../../database/connection.mjs';
import { text, uuid } from '../../middlewares/security.mjs';
import { requireRow, conflict } from '../common/access.mjs';

async function staff(d, u, cid) {
    requireRow(await d.get('SELECT id FROM centers WHERE id=?', uuid(cid)));
    if (u.role !== 'ADMIN')
        requireRow(
            await d.get(
                'SELECT user_id FROM center_members WHERE center_id=? AND user_id=?',
                cid,
                u.id
            )
        );
}

export const listCenters = async ({ d }) => d.all('SELECT * FROM centers ORDER BY name LIMIT 100');

export async function createCenter({ d, b }) {
    const cid = id();
    await d.run(
        'INSERT INTO centers(id,name,address,created_at) VALUES(?,?,?,?)',
        cid,
        text(b.name, 3, 100, 'Tên điểm'),
        text(b.address, 5, 200, 'Địa chỉ'),
        now()
    );
    return { id: cid };
}

export async function addCenterMember({ d, p, b }) {
    requireRow(await d.get('SELECT id FROM centers WHERE id=?', uuid(p.cid)));
    const u = requireRow(
        await d.get(
            'SELECT id FROM users WHERE email=?',
            text(b.email, 5, 254, 'Email').toLowerCase()
        )
    );
    await d.run(
        'INSERT INTO center_members(center_id,user_id) VALUES(?,?) ON CONFLICT DO NOTHING',
        p.cid,
        u.id
    );
    return { ok: true };
}

export async function listCenterItems({ d, u, p }) {
    await staff(d, u, p.cid);
    return d.all(
        'SELECT i.*,p.title,p.status AS post_status FROM center_items i JOIN posts p ON p.id=i.post_id WHERE i.center_id=? ORDER BY i.created_at DESC LIMIT 200',
        p.cid
    );
}

export async function receiveCenterItem({ d, u, p, b }) {
    await staff(d, u, p.cid);
    const post = requireRow(
        await d.get(
            "SELECT * FROM posts WHERE id=? AND type='FOUND' AND status='OPEN'",
            uuid(b.postId)
        )
    );
    if (post.author_id !== u.id && u.role !== 'ADMIN')
        conflict('Chỉ tiếp nhận tin do mình đăng hoặc quản trị viên ghi nhận.');
    const iid = id();
    await d.run(
        'INSERT INTO center_items(id,center_id,post_id,shelf,status,received_by,created_at) VALUES(?,?,?,?,?,?,?)',
        iid,
        p.cid,
        post.id,
        text(b.shelf, 1, 80, 'Vị trí kho'),
        'STORED',
        u.id,
        now()
    );
    return { id: iid };
}

export async function releaseCenterItem({ d, u, p }) {
    await staff(d, u, p.cid);
    const i = requireRow(
        await d.get('SELECT * FROM center_items WHERE id=? AND center_id=?', uuid(p.iid), p.cid)
    );
    if (
        i.status !== 'STORED' ||
        !(await d.get(
            "SELECT id FROM claims WHERE found_post_id=? AND status='COMPLETED'",
            i.post_id
        ))
    )
        conflict('Cần hoàn tất nghiệp vụ bàn giao hai phía.');
    await d.run(
        "UPDATE center_items SET status='RELEASED',released_by=?,released_at=? WHERE id=?",
        u.id,
        now(),
        i.id
    );
    return { ok: true };
}
