import { fail, text } from '../../middlewares/security.mjs';
import { conflict, notfound } from '../common/errors.mjs';

const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;
const PHONE_RE = /^\+?[0-9]{9,15}$/;
const GENDERS = ['', 'MALE', 'FEMALE', 'OTHER'];

function parseOptionalText(raw, maxLen, label, fallback) {
    if (raw === undefined) return fallback;
    const val = String(raw || '').trim();
    if (val.length > maxLen) fail(422, 'INVALID_FIELD', `${label} tối đa ${maxLen} ký tự.`);
    return val || null;
}

function parseBirthDate(raw, fallback) {
    if (raw === undefined) return fallback;
    const rawDob = String(raw || '').trim();
    if (!rawDob) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDob)) {
        fail(422, 'INVALID_FIELD', 'Ngày sinh không hợp lệ.');
    }
    const dt = new Date(rawDob + 'T00:00:00Z');
    if (Number.isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== rawDob || dt > new Date()) {
        fail(422, 'INVALID_FIELD', 'Ngày sinh không hợp lệ.');
    }
    return rawDob;
}

export async function parseProfileFields(d, u, b) {
    const displayName =
        b.displayName === undefined && b.avatarDataUrl !== undefined
            ? u.display_name
            : text(b.displayName, 2, 80, 'Tên hiển thị');

    let username = u.username || null;
    if (b.onboarding || b.username !== undefined) {
        const rawUsername = text(String(b.username ?? ''), 3, 30, 'Tên đăng nhập').toLowerCase();
        if (!USERNAME_RE.test(rawUsername)) {
            fail(
                422,
                'INVALID_FIELD',
                'Tên đăng nhập 3–30 ký tự, chỉ gồm chữ thường a-z, số 0-9, ".", "_" hoặc "-".'
            );
        }
        const existsU = await d.get('SELECT id FROM users WHERE username=? AND id<>?', rawUsername, u.id);
        const existsM = await d.get(
            'SELECT user_id FROM user_usernames WHERE username=? AND user_id<>?',
            rawUsername,
            u.id
        );
        if (existsU || existsM) conflict('Tên đăng nhập đã được sử dụng.');
        username = rawUsername;
    }

    let gender = u.gender || null;
    if (b.gender !== undefined) {
        const g = String(b.gender || '').trim().toUpperCase();
        if (!GENDERS.includes(g)) fail(422, 'INVALID_FIELD', 'Giới tính không hợp lệ.');
        gender = g || null;
    }

    let phone = u.phone || null;
    if (b.phone !== undefined) {
        const cleaned = String(b.phone || '').replace(/[\s.-]+/g, '').trim();
        if (!cleaned) phone = null;
        else {
            if (!PHONE_RE.test(cleaned)) fail(422, 'INVALID_FIELD', 'Số điện thoại cần 9–15 chữ số.');
            if (await d.get('SELECT id FROM users WHERE phone=? AND id<>?', cleaned, u.id)) {
                conflict('Số điện thoại đã được sử dụng.');
            }
            phone = cleaned;
        }
    }

    let provinceId = u.province_id || null;
    let areaName = '';
    if (b.provinceId !== undefined) {
        const rawProv = String(b.provinceId || '').trim();
        if (!rawProv) provinceId = null;
        else {
            if (rawProv.length > 64) fail(422, 'INVALID_FIELD', 'Tỉnh/Thành phố không hợp lệ.');
            const areaRow = await d.get('SELECT id,name FROM areas WHERE id=?', rawProv);
            if (!areaRow) fail(422, 'INVALID_FIELD', 'Tỉnh/Thành phố không hợp lệ.');
            provinceId = areaRow.id;
            areaName = areaRow.name;
        }
    } else if (provinceId) {
        areaName = (await d.get('SELECT name FROM areas WHERE id=?', provinceId))?.name || '';
    }

    const ward = parseOptionalText(b.ward, 120, 'Phường/Xã', u.ward || null);
    const addressDetail = parseOptionalText(
        b.addressDetail,
        200,
        'Địa chỉ chi tiết',
        u.address_detail || null
    );
    let address = parseOptionalText(b.address, 200, 'Địa chỉ', u.address || null);
    if (b.provinceId !== undefined || b.ward !== undefined || b.addressDetail !== undefined) {
        const composed = [addressDetail, ward, areaName].filter(Boolean).join(', ');
        address = composed ? composed.slice(0, 200) : null;
    }

    const birthDate = parseBirthDate(b.birthDate, u.birth_date || null);
    const showBirthDate =
        b.showBirthDate !== undefined
            ? b.showBirthDate === true || b.showBirthDate === 'true' || b.showBirthDate === 1
                ? 1
                : 0
            : Number(u.show_birth_date) !== 0
              ? 1
              : 0;
    const nationality = parseOptionalText(b.nationality, 80, 'Quốc tịch', u.nationality || null);
    const hometown = parseOptionalText(b.hometown, 120, 'Quê quán', u.hometown || null);
    const bio = parseOptionalText(b.bio, 500, 'Mô tả giới thiệu', u.bio || null);
    return {
        displayName,
        username,
        gender,
        phone,
        address,
        birthDate,
        showBirthDate,
        nationality,
        hometown,
        provinceId,
        ward,
        addressDetail,
        bio,
    };
}

