const VN_OFFSET_MS = 7 * 3600000;
const DAY_MS = 86400000;

function toVnDate(iso) {
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return null;
    return new Date(ms + VN_OFFSET_MS);
}

function vnDayKey(dt) {
    return dt.toISOString().slice(0, 10);
}

function formatDayLabel(dayKey) {
    const [, m, d] = dayKey.split('-');
    return `${d}/${m}`;
}

function formatFullDate(dayKey) {
    const [y, m, d] = dayKey.split('-');
    return `${d}/${m}/${y}`;
}

function buildBuckets(range) {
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
    const startLabel = formatFullDate(keys[0]);
    const endLabel = formatFullDate(keys.at(-1));
    return {
        range,
        mode: 'day',
        subtitle: `Dữ liệu từng ngày trong ${days} ngày gần nhất (${startLabel} – ${endLabel})`,
        labels,
        keys,
        currentDayKeys,
        prevDayKeys,
    };
}

function calcDelta(cur, prev) {
    if (prev <= 0) return cur > 0 ? '+100%' : '0%';
    const pct = Math.round(((cur - prev) / prev) * 1000) / 10;
    return `${pct >= 0 ? '+' : ''}${pct}%`;
}

export async function getInsights({ d, q }) {
    const rawRange = String(q?.get('range') || '7d').toLowerCase();
    const range = ['1d', '7d', '28d', '100d'].includes(rawRange) ? rawRange : '7d';
    const spec = buildBuckets(range);
    const sevenSpec = buildBuckets('7d');

    const [
        categoriesRows,
        postsRows,
        usersRows,
        claimsRows,
        aiRow,
        locRow,
        emailRows,
        chatRow,
        userReportsRows,
        postReportsRows,
        disputesRows,
        chatReportsRows,
        openCountsRows,
        auditRows,
    ] = await Promise.all([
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
            "SELECT r.id,r.category,r.reason,r.status,r.created_at,ru.display_name AS reporter_name,tu.id AS target_user_id,tu.display_name AS target_name,tu.username AS target_username FROM user_reports r JOIN users ru ON ru.id=r.reporter_id JOIN users tu ON tu.id=r.target_user_id ORDER BY r.created_at DESC LIMIT 20"
        ),
        d.all(
            "SELECT r.id,r.post_id,r.reason,r.status,r.created_at,ru.display_name AS reporter_name,p.title AS post_title FROM reports r JOIN users ru ON ru.id=r.reporter_id LEFT JOIN posts p ON p.id=r.post_id ORDER BY r.created_at DESC LIMIT 20"
        ),
        d.all(
            "SELECT dp.id,dp.claim_id,dp.reason,dp.status,dp.created_at,u.display_name AS reporter_name,p.title AS post_title FROM disputes dp JOIN users u ON u.id=dp.opened_by JOIN claims c ON c.id=dp.claim_id LEFT JOIN posts p ON p.id=c.found_post_id ORDER BY dp.created_at DESC LIMIT 20"
        ),
        d.all(
            "SELECT cr.id,cr.reason,cr.status,cr.created_at,ru.display_name AS reporter_name FROM chat_reports cr JOIN users ru ON ru.id=cr.reporter_id ORDER BY cr.created_at DESC LIMIT 20"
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

    const keyIndex = new Map(spec.keys.map((k, idx) => [k, idx]));
    const sevenIndex = new Map(sevenSpec.keys.map((k, idx) => [k, idx]));
    const n = spec.keys.length;
    const postsSeries = Array(n).fill(0);
    const lostSeries = Array(n).fill(0);
    const foundSeries = Array(n).fill(0);
    const usersSeries = Array(n).fill(0);
    const handoversSeries = Array(n).fill(0);

    const daily7Lost = Array(7).fill(0);
    const daily7Found = Array(7).fill(0);
    const daily7Handovers = Array(7).fill(0);

    const catCount = new Map(categoriesRows.map((c) => [c.id, 0]));
    const catNameById = new Map(categoriesRows.map((c) => [c.id, c.name]));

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
        const bucketKey = spec.mode === 'hour' ? dt.toISOString().slice(0, 13) : dk;
        const idx = keyIndex.get(bucketKey);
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
            if (catCount.has(p.category_id)) {
                catCount.set(p.category_id, catCount.get(p.category_id) + 1);
            }
        } else if (spec.prevDayKeys.has(dk)) {
            prevPosts++;
        }

        const idx7 = sevenIndex.get(dk);
        if (idx7 !== undefined) {
            if (p.type === 'LOST') daily7Lost[idx7]++;
            else daily7Found[idx7]++;
        }
    }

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
        const bucketKey = spec.mode === 'hour' ? dt.toISOString().slice(0, 13) : dk;
        const idx = keyIndex.get(bucketKey);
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

        const bucketKey = spec.mode === 'hour' ? dt.toISOString().slice(0, 13) : dk;
        const idx = keyIndex.get(bucketKey);
        if (idx !== undefined) {
            handoversSeries[idx]++;
            completedHandovers++;
        } else if (spec.prevDayKeys.has(dk)) {
            prevHandovers++;
        }
        const idx7 = sevenIndex.get(dk);
        if (idx7 !== undefined) {
            daily7Handovers[idx7]++;
        }
    }

    const categories = categoriesRows
        .map((c) => ({
            id: c.id,
            name: c.name,
            count: catCount.get(c.id) || 0,
        }))
        .sort((a, b) => b.count - a.count);

    const allCategoriesTotal = categoriesRows.map((c) => ({
        name: catNameById.get(c.id),
        count: postsRows.filter((p) => p.category_id === c.id).length,
    }));

    const unifiedRecent = [
        ...userReportsRows.map((r) => ({
            id: r.id,
            kind: 'USER_REPORT',
            title: r.target_name ? `Tài khoản ${r.target_name}` : 'Báo cáo tài khoản',
            reason: r.category ? `[${r.category}] ${r.reason}` : r.reason,
            reporter: r.reporter_name,
            status: r.status,
            createdAt: r.created_at,
        })),
        ...postReportsRows.map((r) => ({
            id: r.id,
            kind: 'POST_REPORT',
            title: r.post_title ? `Tin: ${r.post_title}` : 'Báo cáo nội dung',
            reason: r.reason,
            reporter: r.reporter_name,
            status: r.status,
            createdAt: r.created_at,
        })),
        ...disputesRows.map((r) => ({
            id: r.id,
            kind: 'DISPUTE',
            title: r.post_title ? `Tranh chấp: ${r.post_title}` : 'Tranh chấp bàn giao',
            reason: r.reason,
            reporter: r.reporter_name,
            status: r.status,
            createdAt: r.created_at,
        })),
        ...chatReportsRows.map((r) => ({
            id: r.id,
            kind: 'CHAT_REPORT',
            title: 'Báo cáo tin nhắn',
            reason: r.reason,
            reporter: r.reporter_name,
            status: r.status,
            createdAt: r.created_at,
        })),
    ].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

    const openReportsTotal = openCountsRows.reduce((sum, r) => sum + Number(r?.n || 0), 0);
    const totalPosts = postsRows.length;
    const totalUsers = usersRows.length;
    const matchRate = totalPosts
        ? Math.round(((resolvedPosts + completedHandoversTotal) / Math.max(1, totalPosts)) * 1000) /
          10
        : 0;

    return {
        range: spec.range,
        subtitle: spec.subtitle,
        series: {
            labels: spec.labels,
            posts: postsSeries,
            lostPosts: lostSeries,
            foundPosts: foundSeries,
            users: usersSeries,
            handovers: handoversSeries,
        },
        kpis: {
            newUsers,
            prevUsers,
            usersDelta: calcDelta(newUsers, prevUsers),
            newPosts,
            prevPosts,
            postsDelta: calcDelta(newPosts, prevPosts),
            lostPosts: lostInRange,
            foundPosts: foundInRange,
            completedHandovers,
            prevHandovers,
            handoversDelta: calcDelta(completedHandovers, prevHandovers),
            aiEmbedded: Number(aiRow?.embedded || 0),
            aiTotal: Number(aiRow?.total || 0),
        },
        categories,
        ratio: [lostInRange, foundInRange],
        technical: {
            postsWithLocation: Number(locRow?.count || 0),
            totalPosts,
            aiEmbedded: Number(aiRow?.embedded || 0),
            aiTotal: Number(aiRow?.total || 0),
            conversations: Number(chatRow?.count || 0),
        },
        overview: {
            totalUsers,
            activeUsers,
            lockedUsers,
            newUsersWeek: sevenSpec.keys.reduce((acc, k) => {
                const count = usersRows.filter((u) => {
                    const dt = toVnDate(u.created_at);
                    return dt && vnDayKey(dt) === k;
                }).length;
                return acc + count;
            }, 0),
            totalPosts,
            openPosts,
            reservedPosts,
            resolvedPosts,
            newPostsWeek: daily7Lost.reduce((a, b) => a + b, 0) + daily7Found.reduce((a, b) => a + b, 0),
            openReportsTotal,
            completedHandoversTotal,
            matchRate,
            daily7d: {
                labels: sevenSpec.labels,
                lost: daily7Lost,
                found: daily7Found,
                handovers: daily7Handovers,
            },
            recentReports: unifiedRecent.slice(0, 6),
            recentAudit: auditRows,
        },
        // Legacy compatibility fields
        allCategories: allCategoriesTotal,
        returned: [...returnedByDay.entries()]
            .sort((a, b) => b[0].localeCompare(a[0]))
            .slice(0, 30)
            .map(([day, count]) => ({ day, count })),
        ai: aiRow,
        locations: locRow,
        email: emailRows,
        chats: chatRow,
    };
}
