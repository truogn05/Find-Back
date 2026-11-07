import { fail } from '../middlewares/security.mjs';

export async function parse(req) {
    if (!['POST', 'PATCH', 'PUT'].includes(req.method)) return { b: {}, files: [] };
    const ct = req.headers['content-type'] || '',
        multi = ct.startsWith('multipart/form-data');
    let size = 0;
    const chunks = [];
    for await (const chunk of req) {
        size += chunk.length;
        if (size > (multi ? 16 * 1024 * 1024 : 65536))
            fail(413, 'BODY_TOO_LARGE', 'Dữ liệu vượt quá giới hạn.');
        chunks.push(chunk);
    }
    const buf = Buffer.concat(chunks);
    if (!buf.length) return { b: {}, files: [] };
    if (!multi) {
        if (!ct.includes('application/json')) fail(415, 'CONTENT_TYPE', 'Cần JSON.');
        try {
            const b = JSON.parse(buf);
            if (!b || typeof b !== 'object' || Array.isArray(b)) throw Error();
            return { b, files: [] };
        } catch {
            fail(400, 'INVALID_JSON', 'Dữ liệu JSON không hợp lệ.');
        }
    }
    const boundary = ct.match(/boundary=(?:"([^"]+)"|([^;]+))/);
    if (!boundary) fail(400, 'INVALID_MULTIPART', 'Thiếu ranh giới dữ liệu.');
    const token = Buffer.from('--' + (boundary[1] || boundary[2]));
    let pos = 0,
        b = null;
    const files = [];
    while (buf.subarray(pos, pos + token.length).equals(token)) {
        pos += token.length;
        if (buf.toString('ascii', pos, pos + 2) === '--') break;
        pos += 2;
        const h = buf.indexOf('\r\n\r\n', pos);
        if (h < 0 || h - pos > 8192) fail(400, 'INVALID_MULTIPART', 'Phần dữ liệu không hợp lệ.');
        const headers = buf.toString('utf8', pos, h);
        const name = headers.match(/(?:^|;\s*)name="([^"]+)"/im)?.[1];
        const end = buf.indexOf(Buffer.concat([Buffer.from('\r\n'), token]), h + 4);
        if (end < 0) fail(400, 'INVALID_MULTIPART', 'Dữ liệu thiếu.');
        const data = buf.subarray(h + 4, end);
        if (name === 'payload') {
            if (b || data.length > 65536) fail(422, 'INVALID_FIELD', 'Payload không hợp lệ.');
            try {
                b = JSON.parse(data);
            } catch {
                fail(400, 'INVALID_JSON', 'Payload JSON không hợp lệ.');
            }
        } else if (name === 'images') {
            files.push(data);
            if (files.length > 3) fail(422, 'INVALID_FIELD', 'Tối đa 3 ảnh.');
        } else fail(422, 'INVALID_FIELD', 'Phần dữ liệu không được hỗ trợ.');
        pos = end + 2;
    }
    if (!b || typeof b !== 'object' || Array.isArray(b))
        fail(422, 'INVALID_FIELD', 'Thiếu payload.');
    return { b, files };
}
