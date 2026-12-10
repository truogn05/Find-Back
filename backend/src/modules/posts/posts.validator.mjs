import { text, uuid, fail } from '../../middlewares/security.mjs';
import { isValidWardForProvince } from '../../database/vn-admin.mjs';

async function fields(d, b, postType = b.type) {
    const title = text(b.title, 5, 120, 'Tiêu đề'),
        description = text(b.description, 10, 2000, 'Mô tả'),
        category = uuid(b.categoryId),
        areaId = uuid(b.areaId);
    const [catRow, areaRow] = await Promise.all([
        d.get('SELECT id FROM categories WHERE id=? AND active=1', category),
        d.get('SELECT id,name,code FROM areas WHERE id=? AND active=1', areaId),
    ]);
    if (!catRow || !areaRow) fail(422, 'INVALID_FIELD', 'Danh mục hoặc khu vực không tồn tại.');
    if (typeof b.eventAt !== 'string' || !b.eventAt) fail(422, 'INVALID_FIELD', 'Thiếu thời điểm.');
    const date = new Date(b.eventAt);
    if (!Number.isFinite(date.getTime()) || date.getTime() > Date.now() + 300000)
        fail(422, 'INVALID_FIELD', 'Thời điểm không hợp lệ.');

    let ward = null;
    if (b.ward != null && String(b.ward).trim() !== '') {
        ward = String(b.ward).trim();
        if (!isValidWardForProvince({ code: areaRow.code, name: areaRow.name }, ward)) {
            fail(422, 'INVALID_FIELD', 'Xã/Phường không thuộc Tỉnh/Thành phố đã chọn.');
        }
    }

    let locationDetail = null;
    if (b.locationDetail != null && String(b.locationDetail).trim() !== '') {
        locationDetail = text(String(b.locationDetail), 2, 160, 'Địa chỉ chi tiết');
    }

    const hasReward =
        postType === 'FOUND'
            ? 0
            : b.hasReward === true || b.hasReward === 1 || b.hasReward === '1' || b.hasReward === 'true'
              ? 1
              : 0;

    let contactName = null;
    if (b.contactName != null && String(b.contactName).trim() !== '') {
        contactName = text(String(b.contactName), 1, 80, 'Tên liên hệ');
    }
    let contactPhone = null;
    if (b.contactPhone != null && String(b.contactPhone).trim() !== '') {
        contactPhone = text(String(b.contactPhone), 4, 30, 'Số điện thoại liên hệ');
    }
    let contactNote = null;
    if (b.contactNote != null && String(b.contactNote).trim() !== '') {
        contactNote = text(String(b.contactNote), 2, 160, 'Thông tin liên hệ khác');
    }
    const hideContact =
        b.hideContact === true ||
        b.hideContact === 1 ||
        b.hideContact === '1' ||
        b.hideContact === 'true'
            ? 1
            : 0;

    return [
        title,
        description,
        category,
        areaId,
        date.toISOString(),
        ward,
        locationDetail,
        hasReward,
        contactName,
        contactPhone,
        contactNote,
        hideContact,
    ];
}

export { fields };
