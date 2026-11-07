function page(items, q) {
    const limit = Math.min(50, Math.max(1, Math.floor(Number(q.get('limit')) || 12)));
    const index = q.get('cursor') ? items.findIndex((x) => x.id === q.get('cursor')) + 1 : 0;
    const data = items.slice(index, index + limit);
    return {
        data,
        meta: {
            nextCursor: index + limit < items.length ? data.at(-1)?.id : null,
            total: items.length,
        },
    };
}

export { page };
