import { other } from '../common/access.mjs';

function placeholders(items) {
    return items.map(() => '?').join(',');
}

function toMap(rows, keyFn) {
    const map = new Map();
    for (const row of rows) map.set(keyFn(row), row);
    return map;
}

function normalizeMember(row) {
    return (
        row || {
            read_at: null,
            delivered_at: null,
            muted: 0,
            archived: 0,
            pinned: 0,
            typing_until: null,
        }
    );
}

function collectIds(rows, uid) {
    const convIds = rows.map((c) => c.id);
    const peerIds = [...new Set(rows.map((c) => other(c, uid)))];
    const postIds = [...new Set(rows.map((c) => c.post_id).filter(Boolean))];
    return { convIds, peerIds, postIds };
}

async function fetchBatchData(d, uid, { convIds, peerIds, postIds }) {
    const cPh = placeholders(convIds);
    const pPh = placeholders(peerIds);
    const postQuery = postIds.length
        ? d.all(
              `SELECT id,title,status,type,author_id FROM posts WHERE id IN (${placeholders(postIds)})`,
              ...postIds
          )
        : Promise.resolve([]);
    const [users, usernames, members, presences, blocks, posts, lastMsgs, unreads] =
        await Promise.all([
            d.all(
                `SELECT id,display_name,username,avatar_key,status FROM users WHERE id IN (${pPh})`,
                ...peerIds
            ),
            d.all(
                `SELECT user_id,username FROM user_usernames WHERE user_id IN (${pPh})`,
                ...peerIds
            ),
            d.all(
                `SELECT conversation_id,user_id,read_at,delivered_at,muted,archived,pinned,typing_until
                 FROM conversation_members WHERE conversation_id IN (${cPh})`,
                ...convIds
            ),
            d.all(`SELECT user_id,seen_at FROM presence WHERE user_id IN (${pPh})`, ...peerIds),
            d.all(
                `SELECT user_id,blocked_id FROM blocks
                 WHERE (user_id=? AND blocked_id IN (${pPh}))
                    OR (blocked_id=? AND user_id IN (${pPh}))`,
                uid,
                ...peerIds,
                uid,
                ...peerIds
            ),
            postQuery,
            d.all(
                `SELECT id,conversation_id,sender_id,client_id,body,storage_key,reply_id,removed_at,created_at
                 FROM (
                     SELECT id,conversation_id,sender_id,client_id,body,storage_key,reply_id,removed_at,created_at,
                            ROW_NUMBER() OVER (PARTITION BY conversation_id ORDER BY created_at DESC, id DESC) AS rn
                     FROM chat_messages
                     WHERE conversation_id IN (${cPh})
                 ) ranked
                 WHERE rn = 1`,
                ...convIds
            ),
            d.all(
                `SELECT m.conversation_id, COUNT(*) AS n
                 FROM chat_messages m
                 LEFT JOIN conversation_members cm
                   ON cm.conversation_id=m.conversation_id AND cm.user_id=?
                 WHERE m.conversation_id IN (${cPh})
                   AND m.sender_id<>?
                   AND m.created_at>COALESCE(cm.read_at,'')
                 GROUP BY m.conversation_id`,
                uid,
                ...convIds,
                uid
            ),
        ]);
    return { users, usernames, members, presences, blocks, posts, lastMsgs, unreads };
}

function buildLookupMaps(data, uid) {
    const blockedPeers = new Set();
    for (const row of data.blocks) {
        blockedPeers.add(row.user_id === uid ? row.blocked_id : row.user_id);
    }
    return {
        userMap: toMap(data.users, (r) => r.id),
        usernameMap: toMap(data.usernames, (r) => r.user_id),
        memberMap: toMap(data.members, (r) => `${r.conversation_id}:${r.user_id}`),
        presenceMap: toMap(data.presences, (r) => r.user_id),
        blockedPeers,
        postMap: toMap(data.posts, (r) => r.id),
        lastMsgMap: toMap(data.lastMsgs, (r) => r.conversation_id),
        unreadMap: toMap(data.unreads, (r) => r.conversation_id),
    };
}

export async function listConversationViews(d, rows, uid) {
    if (!rows.length) return [];
    const ids = collectIds(rows, uid);
    const data = await fetchBatchData(d, uid, ids);
    const maps = buildLookupMaps(data, uid);
    const nowMs = Date.now();
    return rows.map((c) => {
        const peerId = other(c, uid);
        const person = maps.userMap.get(peerId);
        const peer = person
            ? { ...person, username: person.username || maps.usernameMap.get(peerId)?.username || null }
            : {
                  id: peerId,
                  display_name: 'Người dùng FindBack',
                  username: null,
                  avatar_key: null,
                  status: 'LOCKED',
              };
        const last = maps.lastMsgMap.get(c.id);
        const presence = maps.presenceMap.get(peerId);
        return {
            id: c.id,
            status: c.status,
            requestedBy: c.requested_by,
            created_at: c.created_at,
            peer,
            post: maps.postMap.get(c.post_id) || null,
            handover: null,
            own: normalizeMember(maps.memberMap.get(`${c.id}:${uid}`)),
            remote: maps.memberMap.get(`${c.id}:${peerId}`) || null,
            unread: Number(maps.unreadMap.get(c.id)?.n || 0),
            last: last
                ? {
                      ...last,
                      body: last.removed_at ? 'Tin nhắn đã thu hồi' : last.body,
                      storage_key: undefined,
                  }
                : null,
            online: Boolean(presence && nowMs - Date.parse(presence.seen_at) < 35000),
            blocked: maps.blockedPeers.has(peerId),
        };
    });
}

export function sortAndDedupeConversations(views) {
    const sorted = [...views].sort((a, b) => {
        const pinDiff = Number(b.own?.pinned || 0) - Number(a.own?.pinned || 0);
        if (pinDiff) return pinDiff;
        const lastDiff = (b.last?.created_at || '').localeCompare(a.last?.created_at || '');
        if (lastDiff) return lastDiff;
        const statusDiff =
            (b.status === 'ACTIVE' ? 1 : 0) - (a.status === 'ACTIVE' ? 1 : 0);
        if (statusDiff) return statusDiff;
        return (b.created_at || '').localeCompare(a.created_at || '');
    });
    const seenPeers = new Set();
    const unique = [];
    for (const item of sorted) {
        const key = item.peer?.id || item.id;
        if (seenPeers.has(key)) continue;
        seenPeers.add(key);
        unique.push(item);
    }
    return unique;
}
