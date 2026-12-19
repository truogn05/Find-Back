import {
    aggregatePosts,
    aggregateUsersAndClaims,
    buildBuckets,
    buildUnifiedRecentReports,
    calcDelta,
    fetchInsightsRaw,
    toVnDate,
    vnDayKey,
} from './insights.service.mjs';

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
    ] = await fetchInsightsRaw(d);

    const keyIndex = new Map(spec.keys.map((k, idx) => [k, idx]));
    const sevenIndex = new Map(sevenSpec.keys.map((k, idx) => [k, idx]));
    const pa = aggregatePosts(postsRows, categoriesRows, spec, keyIndex, sevenIndex);
    const ua = aggregateUsersAndClaims(usersRows, claimsRows, spec, keyIndex, sevenIndex);

    const catNameById = new Map(categoriesRows.map((c) => [c.id, c.name]));
    const categories = categoriesRows
        .map((c) => ({ id: c.id, name: c.name, count: pa.catCount.get(c.id) || 0 }))
        .sort((a, b) => b.count - a.count);
    const allCategoriesTotal = categoriesRows.map((c) => ({
        name: catNameById.get(c.id),
        count: postsRows.filter((p) => p.category_id === c.id).length,
    }));
    const unifiedRecent = buildUnifiedRecentReports(
        userReportsRows,
        postReportsRows,
        disputesRows,
        chatReportsRows
    );

    const totalPosts = postsRows.length;
    const matchRate = totalPosts
        ? Math.round(
              ((pa.resolvedPosts + ua.completedHandoversTotal) / Math.max(1, totalPosts)) * 1000
          ) / 10
        : 0;
    const newUsersWeek = sevenSpec.keys.reduce((acc, k) => {
        return (
            acc +
            usersRows.filter((u) => {
                const dt = toVnDate(u.created_at);
                return dt && vnDayKey(dt) === k;
            }).length
        );
    }, 0);

    return {
        range: spec.range,
        subtitle: spec.subtitle,
        series: {
            labels: spec.labels,
            posts: pa.postsSeries,
            lostPosts: pa.lostSeries,
            foundPosts: pa.foundSeries,
            users: ua.usersSeries,
            handovers: ua.handoversSeries,
        },
        kpis: {
            newUsers: ua.newUsers,
            prevUsers: ua.prevUsers,
            usersDelta: calcDelta(ua.newUsers, ua.prevUsers),
            newPosts: pa.newPosts,
            prevPosts: pa.prevPosts,
            postsDelta: calcDelta(pa.newPosts, pa.prevPosts),
            lostPosts: pa.lostInRange,
            foundPosts: pa.foundInRange,
            completedHandovers: ua.completedHandovers,
            prevHandovers: ua.prevHandovers,
            handoversDelta: calcDelta(ua.completedHandovers, ua.prevHandovers),
            aiEmbedded: Number(aiRow?.embedded || 0),
            aiTotal: Number(aiRow?.total || 0),
        },
        categories,
        ratio: [pa.lostInRange, pa.foundInRange],
        technical: {
            postsWithLocation: Number(locRow?.count || 0),
            totalPosts,
            aiEmbedded: Number(aiRow?.embedded || 0),
            aiTotal: Number(aiRow?.total || 0),
            conversations: Number(chatRow?.count || 0),
        },
        overview: {
            totalUsers: usersRows.length,
            activeUsers: ua.activeUsers,
            lockedUsers: ua.lockedUsers,
            newUsersWeek,
            totalPosts,
            openPosts: pa.openPosts,
            reservedPosts: pa.reservedPosts,
            resolvedPosts: pa.resolvedPosts,
            newPostsWeek:
                pa.daily7Lost.reduce((a, b) => a + b, 0) +
                pa.daily7Found.reduce((a, b) => a + b, 0),
            openReportsTotal: openCountsRows.reduce((sum, r) => sum + Number(r?.n || 0), 0),
            completedHandoversTotal: ua.completedHandoversTotal,
            matchRate,
            daily7d: {
                labels: sevenSpec.labels,
                lost: pa.daily7Lost,
                found: pa.daily7Found,
                handovers: ua.daily7Handovers,
            },
            recentReports: unifiedRecent.slice(0, 6),
            recentAudit: auditRows,
        },
        allCategories: allCategoriesTotal,
        returned: [...ua.returnedByDay.entries()]
            .sort((a, b) => b[0].localeCompare(a[0]))
            .slice(0, 30)
            .map(([day, count]) => ({ day, count })),
        ai: aiRow,
        locations: locRow,
        email: emailRows,
        chats: chatRow,
    };
}
