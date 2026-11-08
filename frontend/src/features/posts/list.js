import { head, esc, enums, opts, link, pager } from '../../components/ui.js';
import { cards } from '../../components/post-card.js';
import { api } from '../../services/api.js';
import { catalogs } from './catalogs.js';
import { adminNav } from '../admin/navigation.js';

export async function listPosts(mode = 'public') {
    const q = new URLSearchParams(location.search),
        [cats, areas] = await catalogs(),
        path = mode === 'own' ? '/me/posts' : mode === 'admin' ? '/admin/posts' : '/posts',
        r = await api(path + '?' + q);
    return (
        head(
            mode === 'own'
                ? 'Tin của tôi'
                : mode === 'admin'
                  ? 'Kiểm duyệt tin đăng'
                  : 'Khám phá đồ thất lạc',
            `${r.meta.total} tin phù hợp`
        ) +
        (mode === 'admin' ? adminNav() : '') +
        `<form class="panel filters" data-form="filter"><label>Từ khóa<input name="q" value="${esc(q.get('q'))}" placeholder="Tai nghe, sách, ví…"></label><label>Loại tin<select name="type">${enums(['LOST', 'FOUND'], q.get('type'), 'Tất cả')}</select></label><label>Danh mục<select name="categoryId">${opts(cats, q.get('categoryId'), 'Tất cả')}</select></label><label>Khu vực<select name="areaId">${opts(areas, q.get('areaId'), 'Tất cả')}</select></label><label>Trạng thái<select name="status">${enums(mode === 'public' ? ['OPEN', 'RESERVED'] : ['PENDING', 'OPEN', 'REJECTED', 'RESERVED', 'RESOLVED', 'CLOSED', 'HIDDEN'], q.get('status'), 'Tất cả')}</select></label><label>Từ ngày<input type="date" name="from" value="${esc(q.get('from'))}"></label><label>Đến ngày<input type="date" name="to" value="${esc(q.get('to'))}"></label><div class="actions"><button class="primary">Lọc tin</button>${link(path, 'Xóa lọc', 'secondary')}</div></form>` +
        cards(r.data) +
        pager(r.meta)
    );
}
