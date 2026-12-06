import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PUBLIC_DIR } from '../../../../shared/paths.mjs';
import { id, now } from '../../database/connection.mjs';
import {
    fail,
    text,
    publicUser,
    rate,
    invalidateAuthCache,
} from '../../middlewares/security.mjs';
import { save, load, remove, sanitize } from '../../integrations/storage/images.mjs';
import { conflict, notfound } from '../common/errors.mjs';

const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;
const PHONE_RE = /^\+?[0-9]{9,15}$/;
const AVATAR_DATA_URL_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const PRESET_AVATARS = JSON.parse(
    readFileSync(resolve(PUBLIC_DIR, 'avatars', 'avatars.json'), 'utf8')
);
const PRESET_AVATAR_URL_RE = /^\/avatars\/avatar-(0[1-9]|[1-3][0-9]|40)\.svg$/;
const CUSTOM_AVATAR_URL_RE = /^\/api\/v1\/avatars\/u\/([\w-]+\.jpg)$/;
const GENDERS = ['', 'MALE', 'FEMALE', 'OTHER'];

async function profileData(d, u) {
    const row = await d.get('SELECT username FROM user_usernames WHERE user_id=?', u.id);
    const resolvedUsername = u.username || row?.username || null;
    return { ...publicUser(u), username: resolvedUsername };
}

export const getProfile = async ({ d, u }) => profileData(d, u);

export const listPresetAvatars = () => ({
    items: PRESET_AVATARS,
});

export async function getUserAvatar({ p }) {
    if (!/^[\w-]+\.jpg$/.test(p.key || '')) notfound();
    try {
        const bytes = await load(p.key);
        return {
            __image: bytes,
            __contentType: 'image/jpeg',
            __cacheControl: 'public, max-age=86400',
        };
    } catch {
        notfound();
    }
}