function mapPublicPosts(postRows, firstImgByPost) {
    return postRows.map((row) => {
        const firstImgId = firstImgByPost.get(row.id);
        return {
            id: row.id,
            type: row.type,
            status: row.status,
            title: row.title,
            categoryName: row.category_name,
            areaName: row.area_name,
            ward: row.ward || '',
            hasReward: Boolean(row.has_reward),
            eventAt: row.event_at,
            createdAt: row.created_at,
            imageUrl: firstImgId ? `/api/v1/posts/${row.id}/images/${firstImgId}?size=thumb` : null,
        };
    });
}

function mapPublicHandovers(claimRows, targetId, u, peerById, reviewByKey) {
    return claimRows.map((ch) => {
        const peerId = ch.finder_id === targetId ? ch.claimant_id : ch.finder_id;
        const peer = peerById.get(peerId);
        const rev = reviewByKey.get(`${ch.id}:${peerId}`);
        return {
            claimId: ch.id,
            postId: ch.found_post_id,
            postTitle: ch.post_title,
            area: [ch.post_ward, ch.area_name].filter(Boolean).join(', '),
            completedAt: ch.updated_at || ch.created_at,
            role: ch.finder_id === targetId ? 'Người trả đồ' : 'Người nhận lại',
            peer: peer
                ? {
                      id: peer.id,
                      displayName: peer.display_name,
                      username: peer.username || null,
                      avatarDataUrl: peer.avatar_key || '',
                  }
                : null,
            review: rev
                ? {
                      rating: Number(rev.rating),
                      comment: rev.comment || '',
                      isDefault: Number(rev.is_default || 0) === 1,
                      createdAt: rev.created_at,
                  }
                : null,
            canReview: Boolean(u && u.id === peerId) && (!rev || Number(rev.is_default || 0) === 1),
        };
    });
}

