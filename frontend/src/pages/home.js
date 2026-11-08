import { link } from '../components/ui.js';
import { cards } from '../components/post-card.js';
import { get } from '../services/api.js';

export async function home() {
    return `<section class="hero"><div><p class="eyebrow">Cộng đồng tìm đồ thất lạc</p><h1>Đồ thất lạc.<br>Hy vọng tìm lại.</h1><p>Đăng tin mất đồ, kết nối với người nhặt được và tìm kiếm bằng hình ảnh. FindBack giúp việc hoàn trả đồ vật đơn giản và an toàn hơn.</p><div class="actions">${link('/posts', 'Tìm đồ ngay', 'btn primary')}${link('/new', 'Đăng tin thất lạc', 'secondary')}</div></div><div class="hero-visual">${[
        ['＋', '1. Đăng tin', 'Ảnh, khu vực và thời gian'],
        ['⌕', '2. Tìm đối ứng', 'Gợi ý bằng trí tuệ nhân tạo'],
        ['✓', '3. Nhận lại đồ', 'Xác minh và bàn giao hai phía'],
    ]
        .map(
            ([a, b, c]) =>
                `<div class="hero-line"><div class="hero-icon">${a}</div><div><strong>${b}</strong><small>${c}</small></div></div>`
        )
        .join(
            ''
        )}</div></section><div class="section-head"><h2>Tin mới nhất</h2>${link('/posts', 'Xem tất cả →')}</div>${cards(await get('/posts?limit=6'))}<div class="notice">Không công khai giấy tờ hoặc dấu hiệu bí mật. Hãy hẹn bàn giao ở nơi công cộng. AI chỉ hỗ trợ tìm kiếm, không chứng minh quyền sở hữu.</div>`;
}