export async function updateProfile({ d, u, b, newKeys }) {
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
        const existingInUsers = await d.get(
            'SELECT id FROM users WHERE username=? AND id<>?',
            rawUsername,
            u.id
        );
        const existingInMap = await d.get(
            'SELECT user_id FROM user_usernames WHERE username=? AND user_id<>?',
            rawUsername,
            u.id
        );
        if (existingInUsers || existingInMap) conflict('Tên đăng nhập đã được sử dụng.');
        username = rawUsername;
    }

    let gender = u.gender || null;
    if (b.gender !== undefined) {
        const g = String(b.gender || '')
            .trim()
            .toUpperCase();
        if (!GENDERS.includes(g)) fail(422, 'INVALID_FIELD', 'Giới tính không hợp lệ.');
        gender = g || null;
    }

    let phone = u.phone || null;
    if (b.phone !== undefined) {
        const cleaned = String(b.phone || '')
            .replace(/[\s.-]+/g, '')
            .trim();
        if (!cleaned) {
            phone = null;
        } else {
            if (!PHONE_RE.test(cleaned)) {
                fail(422, 'INVALID_FIELD', 'Số điện thoại cần 9–15 chữ số.');
            }
            const existingPhone = await d.get(
                'SELECT id FROM users WHERE phone=? AND id<>?',
                cleaned,
                u.id
            );
            if (existingPhone) conflict('Số điện thoại đã được sử dụng.');
            phone = cleaned;
        }
    }

    let address = u.address || null;
    if (b.address !== undefined) {
        const rawAddr = String(b.address || '').trim();
        if (rawAddr.length > 200) fail(422, 'INVALID_FIELD', 'Địa chỉ tối đa 200 ký tự.');
        address = rawAddr || null;
    }

    let birthDate = u.birth_date || null;
    if (b.birthDate !== undefined) {
        const rawDob = String(b.birthDate || '').trim();
        if (!rawDob) {
            birthDate = null;
        } else {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDob)) {
                fail(422, 'INVALID_FIELD', 'Ngày sinh không hợp lệ.');
            }
            const dt = new Date(rawDob + 'T00:00:00Z');
            if (Number.isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== rawDob || dt > new Date()) {
                fail(422, 'INVALID_FIELD', 'Ngày sinh không hợp lệ.');
            }
            birthDate = rawDob;
        }
    }

    let showBirthDate = Number(u.show_birth_date) !== 0 ? 1 : 0;
    if (b.showBirthDate !== undefined) {
        showBirthDate = b.showBirthDate === true || b.showBirthDate === 'true' || b.showBirthDate === 1 ? 1 : 0;
    }

    let nationality = u.nationality || null;
    if (b.nationality !== undefined) {
        const rawNat = String(b.nationality || '').trim();
        if (rawNat.length > 80) fail(422, 'INVALID_FIELD', 'Quốc tịch tối đa 80 ký tự.');
        nationality = rawNat || null;
    }

    let hometown = u.hometown || null;
    if (b.hometown !== undefined) {
        const rawHome = String(b.hometown || '').trim();
        if (rawHome.length > 120) fail(422, 'INVALID_FIELD', 'Quê quán tối đa 120 ký tự.');
        hometown = rawHome || null;
    }

    let provinceId = u.province_id || null;
    let areaName = '';
    if (b.provinceId !== undefined) {
        const rawProv = String(b.provinceId || '').trim();
        if (!rawProv) {
            provinceId = null;
        } else {
            if (rawProv.length > 64) fail(422, 'INVALID_FIELD', 'Tỉnh/Thành phố không hợp lệ.');
            const areaRow = await d.get('SELECT id,name FROM areas WHERE id=?', rawProv);
            if (!areaRow) fail(422, 'INVALID_FIELD', 'Tỉnh/Thành phố không hợp lệ.');
            provinceId = areaRow.id;
            areaName = areaRow.name;
        }
    } else if (provinceId) {
        const areaRow = await d.get('SELECT name FROM areas WHERE id=?', provinceId);
        areaName = areaRow?.name || '';
    }

    let ward = u.ward || null;
    if (b.ward !== undefined) {
        const rawWard = String(b.ward || '').trim();
        if (rawWard.length > 120) fail(422, 'INVALID_FIELD', 'Phường/Xã tối đa 120 ký tự.');
        ward = rawWard || null;
    }

    let addressDetail = u.address_detail || null;
    if (b.addressDetail !== undefined) {
        const rawDet = String(b.addressDetail || '').trim();
        if (rawDet.length > 200) fail(422, 'INVALID_FIELD', 'Địa chỉ chi tiết tối đa 200 ký tự.');
        addressDetail = rawDet || null;
    }

    if (b.provinceId !== undefined || b.ward !== undefined || b.addressDetail !== undefined) {
        const composed = [addressDetail, ward, areaName].filter(Boolean).join(', ');
        address = composed ? composed.slice(0, 200) : null;
    }

    let avatarKey = u.avatar_key || null;
    const oldCustomKey = CUSTOM_AVATAR_URL_RE.exec(u.avatar_key || '')?.[1] || null;
    let avatarChanged = false;
    if (b.avatarDataUrl !== undefined) {
        const rawAvatar = String(b.avatarDataUrl || '').trim();
        if (!rawAvatar) {
            avatarKey = null;
            avatarChanged = true;
        } else if (PRESET_AVATAR_URL_RE.test(rawAvatar) || CUSTOM_AVATAR_URL_RE.test(rawAvatar)) {
            avatarKey = rawAvatar;
            avatarChanged = rawAvatar !== (u.avatar_key || '');
        } else if (AVATAR_DATA_URL_RE.test(rawAvatar) && rawAvatar.length <= 3_000_000) {
            const rawBuf = Buffer.from(rawAvatar.slice(rawAvatar.indexOf(',') + 1), 'base64');
            const clean = await sanitize(rawBuf);
            const key = await save(clean);
            if (Array.isArray(newKeys)) newKeys.push(key);
            avatarKey = `/api/v1/avatars/u/${key}`;
            avatarChanged = true;
        } else {
            fail(
                422,
                'INVALID_FIELD',
                'Ảnh đại diện phải là ảnh mẫu hợp lệ hoặc JPEG/PNG/WebP tối đa 2MB.'
            );
        }
    }

    let bio = u.bio || null;
    if (b.bio !== undefined) {
        const rawBio = String(b.bio || '').trim();
        if (rawBio.length > 500) fail(422, 'INVALID_FIELD', 'Mô tả giới thiệu tối đa 500 ký tự.');
        bio = rawBio || null;
    }

    const completed = username ? 1 : Number(u.profile_completed || 0);
    await d.run(
        'UPDATE users SET display_name=?,username=?,gender=?,phone=?,address=?,birth_date=?,show_birth_date=?,nationality=?,hometown=?,province_id=?,ward=?,address_detail=?,avatar_key=?,bio=?,profile_completed=?,updated_at=? WHERE id=?',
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
        avatarKey,
        bio,
        completed,
        now(),
        u.id
    );
    if (username) {
        await d.run(
            'INSERT INTO user_usernames(user_id,username) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET username=excluded.username',
            u.id,
            username
        );
    }
    if (avatarChanged && oldCustomKey) {
        await remove(oldCustomKey).catch(() => {});
    }
    invalidateAuthCache({ userId: u.id });
    return profileData(d, await d.get('SELECT * FROM users WHERE id=?', u.id));
}

