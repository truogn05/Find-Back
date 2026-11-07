import { text, uuid, fail } from '../../middlewares/security.mjs';

async function fields(d, b) {
    const title = text(b.title, 5, 120, 'Tiêu đề'),
        description = text(b.description, 10, 2000, 'Mô tả'),
        category = uuid(b.categoryId),
        area = uuid(b.areaId);
    if (
        !(await d.get('SELECT id FROM categories WHERE id=? AND active=1', category)) ||
        !(await d.get('SELECT id FROM areas WHERE id=? AND active=1', area))
    )
        fail(422, 'INVALID_FIELD', 'Danh mục hoặc khu vực không tồn tại.');
    if (typeof b.eventAt !== 'string' || !b.eventAt) fail(422, 'INVALID_FIELD', 'Thiếu thời điểm.');
    const date = new Date(b.eventAt);
    if (!Number.isFinite(date.getTime()) || date.getTime() > Date.now() + 300000)
        fail(422, 'INVALID_FIELD', 'Thời điểm không hợp lệ.');
    return [title, description, category, area, date.toISOString()];
}

export { fields };
