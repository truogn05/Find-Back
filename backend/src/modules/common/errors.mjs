import { fail, text } from '../../middlewares/security.mjs';

const notfound = () => fail(404, 'NOT_FOUND', 'Không tìm thấy tài nguyên.');
const conflict = (m = 'Trạng thái đã thay đổi hoặc thao tác không hợp lệ.') =>
    fail(409, 'CONFLICT', m);
const need = (v) => {
    if (!v) notfound();
    return v;
};
const reason = (b) => text(b.reason, 10, 1000, 'Lý do');

export { notfound, conflict, need, reason };
