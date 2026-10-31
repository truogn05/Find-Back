import { id, now } from '../../db.mjs';
import { text, uuid, rate } from '../../security.mjs';

import {
    ACTIVE,
    conflict,
    reason,
    getPost,
    owner,
    notice,
    statePost,
    stateClaim,
    cancelOthers,
    getClaim,
    participantSide,
    claimView,
    page,
} from './services.mjs';
export function register(route) {
    route('POST', '/claims', 'user', async ({ d, u, b }) => {
        rate('claim:' + u.id, 20, 3600000);
        const f = await getPost(d, b.foundPostId);
        if (f.type !== 'FOUND' || f.status !== 'OPEN' || f.author_id === u.id) conflict();
        let l = null;
        if (b.lostPostId) {
            l = await getPost(d, b.lostPostId);
            owner(l, u);
            if (l.type !== 'LOST' || l.status !== 'OPEN') conflict();
        }
        if (
            await d.get(
                `SELECT id FROM claims WHERE found_post_id=? AND claimant_id=? AND status IN ${ACTIVE}`,
                f.id,
                u.id
            )
        )
            conflict('Bạn đã gửi yêu cầu.');
        const cid = id();
        await d.run(
            'INSERT INTO claims(id,found_post_id,lost_post_id,claimant_id,finder_id,evidence,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)',
            cid,
            f.id,
            l?.id || null,
            u.id,
            f.author_id,
            text(b.evidence, 10, 2000, 'Dấu hiệu nhận biết'),
            'SUBMITTED',
            now(),
            now()
        );
        await notice(d, f.author_id, `claim:${cid}:new`, 'CLAIM_SUBMITTED', { claimId: cid });
        return claimView(d, await getClaim(d, cid, u));
    });
    route('GET', '/me/claims', 'user', async ({ d, u, q }) => {
        const rows = await d.all(
            'SELECT * FROM claims WHERE claimant_id=? OR finder_id=? ORDER BY created_at DESC,id ASC',
            u.id,
            u.id
        );
        const r = page(
            rows.filter(
                (c) =>
                    (!q.get('status') || q.get('status') === c.status) &&
                    (q.get('role') === 'finder'
                        ? c.finder_id === u.id
                        : q.get('role') === 'claimant'
                          ? c.claimant_id === u.id
                          : true)
            ),
            q
        );
        r.data = await Promise.all(r.data.map((c) => claimView(d, c)));
        return { __page: r };
    });
    route('GET', '/claims/:cid', 'user', async ({ d, u, p }) =>
        claimView(d, await getClaim(d, p.cid, u))
    );
    for (const action of ['accept', 'reject', 'withdraw', 'cancel-intent', 'confirm', 'dispute'])
        route('POST', '/claims/:cid/' + action, 'user', async ({ d, u, b, p }) => {
            const c = await getClaim(d, p.cid, u),
                side = participantSide(c, u);
            if (action === 'confirm' && c[side + '_confirmed_at']) return claimView(d, c);
            if (['accept', 'reject', 'withdraw'].includes(action)) {
                if (
                    c.status !== 'SUBMITTED' ||
                    (action === 'withdraw' ? side !== 'claimant' : side !== 'finder')
                )
                    conflict();
                if (action === 'accept') {
                    for (const pid of [c.found_post_id, c.lost_post_id].filter(Boolean)) {
                        const x = await getPost(d, pid);
                        if (x.status !== 'OPEN') conflict();
                        await statePost(d, pid, 'RESERVED');
                    }
                    await stateClaim(d, c, 'ACCEPTED');
                    await cancelOthers(d, c);
                } else
                    await stateClaim(
                        d,
                        c,
                        action === 'reject' ? 'REJECTED' : 'CANCELLED',
                        action === 'reject' ? reason(b) : 'Người yêu cầu đã rút.'
                    );
            } else {
                if (c.status !== 'ACCEPTED') conflict();
                if (action === 'cancel-intent') {
                    if (
                        typeof b.agree !== 'boolean' ||
                        c.finder_confirmed_at ||
                        c.claimant_confirmed_at
                    )
                        conflict();
                    if (!!c[side + '_cancel_at'] === b.agree) return claimView(d, c);
                    await d.run(
                        `UPDATE claims SET ${side}_cancel_at=?,updated_at=? WHERE id=?`,
                        b.agree ? now() : null,
                        now(),
                        c.id
                    );
                    const n = await getClaim(d, c.id, u);
                    if (n.finder_cancel_at && n.claimant_cancel_at) {
                        await stateClaim(d, n, 'CANCELLED', 'Hai bên đồng ý hủy.');
                        for (const pid of [c.found_post_id, c.lost_post_id].filter(Boolean))
                            await statePost(d, pid, 'OPEN');
                    } else
                        await notice(
                            d,
                            side === 'finder' ? c.claimant_id : c.finder_id,
                            `cancel:${c.id}:${id()}`,
                            'CANCEL_INTENT',
                            { claimId: c.id }
                        );
                }
                if (action === 'confirm') {
                    if (c.finder_cancel_at || c.claimant_cancel_at) conflict('Đang có ý định hủy.');
                    await d.run(
                        `UPDATE claims SET ${side}_confirmed_at=?,updated_at=? WHERE id=?`,
                        now(),
                        now(),
                        c.id
                    );
                    await notice(
                        d,
                        side === 'finder' ? c.claimant_id : c.finder_id,
                        `confirm:${c.id}:${side}`,
                        'CONFIRMED',
                        { claimId: c.id }
                    );
                    const n = await getClaim(d, c.id, u);
                    if (n.finder_confirmed_at && n.claimant_confirmed_at) {
                        await stateClaim(d, n, 'COMPLETED');
                        for (const pid of [c.found_post_id, c.lost_post_id].filter(Boolean))
                            await statePost(d, pid, 'RESOLVED');
                    }
                }
                if (action === 'dispute') {
                    const r = reason(b);
                    await d.run(
                        'INSERT INTO disputes(id,claim_id,opened_by,reason,created_at) VALUES(?,?,?,?,?)',
                        id(),
                        c.id,
                        u.id,
                        r,
                        now()
                    );
                    await stateClaim(d, c, 'DISPUTED', r);
                }
            }
            return claimView(d, await getClaim(d, c.id, u));
        });
    route('GET', '/claims/:cid/messages', 'user', async ({ d, u, p, q }) => {
        await getClaim(d, p.cid, u);
        const rows = await d.all(
            'SELECT m.*,u.display_name AS sender_name FROM messages m JOIN users u ON u.id=m.sender_id WHERE claim_id=? ORDER BY m.created_at DESC,m.id DESC',
            p.cid
        );
        const r = page(rows, q);
        return { __page: r };
    });
    route('POST', '/claims/:cid/messages', 'user', async ({ d, u, b, p }) => {
        rate('message:' + u.id, 30, 60000);
        const c = await getClaim(d, p.cid, u),
            mid = uuid(b.clientMsgId);
        const prev = await d.get(
            'SELECT * FROM messages WHERE claim_id=? AND sender_id=? AND client_msg_id=?',
            c.id,
            u.id,
            mid
        );
        if (prev) return prev;
        if (!['SUBMITTED', 'ACCEPTED', 'DISPUTED'].includes(c.status)) conflict();
        const msg = id();
        await d.run(
            'INSERT INTO messages VALUES(?,?,?,?,?,?)',
            msg,
            c.id,
            u.id,
            text(b.body, 1, 2000, 'Tin nhắn'),
            mid,
            now()
        );
        await notice(
            d,
            u.id === c.finder_id ? c.claimant_id : c.finder_id,
            `message:${msg}`,
            'MESSAGE',
            { claimId: c.id }
        );
        return await d.get('SELECT * FROM messages WHERE id=?', msg);
    });
}