export async function getPublicProfile({ d, u, p }) {
    const rawKey = String(p.uid || '').trim();
    if (!rawKey) notfound();
    let target = await d.get(
        "SELECT * FROM users WHERE (id=? OR username=?) AND status='ACTIVE'",
        rawKey,
        rawKey.toLowerCase()
    );
    if (!target) {
        const mapped = await d.get(
            'SELECT user_id FROM user_usernames WHERE username=?',
            rawKey.toLowerCase()
        );
        if (mapped) {
            target = await d.get(
                "SELECT * FROM users WHERE id=? AND status='ACTIVE'",
                mapped.user_id
            );
        }
    }
    if (!target) notfound();

    const isOwn = u?.id === target.id;
    const postStatuses = isOwn
        ? "('OPEN','RESERVED','RESOLVED','PENDING','CLOSED','REJECTED')"
        : "('OPEN','RESERVED','RESOLVED')";

    const [
        unameRow,
        areaRow,
        presence,
        settingsRow,
        handoverStats,
        reviewAgg,
        reportAgg,
        postRows,
        claimRows,
        reportRows,
    ] = await Promise.all([
        !target.username
            ? d.get('SELECT username FROM user_usernames WHERE user_id=?', target.id)
            : null,
        target.province_id
            ? d.get('SELECT name FROM areas WHERE id=?', target.province_id)
            : null,
        d.get('SELECT seen_at FROM presence WHERE user_id=?', target.id),
        d.get('SELECT verified_at FROM account_settings WHERE user_id=?', target.id),
        d.get(
            "SELECT COUNT(*) AS n FROM claims WHERE status='COMPLETED' AND (finder_id=? OR claimant_id=?)",
            target.id,
            target.id
        ),
        d.get(
            'SELECT COUNT(*) AS count, AVG(rating) AS average FROM reviews WHERE reviewee_id=?',
            target.id
        ),
        d.get(
            "SELECT COUNT(*) AS n FROM user_reports WHERE target_user_id=? AND status IN ('OPEN','VERIFIED')",
            target.id
        ),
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

    const username = target.username || unameRow?.username || null;
    const provinceOnly =
        areaRow?.name ||
        (target.address ? String(target.address).split(',').pop().trim() : '') ||
        '';
    const displayAddress = provinceOnly;
    const online = !!presence && Date.now() - Date.parse(presence.seen_at) < 35000;
    const verified = Boolean(settingsRow?.verified_at || target.phone_verified_at);
    const completedHandovers = Number(handoverStats?.n || 0);
    const reviewCount = Number(reviewAgg?.count || 0);
    const reputationAvg = reviewCount
        ? Math.round(Number(reviewAgg.average) * 10) / 10
        : completedHandovers > 0
          ? 5.0
          : null;
    const reportCount = Number(reportAgg?.n || 0);

    const peerIds = [
        ...new Set(claimRows.map((ch) => (ch.finder_id === target.id ? ch.claimant_id : ch.finder_id))),
    ];
    const postPh = postRows.map(() => '?').join(',');
    const peerPh = peerIds.map(() => '?').join(',');
    const claimPh = claimRows.map(() => '?').join(',');

    const [imgRows, peerRows, reviewRows] = await Promise.all([
        postRows.length
            ? d.all(
                  `SELECT post_id,id,sort_order FROM post_images WHERE post_id IN (${postPh}) ORDER BY sort_order`,
                  ...postRows.map((r) => r.id)
              )
            : [],
        peerIds.length
            ? d.all(
                  `SELECT id,display_name,username,avatar_key FROM users WHERE id IN (${peerPh})`,
                  ...peerIds
              )
            : [],
        claimRows.length
            ? d.all(
                  `SELECT claim_id,reviewer_id,rating,comment,is_default,created_at FROM reviews WHERE reviewee_id=? AND claim_id IN (${claimPh})`,
                  target.id,
                  ...claimRows.map((c) => c.id)
              )
            : [],
    ]);

    const firstImgByPost = new Map();
    for (const img of imgRows) {
        if (!firstImgByPost.has(img.post_id)) firstImgByPost.set(img.post_id, img.id);
    }
    const peerById = new Map(peerRows.map((row) => [row.id, row]));
    const reviewByKey = new Map(reviewRows.map((r) => [`${r.claim_id}:${r.reviewer_id}`, r]));

    const posts = postRows.map((row) => {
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

    const handovers = claimRows.map((ch) => {
        const peerId = ch.finder_id === target.id ? ch.claimant_id : ch.finder_id;
        const peer = peerById.get(peerId);
        const rev = reviewByKey.get(`${ch.id}:${peerId}`);
        const canReview =
            Boolean(u && u.id === peerId) && (!rev || Number(rev.is_default || 0) === 1);
        return {
            claimId: ch.id,
            postId: ch.found_post_id,
            postTitle: ch.post_title,
            area: [ch.post_ward, ch.area_name].filter(Boolean).join(', '),
            completedAt: ch.updated_at || ch.created_at,
            role: ch.finder_id === target.id ? 'Người trả đồ' : 'Người nhận lại',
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
            canReview,
        };
    });

    const reports = reportRows.map((r) => ({
        id: r.id,
        reporterId: r.reporter_id,
        reporterName: r.reporter_name,
        reporterUsername: r.reporter_username || null,
        category: r.category || 'Hành vi tiêu cực',
        reason: r.reason,
        status: r.status,
        createdAt: r.created_at,
    }));

    const badges = [
        ...(verified ? ['Đã xác minh tài khoản'] : []),
        ...(completedHandovers >= 1 ? ['Đã hoàn trả đồ'] : []),
        ...(completedHandovers >= 5 ? ['Thành viên tích cực'] : []),
        ...(reputationAvg !== null && reputationAvg >= 4.5 && reviewCount >= 2
            ? ['Cộng đồng tin cậy']
            : []),
    ];

    return {
        id: target.id,
        displayName: target.display_name,
        username,
        avatarDataUrl: target.avatar_key || '',
        bio: target.bio || '',
        address: displayAddress,
        provinceId: target.province_id || '',
        ward: target.ward || '',
        addressDetail: target.address_detail || '',
        joinedAt: target.created_at,
        online,
        verified,
        isOwn,
        stats: {
            address: displayAddress || 'Chưa cập nhật',
            completedHandovers,
            reputationAverage: reputationAvg,
            reputationCount: reviewCount,
            reportCount,
        },
        badges,
        posts,
        handovers,
        reports,
    };
}

export async function getOwnProfile({ d, u }) {
    return getPublicProfile({ d, u, p: { uid: u.id } });
}

export async function reportUser({ d, u, p, b }) {
    rate('user-report:' + u.id, 10, 3600000);
    const targetId = String(p.uid || '').trim();
    const target = await d.get(
        "SELECT id FROM users WHERE (id=? OR username=?) AND status='ACTIVE'",
        targetId,
        targetId.toLowerCase()
    );
    if (!target) notfound();
    if (target.id === u.id) conflict('Bạn không thể tự báo cáo chính mình.');
    const existing = await d.get(
        "SELECT id FROM user_reports WHERE reporter_id=? AND target_user_id=? AND status='OPEN'",
        u.id,
        target.id
    );
    if (existing) conflict('Bạn đã gửi báo cáo về người dùng này và đang chờ quản trị viên xử lý.');
    const category = text(b.category || 'Hành vi tiêu cực', 1, 100, 'Loại báo cáo');
    const reason = text(b.reason || '', 10, 1000, 'Nội dung báo cáo');
    const rid = id();
    await d.run(
        'INSERT INTO user_reports(id,reporter_id,target_user_id,category,reason,status,created_at) VALUES(?,?,?,?,?,?,?)',
        rid,
        u.id,
        target.id,
        category,
        reason,
        'OPEN',
        now()
    );
    return { id: rid };
}
