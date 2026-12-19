const VN_OFFSET_MS = 7 * 3600000;
const DAY_MS = 86400000;

export function toVnDate(iso) {
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return null;
    return new Date(ms + VN_OFFSET_MS);
}

export const vnDayKey = (dt) => dt.toISOString().slice(0, 10);

function formatDayLabel(dayKey) {
    const [, m, d] = dayKey.split('-');
    return `${d}/${m}`;
}

function formatFullDate(dayKey) {
    const [y, m, d] = dayKey.split('-');
    return `${d}/${m}/${y}`;
}

export function buildBuckets(range) {
    const nowVn = new Date(Date.now() + VN_OFFSET_MS);
    const todayKey = vnDayKey(nowVn);
    if (range === '1d') {
        const yesterdayKey = vnDayKey(new Date(nowVn.getTime() - DAY_MS));
        const labels = [];
        const keys = [];
        for (let h = 0; h < 24; h++) {
            const hh = String(h).padStart(2, '0');
            labels.push(`${hh}h`);
            keys.push(`${todayKey}T${hh}`);
        }
        return {
            range: '1d',
            mode: 'hour',
            subtitle: `Dữ liệu chi tiết 24 khung giờ hôm nay (${formatFullDate(todayKey)})`,
            labels,
            keys,
            currentStartKey: `${todayKey}T00`,
            currentEndKey: `${todayKey}T23`,
            prevDayKeys: new Set([yesterdayKey]),
            currentDayKeys: new Set([todayKey]),
        };
    }

    const days = range === '28d' ? 28 : range === '100d' ? 100 : 7;
    const labels = [];
    const keys = [];
    const currentDayKeys = new Set();
    const prevDayKeys = new Set();
    for (let i = days - 1; i >= 0; i--) {
        const dk = vnDayKey(new Date(nowVn.getTime() - i * DAY_MS));
        keys.push(dk);
        labels.push(formatDayLabel(dk));
        currentDayKeys.add(dk);
    }
    for (let i = days * 2 - 1; i >= days; i--) {
        prevDayKeys.add(vnDayKey(new Date(nowVn.getTime() - i * DAY_MS)));
    }
    return {
        range,
        mode: 'day',
        subtitle: `Dữ liệu từng ngày trong ${days} ngày gần nhất (${formatFullDate(keys[0])} – ${formatFullDate(keys.at(-1))})`,
        labels,
        keys,
        currentDayKeys,
        prevDayKeys,
    };
}

export function calcDelta(cur, prev) {
    if (prev <= 0) return cur > 0 ? '+100%' : '0%';
    const pct = Math.round(((cur - prev) / prev) * 1000) / 10;
    return `${pct >= 0 ? '+' : ''}${pct}%`;
}

export function fetchInsightsRaw(d) {
    return Promise.all([
        d.all('SELECT id,name FROM categories WHERE active=1 ORDER BY name'),
        d.all('SELECT id,type,status,category_id,created_at FROM posts'),
        d.all('SELECT id,status,created_at FROM users'),
        d.all('SELECT id,status,created_at,updated_at FROM claims'),
        d.get(
            'SELECT COUNT(*) AS total,SUM(CASE WHEN embedding IS NOT NULL THEN 1 ELSE 0 END) AS embedded FROM post_images'
        ),
        d.get('SELECT COUNT(*) AS count FROM post_locations'),
        d.all('SELECT status,COUNT(*) AS count FROM email_jobs GROUP BY status'),
        d.get('SELECT COUNT(*) AS count FROM conversations'),
        d.all(
            'SELECT r.id,r.category,r.reason,r.status,r.created_at,ru.display_name AS reporter_name,tu.id AS target_user_id,tu.display_name AS target_name,tu.username AS target_username FROM user_reports r JOIN users ru ON ru.id=r.reporter_id JOIN users tu ON tu.id=r.target_user_id ORDER BY r.created_at DESC LIMIT 20'
        ),
        d.all(
            'SELECT r.id,r.post_id,r.reason,r.status,r.created_at,ru.display_name AS reporter_name,p.title AS post_title FROM reports r JOIN users ru ON ru.id=r.reporter_id LEFT JOIN posts p ON p.id=r.post_id ORDER BY r.created_at DESC LIMIT 20'
        ),
        d.all(
            'SELECT dp.id,dp.claim_id,dp.reason,dp.status,dp.created_at,u.display_name AS reporter_name,p.title AS post_title FROM disputes dp JOIN users u ON u.id=dp.opened_by JOIN claims c ON c.id=dp.claim_id LEFT JOIN posts p ON p.id=c.found_post_id ORDER BY dp.created_at DESC LIMIT 20'
        ),
        d.all(
            'SELECT cr.id,cr.reason,cr.status,cr.created_at,ru.display_name AS reporter_name FROM chat_reports cr JOIN users ru ON ru.id=cr.reporter_id ORDER BY cr.created_at DESC LIMIT 20'
        ),
        Promise.all([
            d.get("SELECT COUNT(*) AS n FROM user_reports WHERE status='OPEN'"),
            d.get("SELECT COUNT(*) AS n FROM reports WHERE status='OPEN'"),
            d.get("SELECT COUNT(*) AS n FROM disputes WHERE status='OPEN'"),
            d.get("SELECT COUNT(*) AS n FROM chat_reports WHERE status='OPEN'"),
        ]),
        d.all(
            'SELECT a.*,u.display_name AS actor_name,u.email AS actor_email FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.created_at DESC,a.id DESC LIMIT 6'
        ),
    ]);
}

