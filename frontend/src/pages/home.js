import { link } from '../components/ui.js';
import { cards } from '../components/post-card.js';
import { get } from '../services/api.js';

export async function home() {
    const posts = await get('/posts?limit=6');
    return `<section class="guest-hero">
        <div class="guest-intro">
            <p class="guest-eyebrow">CỘNG ĐỒNG TÌM ĐỒ THẤT LẠC</p>
            <h1>Đồ thất lạc.<br><span>Hy vọng</span> tìm lại.</h1>
            <p>FindBack kết nối người mất đồ với người nhặt được. Tìm kiếm thông minh bằng hình ảnh, xác định khu vực và hỗ trợ bàn giao an toàn.</p>
            <div class="guest-benefits"><span>✓ Kết nối cộng đồng</span><span>✓ Tìm kiếm thông minh</span><span>✓ Bàn giao hai phía</span></div>
        </div>
        <img class="guest-illustration" src="/images/findback-journey.svg" alt="Minh họa bản đồ và tìm đồ vật bằng hình ảnh" width="640" height="390">
    </section>
    <div class="section-head"><div><h2>Tin mới nhất</h2><p class="guest-subtitle">Đồ thất lạc và đồ nhặt được vừa cập nhật</p></div>${link('/posts', 'Xem tất cả →')}</div>
    ${cards(posts)}
    <div class="notice">Không công khai giấy tờ hoặc dấu hiệu bí mật. Hãy hẹn bàn giao ở nơi công cộng. AI chỉ hỗ trợ tìm kiếm, không chứng minh quyền sở hữu.</div>`;
}