export async function buildPublicProfile({ d, u, rawKey }) {
    if (!rawKey) notfound();
    let target = await d.get(
        "SELECT * FROM users WHERE (id=? OR username=?) AND status='ACTIVE'",
        rawKey,
        rawKey.toLowerCase()
    );
    if (!target) {
        const mapped = await d.get('SELECT user_id FROM user_usernames WHERE username=?', rawKey.toLowerCase());
        if (mapped) {
            target = await d.get("SELECT * FROM users WHERE id=? AND status='ACTIVE'", mapped.user_id);
        }
    }
    if (!target) notfound();

    const isOwn = u?.id === target.id;
    const postStatuses = isOwn
        ? "('OPEN','RESERVED','RESOLVED','PENDING','CLOSED','REJECTED')"
        : "('OPEN','RESERVED','RESOLVED')";

    const [unameRow, areaRow, presence, settingsRow, handoverStats, reviewAgg, reportAgg, postRows, claimRows, reportRows] =
        await Promise.all([
            !target.username ? d.get('SELECT username FROM user_usernames WHERE user_id=?', target.id) : null,
            target.province_id ? d.get('SELECT name FROM areas WHERE id=?', target.province_id) : null,
            d.get('SELECT seen_at FROM presence WHERE user_id=?', target.id),
            d.get('SELECT verified_at FROM account_settings WHERE user_id=?', target.id),
            d.get("SELECT COUNT(*) AS n FROM claims WHERE status='COMPLETED' AND (finder_id=? OR claimant_id=?)", target.id, target.id),
            d.get('SELECT COUNT(*) AS count, AVG(rating) AS average FROM reviews WHERE reviewee_id=?', target.id),
            d.get("SELECT COUNT(*) AS n FROM user_reports WHERE target_user_id=? AND status IN ('OPEN','VERIFIED')", target.id),
            d.all(
                `SELECT p.id,p.type,p.status,p.title,p.ward,p.created_at,p.event_at,p.has_reward,c.name AS category_name,a.name AS area_name FROM posts p JOIN categories c ON c.id=p.category_id JOIN areas a ON a.id=p.area_id WHERE p.author_id=? AND p.status IN ${postStatuses} ORDER BY p.created_at DESC`,
                target.id
            ),
            d.all(
                "SELECT c.id,c.found_post_id,c.lost_post_id,c.finder_id,c.claimant_id,c.updated_at,c.created_at,p.title AS post_title,p.ward AS post_ward,a.name AS area_name FROM claims c JOIN posts p ON p.id=c.found_post_id JOIN areas a ON a.id=p.area_id WHERE c.status='COMPLETED' AND (c.finder_id=? OR c.claimant_id=?) ORDER BY c.updated_at DESC",
                target.id,
                target.id
            ),
            d.all(
                "SELECT r.id,r.reporter_id,r.category,r.reason,r.status,r.created_at,u.display_name AS reporter_name,u.username AS reporter_username FROM user_reports r JOIN users u ON u.id=r.reporter_id WHERE r.target_user_id=? AND r.status<>'DISMISSED' ORDER BY r.created_at DESC",
                target.id
            ),
        ]);

    const peerIds = [...new Set(claimRows.map((ch) => (ch.finder_id === target.id ? ch.claimant_id : ch.finder_id)))];
    const [imgRows, peerRows, reviewRows] = await Promise.all([
        postRows.length
            ? d.all(`SELECT post_id,id,sort_order FROM post_images WHERE post_id IN (${postRows.map(() => '?').join(',')}) ORDER BY sort_order`, ...postRows.map((r) => r.id))
            : [],
        peerIds.length
            ? d.all(`SELECT id,display_name,username,avatar_key FROM users WHERE id IN (${peerIds.map(() => '?').join(',')})`, ...peerIds)
            : [],
        claimRows.length
            ? d.all(`SELECT claim_id,reviewer_id,rating,comment,is_default,created_at FROM reviews WHERE reviewee_id=? AND claim_id IN (${claimRows.map(() => '?').join(',')})`, target.id, ...claimRows.map((c) => c.id))
            : [],
    ]);

    const firstImgByPost = new Map();
    for (const img of imgRows) if (!firstImgByPost.has(img.post_id)) firstImgByPost.set(img.post_id, img.id);
    const displayAddress = areaRow?.name || (target.address ? String(target.address).split(',').pop().trim() : '') || '';
    const verified = Boolean(settingsRow?.verified_at || target.phone_verified_at);
    const completedHandovers = Number(handoverStats?.n || 0);
    const reviewCount = Number(reviewAgg?.count || 0);
    const reputationAvg = reviewCount ? Math.round(Number(reviewAgg.average) * 10) / 10 : completedHandovers > 0 ? 5.0 : null;
    const badges = [
        ...(verified ? ['Đã xác minh tài khoản'] : []),
        ...(completedHandovers >= 1 ? ['Đã hoàn trả đồ'] : []),
        ...(completedHandovers >= 5 ? ['Thành viên tích cực'] : []),
        ...(reputationAvg !== null && reputationAvg >= 4.5 && reviewCount >= 2 ? ['Cộng đồng tin cậy'] : []),
    ];

    return {
        id: target.id,
        displayName: target.display_name,
        username: target.username || unameRow?.username || null,
        avatarDataUrl: target.avatar_key || '',
        bio: target.bio || '',
        address: displayAddress,
        provinceId: target.province_id || '',
        ward: target.ward || '',
        addressDetail: target.address_detail || '',
        joinedAt: target.created_at,
        online: !!presence && Date.now() - Date.parse(presence.seen_at) < 35000,
        verified,
        isOwn,
        stats: {
            address: displayAddress || 'Chưa cập nhật',
            completedHandovers,
            reputationAverage: reputationAvg,
            reputationCount: reviewCount,
            reportCount: Number(reportAgg?.n || 0),
        },
        badges,
        posts: mapPublicPosts(postRows, firstImgByPost),
        handovers: mapPublicHandovers(
            claimRows,
            target.id,
            u,
            new Map(peerRows.map((row) => [row.id, row])),
            new Map(reviewRows.map((r) => [`${r.claim_id}:${r.reviewer_id}`, r]))
        ),
        reports: reportRows.map((r) => ({
            id: r.id,
            reporterId: r.reporter_id,
            reporterName: r.reporter_name,
            reporterUsername: r.reporter_username || null,
            category: r.category || 'Hành vi tiêu cực',
            reason: r.reason,
            status: r.status,
            createdAt: r.created_at,
        })),
    };
}