export function buildUnifiedRecentReports(userReports, postReports, disputes, chatReports) {
    return [
        ...userReports.map((r) => ({
            id: r.id,
            kind: 'USER_REPORT',
            title: r.target_name ? `Tài khoản ${r.target_name}` : 'Báo cáo tài khoản',
            reason: r.category ? `[${r.category}] ${r.reason}` : r.reason,
            reporter: r.reporter_name,
            status: r.status,
            createdAt: r.created_at,
        })),
        ...postReports.map((r) => ({
            id: r.id,
            kind: 'POST_REPORT',
            title: r.post_title ? `Tin: ${r.post_title}` : 'Báo cáo nội dung',
            reason: r.reason,
            reporter: r.reporter_name,
            status: r.status,
            createdAt: r.created_at,
        })),
        ...disputes.map((r) => ({
            id: r.id,
            kind: 'DISPUTE',
            title: r.post_title ? `Tranh chấp: ${r.post_title}` : 'Tranh chấp bàn giao',
            reason: r.reason,
            reporter: r.reporter_name,
            status: r.status,
            createdAt: r.created_at,
        })),
        ...chatReports.map((r) => ({
            id: r.id,
            kind: 'CHAT_REPORT',
            title: 'Báo cáo tin nhắn',
            reason: r.reason,
            reporter: r.reporter_name,
            status: r.status,
            createdAt: r.created_at,
        })),
    ].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export function aggregatePosts(postsRows, categoriesRows, spec, keyIndex, sevenIndex) {
    const n = spec.keys.length;
    const postsSeries = Array(n).fill(0);
    const lostSeries = Array(n).fill(0);
    const foundSeries = Array(n).fill(0);
    const daily7Lost = Array(7).fill(0);
    const daily7Found = Array(7).fill(0);
    const catCount = new Map(categoriesRows.map((c) => [c.id, 0]));
    let newPosts = 0;
    let prevPosts = 0;
    let lostInRange = 0;
    let foundInRange = 0;
    let openPosts = 0;
    let reservedPosts = 0;
    let resolvedPosts = 0;

    for (const p of postsRows) {
        if (p.status === 'OPEN') openPosts++;
        else if (p.status === 'RESERVED') reservedPosts++;
        else if (p.status === 'RESOLVED') resolvedPosts++;
        const dt = toVnDate(p.created_at);
        if (!dt) continue;
        const dk = vnDayKey(dt);
        const idx = keyIndex.get(spec.mode === 'hour' ? dt.toISOString().slice(0, 13) : dk);
        if (idx !== undefined) {
            postsSeries[idx]++;
            if (p.type === 'LOST') {
                lostSeries[idx]++;
                lostInRange++;
            } else {
                foundSeries[idx]++;
                foundInRange++;
            }
            newPosts++;
            if (catCount.has(p.category_id)) catCount.set(p.category_id, catCount.get(p.category_id) + 1);
        } else if (spec.prevDayKeys.has(dk)) {
            prevPosts++;
        }
        const idx7 = sevenIndex.get(dk);
        if (idx7 !== undefined) {
            if (p.type === 'LOST') daily7Lost[idx7]++;
            else daily7Found[idx7]++;
        }
    }
    return {
        postsSeries,
        lostSeries,
        foundSeries,
        daily7Lost,
        daily7Found,
        catCount,
        newPosts,
        prevPosts,
        lostInRange,
        foundInRange,
        openPosts,
        reservedPosts,
        resolvedPosts,
    };
}

export function aggregateUsersAndClaims(usersRows, claimsRows, spec, keyIndex, sevenIndex) {
    const n = spec.keys.length;
    const usersSeries = Array(n).fill(0);
    const handoversSeries = Array(n).fill(0);
    const daily7Handovers = Array(7).fill(0);
    let newUsers = 0;
    let prevUsers = 0;
    let activeUsers = 0;
    let lockedUsers = 0;

    for (const u of usersRows) {
        if (u.status === 'ACTIVE') activeUsers++;
        else lockedUsers++;
        const dt = toVnDate(u.created_at);
        if (!dt) continue;
        const dk = vnDayKey(dt);
        const idx = keyIndex.get(spec.mode === 'hour' ? dt.toISOString().slice(0, 13) : dk);
        if (idx !== undefined) {
            usersSeries[idx]++;
            newUsers++;
        } else if (spec.prevDayKeys.has(dk)) {
            prevUsers++;
        }
    }

    let completedHandovers = 0;
    let prevHandovers = 0;
    let completedHandoversTotal = 0;
    const returnedByDay = new Map();
    for (const c of claimsRows) {
        if (c.status !== 'COMPLETED') continue;
        completedHandoversTotal++;
        const dt = toVnDate(c.updated_at || c.created_at);
        if (!dt) continue;
        const dk = vnDayKey(dt);
        returnedByDay.set(dk, (returnedByDay.get(dk) || 0) + 1);
        const idx = keyIndex.get(spec.mode === 'hour' ? dt.toISOString().slice(0, 13) : dk);
        if (idx !== undefined) {
            handoversSeries[idx]++;
            completedHandovers++;
        } else if (spec.prevDayKeys.has(dk)) {
            prevHandovers++;
        }
        const idx7 = sevenIndex.get(dk);
        if (idx7 !== undefined) daily7Handovers[idx7]++;
    }
    return {
        usersSeries,
        handoversSeries,
        daily7Handovers,
        newUsers,
        prevUsers,
        activeUsers,
        lockedUsers,
        completedHandovers,
        prevHandovers,
        completedHandoversTotal,
        returnedByDay,
    };
}
