import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { init, transaction, id, now, close } from '../backend/src/database/connection.mjs';
import { passwordHash } from '../backend/src/middlewares/security.mjs';
import { setLocation } from '../backend/src/modules/geolocation/geolocation.service.mjs';
import { VN_PROVINCES } from '../backend/src/database/vn-admin.mjs';

if (process.env.NODE_ENV === 'production') {
    throw Error('Do not run demo seed in production.');
}

const DEMO_USERS = [
    {
        email: 'tranminhthu@findback.demo',
        name: 'Trần Minh Thư',
        username: 'tranminhthu',
        phone: '0976312504',
        province: 'Thành phố Hà Nội',
        ward: 'Phường Cầu Giấy',
        avatar: '/avatars/avatar-02.svg',
        bio: 'Sinh viên năm cuối tại Cầu Giấy. Thường xuyên hỗ trợ chia sẻ tin nhặt được quanh khu vực Xuân Thủy – ĐH Quốc Gia.',
    },
    {
        email: 'chi@findback.test',
        name: 'Phương Chi',
        username: 'phuongchi',
        phone: '0984112233',
        province: 'Thành phố Hà Nội',
        ward: 'Phường Dịch Vọng',
        avatar: '/avatars/avatar-05.svg',
        bio: 'Nhân viên văn phòng làm việc quanh khu vực Duy Tân – Xuân Thủy. Mong hỗ trợ mọi người tìm lại đồ thất lạc nhanh nhất.',
    },
    {
        email: 'lehoangnam@findback.demo',
        name: 'Lê Hoàng Nam',
        username: 'lehoangnam',
        phone: '0932889145',
        province: 'Thành phố Hà Nội',
        ward: 'Phường Bạch Mai',
        avatar: '/avatars/avatar-08.svg',
        bio: 'Thành viên tích cực khu vực Bách Khoa – Hai Bà Trưng, đã hỗ trợ hoàn trả nhiều món đồ thất lạc thành công.',
    },
    {
        email: 'phamducmanh@findback.demo',
        name: 'Phạm Đức Mạnh',
        username: 'phamducmanh',
        phone: '0915662309',
        province: 'Thành phố Hà Nội',
        ward: 'Phường Thanh Xuân',
        avatar: '/avatars/avatar-11.svg',
        bio: 'Sinh viên ĐH Bách Khoa Hà Nội, hay di chuyển tuyến Ngã Tư Sở – Giải Phóng.',
    },
    {
        email: 'nguyenvanan@findback.demo',
        name: 'Nguyễn Văn An',
        username: 'nguyenvanan',
        phone: '0908421892',
        province: 'Thành phố Hồ Chí Minh',
        ward: 'Phường Sài Gòn',
        avatar: '/avatars/avatar-03.svg',
        bio: 'Làm việc tại Quận 1, thường hỗ trợ tìm giấy tờ và ví rơi quanh trung tâm.',
    },
    {
        email: 'dangthaovy@findback.demo',
        name: 'Đặng Thảo Vy',
        username: 'dangthaovy',
        phone: '0909556677',
        province: 'Thành phố Hồ Chí Minh',
        ward: 'Phường Bến Thành',
        avatar: '/avatars/avatar-06.svg',
        bio: 'Yêu thú cưng và tích cực chia sẻ tin tìm bé lạc tại TP. Hồ Chí Minh.',
    },
    {
        email: 'hoangminhquan@findback.demo',
        name: 'Hoàng Minh Quân',
        username: 'hoangminhquan',
        phone: '0912340987',
        province: 'Thành phố Đà Nẵng',
        ward: 'Phường Hải Châu',
        avatar: '/avatars/avatar-09.svg',
        bio: 'Tình nguyện viên cộng đồng FindBack tại khu vực sông Hàn – Hải Châu.',
    },
    {
        email: 'buitrananh@findback.demo',
        name: 'Bùi Trâm Anh',
        username: 'buitramanh',
        phone: '0978223344',
        province: 'Thành phố Hồ Chí Minh',
        ward: 'Phường Bình Thạnh',
        avatar: '/avatars/avatar-12.svg',
        bio: 'Cư dân khu vực Hàng Xanh – Bình Thạnh, sẵn sàng giữ hộ đồ nhặt được.',
    },
    {
        email: 'vudinhkhoa@findback.demo',
        name: 'Vũ Đình Khoa',
        username: 'vudinhkhoa',
        phone: '0965778899',
        province: 'Thành phố Hải Phòng',
        ward: 'Phường Hồng Bàng',
        avatar: '/avatars/avatar-14.svg',
        bio: 'Kỹ sư phần mềm tại Hải Phòng, luôn ưu tiên bàn giao tại nơi công cộng.',
    },
    {
        email: 'ngothikimngan@findback.demo',
        name: 'Ngô Thị Kim Ngân',
        username: 'ngokimngan',
        phone: '0938112299',
        province: 'Thành phố Cần Thơ',
        ward: 'Phường Ninh Kiều',
        avatar: '/avatars/avatar-17.svg',
        bio: 'Sinh viên ĐH Cần Thơ, hay nhặt được thẻ xe và giáo trình ở khu giảng đường.',
    },
    {
        email: 'tranquocbao@findback.demo',
        name: 'Trần Quốc Bảo',
        username: 'tranquocbao',
        phone: '0944556611',
        province: 'Thành phố Huế',
        ward: 'Phường Thuận Hóa',
        avatar: '/avatars/avatar-19.svg',
        bio: 'Hướng dẫn viên du lịch tại Huế, thường xuyên hỗ trợ khách tìm lại hành lý thất lạc.',
    },
    {
        email: 'phanthimyduyen@findback.demo',
        name: 'Phan Thị Mỹ Duyên',
        username: 'phanmyduyen',
        phone: '0918990011',
        province: 'Tỉnh Khánh Hòa',
        ward: 'Phường Nha Trang',
        avatar: '/avatars/avatar-21.svg',
        bio: 'Thường xuyên chạy bộ tuyến đường biển Trần Phú – Nha Trang.',
    },
    {
        email: 'dohoanglong@findback.demo',
        name: 'Đỗ Hoàng Long',
        username: 'dohoanglong',
        phone: '0987650123',
        province: 'Thành phố Hà Nội',
        ward: 'Phường Hoàn Kiếm',
        avatar: '/avatars/avatar-24.svg',
        bio: 'Làm việc quanh khu vực Hồ Gươm, hay nhặt được tai nghe và chìa khóa.',
    },
    {
        email: 'luuthanhha@findback.demo',
        name: 'Lưu Thanh Hà',
        username: 'luuthanhha',
        phone: '0903445588',
        province: 'Thành phố Hồ Chí Minh',
        ward: 'Phường Phú Nhuận',
        avatar: '/avatars/avatar-27.svg',
        bio: 'Chủ tiệm cà phê nhỏ tại Phú Nhuận, nhận giữ đồ khách để quên.',
    },
];

const PROVINCE_COORDS = {
    'Thành phố Hà Nội': { lat: 21.0285, lng: 105.8542 },
    'Thành phố Hồ Chí Minh': { lat: 10.7769, lng: 106.7009 },
    'Thành phố Đà Nẵng': { lat: 16.0544, lng: 108.2022 },
    'Thành phố Hải Phòng': { lat: 20.8449, lng: 106.6881 },
    'Thành phố Cần Thơ': { lat: 10.0452, lng: 105.7469 },
    'Thành phố Huế': { lat: 16.4637, lng: 107.5909 },
    'Tỉnh Khánh Hòa': { lat: 12.2388, lng: 109.1967 },
    'Tỉnh Nghệ An': { lat: 18.6796, lng: 105.6813 },
};

const DIVERSE_ITEMS = [
    // Ví & Giấy tờ
    {
        type: 'LOST',
        category: 'Ví & Giấy tờ',
        title: 'Ví da bò màu đen & CCCD mang tên Phạm Minh Đức',
        description: 'Rơi ví da gập đôi màu đen trên tuyến xe buýt số 32 đoạn Cầu Giấy đi Nhổn. Bên trong có CCCD, thẻ sinh viên ĐH Công Nghiệp và thẻ BHYT.',
        detail: 'Trạm xe buýt ĐH Công Nghiệp Hà Nội',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Ví & Giấy tờ',
        title: 'Nhặt được hộ chiếu bìa xanh tím than gần sân bay Tân Sơn Nhất',
        description: 'Nhặt được một cuốn hộ chiếu Việt Nam bọc nhựa trong suốt tại khu vực sảnh đón ga quốc nội. Đang gửi giữ cẩn thận tại quầy lễ tân.',
        detail: 'Cổng ga đến quốc nội Tân Sơn Nhất',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Ví & Giấy tờ',
        title: 'Thẻ căn cước & bằng lái xe máy hạng A1 bọc nhựa dẻo',
        description: 'Làm rơi bộ giấy tờ gồm CCCD và GPLX A1 trong túi zip nhỏ khi đi mua đồ tại siêu thị WinMart. Rất cần để làm thủ tục thi tốt nghiệp.',
        detail: 'Khu vực gửi xe WinMart Xuân Thủy',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Ví & Giấy tờ',
        title: 'Nhặt được ví cầm tay nữ màu pastel hồng tại công viên Thống Nhất',
        description: 'Ví khóa kéo màu hồng phấn, bên trong có 2 thẻ ATM Techcombank, thẻ thư viện và một ít tiền lẻ. Liên hệ mô tả tên trên thẻ để nhận lại.',
        detail: 'Ghế đá cổng Trần Nhân Tông, công viên Thống Nhất',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Ví & Giấy tờ',
        title: 'Tập hồ sơ xin việc kèm bằng tốt nghiệp bản photo công chứng',
        description: 'Để quên bìa sơ mi nhựa màu xanh dương tại quán photocopy gần cổng trường ĐH Kinh tế Quốc dân. Bên ngoài có dán nhãn tên viết tay.',
        detail: 'Ngõ Tự Do, đường Trần Đại Nghĩa',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Ví & Giấy tờ',
        title: 'Nhặt được thẻ ngân hàng Vietcombank & thẻ gửi xe chung cư',
        description: 'Thấy rơi gần cây ATM trên đường Nguyễn Văn Linh. Chủ nhân nhắn mình 4 số cuối thẻ để đối chiếu và nhận lại trực tiếp.',
        detail: 'Cây ATM Nguyễn Văn Linh, Hải Châu',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Ví & Giấy tờ',
        title: 'Ví ngắn nam thương hiệu Pedro màu nâu sẫm',
        description: 'Rơi ví khi di chuyển từ phố đi bộ Bạch Đằng về cầu Rồng. Trong ví có giấy đăng ký xe máy biển 43-D1 và thẻ bảo hiểm.',
        detail: 'Đoạn đường Bạch Đằng gần cầu Rồng',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Ví & Giấy tờ',
        title: 'Nhặt được thẻ sinh viên ĐH Bách Khoa & thẻ thư viện Tạ Quang Bửu',
        description: 'Nhặt được tại tầng 2 nhà ăn Bách Khoa lúc 12h30. Đã cất giữ cẩn thận, bạn nào bị rơi nhắn mình nhé.',
        detail: 'Khu vực nhà ăn ĐH Bách Khoa',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Ví & Giấy tờ',
        title: 'Sổ đăng kiểm & bảo hiểm xe ô tô trong bao da đen',
        description: 'Rơi bao da đựng giấy tờ xe tại bãi đỗ xe AEON Mall. Xin hậu tạ chu đáo cho ai nhặt được.',
        detail: 'Bãi đỗ xe ngoài trời AEON Mall',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Ví & Giấy tờ',
        title: 'Nhặt được cardholder da màu rêu đựng 3 thẻ từ thang máy',
        description: 'Bao thẻ da mỏng màu xanh rêu, bên trong có thẻ cư dân Vinhomes và thẻ thành viên California Fitness.',
        detail: 'Sảnh lễ tân tòa nhà văn phòng Duy Tân',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Ví & Giấy tờ',
        title: 'Thẻ công chức & giấy phép lái xe ô tô B2',
        description: 'Thất lạc kẹp giấy tờ màu đen khi đi uống cà phê sáng tại khu vực hồ Con Rùa.',
        detail: 'Quanh vòng xoay Hồ Con Rùa',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Ví & Giấy tờ',
        title: 'Nhặt được ví vải canvas họa tiết kẻ sọc tại bến xe buýt',
        description: 'Ví vải nhỏ có khóa kéo, bên trong chứa thẻ học sinh THPT và vé xe buýt tháng.',
        detail: 'Nhà chờ xe buýt đường Láng',
        reward: false,
    },

    // Điện thoại & Laptop
    {
        type: 'LOST',
        category: 'Điện thoại & Laptop',
        title: 'Điện thoại Samsung Galaxy S24 Ultra màu xám titan ốp trong',
        description: 'Để quên điện thoại trên bàn tại Highlands Coffee lúc 20h tối. Màn hình khóa có hình chú mèo mướp, mặt lưng dán sticker nhỏ.',
        detail: 'Highlands Coffee tầng 1 phố Phan Xích Long',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Điện thoại & Laptop',
        title: 'Nhặt được máy đọc sách Kindle Paperwhite bao da xanh navy',
        description: 'Tìm thấy máy đọc sách bị để quên trên ghế tàu điện trên cao Cát Linh – Hà Đông. Máy vẫn còn pin nhưng đặt mã khóa.',
        detail: 'Ga tàu điện Láng',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Điện thoại & Laptop',
        title: 'Tai nghe Sony WF-1000XM5 hộp sạc đen nhám',
        description: 'Rơi hộp sạc tai nghe Sony màu đen nhám từ túi áo khoác khi đi dạo quanh bờ hồ Hoàn Kiếm tối thứ Bảy.',
        detail: 'Khu vực tượng đài Lý Thái Tổ',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Điện thoại & Laptop',
        title: 'Nhặt được đồng hồ thông minh Garmin Forerunner dây cam',
        description: 'Nhặt được tại đường chạy bộ quanh hồ Tây đoạn gần phủ Tây Hồ lúc 6h sáng. Ai là chủ nhân nhắn mình check mặt đồng hồ nhé.',
        detail: 'Đường ven hồ Tây, Quảng An',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Điện thoại & Laptop',
        title: 'Laptop Lenovo ThinkPad X1 Carbon trong túi chống sốc xám',
        description: 'Bỏ quên túi chống sốc đựng ThinkPad 14 inch trên xe taxi công nghệ chuyến từ quận 3 về quận 7. Rất nhiều dữ liệu công việc quan trọng!',
        detail: 'Đoạn đường Nguyễn Thị Thập, Quận 7',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Điện thoại & Laptop',
        title: 'Nhặt được Apple Pencil thế hệ 2 khắc tên viết tắt',
        description: 'Thấy rơi dưới gầm bàn khu vực học nhóm tầng 3 thư viện. Bút còn nguyên vẹn, đầu ngòi mới.',
        detail: 'Thư viện trung tâm ĐH Quốc Gia',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Điện thoại & Laptop',
        title: 'Máy ảnh Fujifilm X-T30 II kèm ống kính kit 18-55mm',
        description: 'Để quên túi máy ảnh nhỏ màu đen tại ghế đá công viên bờ biển Mỹ Khê lúc hoàng hôn. Xin hậu tạ hậu hĩnh cho người nhặt được.',
        detail: 'Bãi biển Mỹ Khê đoạn công viên Biển Đông',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Điện thoại & Laptop',
        title: 'Nhặt được sạc dự phòng Anker MagGo trắng kèm cáp Type-C',
        description: 'Nhặt được tại quán trà chanh khu vực ngã tư Sở. Pin vẫn đầy 4 vạch đèn.',
        detail: 'Khu vực Royal City – Ngã Tư Sở',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Điện thoại & Laptop',
        title: 'iPad Gen 10 màu bạc kèm bàn phím rời Logitech',
        description: 'Quên trên bàn tại không gian làm việc chung Co-working space đường Trần Hưng Đạo chiều qua.',
        detail: 'Tòa nhà Co-working đường Trần Hưng Đạo',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Điện thoại & Laptop',
        title: 'Nhặt được ổ cứng di động SSD Samsung T7 màu xanh dương',
        description: 'Nhặt được tại sảnh thang máy tòa nhà văn phòng. Ổ cứng còn nguyên bao silicon bảo vệ.',
        detail: 'Sảnh thang máy tòa nhà Keangnam',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Điện thoại & Laptop',
        title: 'iPhone 14 Pro màu tím đậm bị nứt nhẹ kính cường lực góc trên',
        description: 'Rơi khi chạy xe qua đoạn giao lộ Hàng Xanh, máy đang bật chế độ mất và có số liên hệ trên màn hình.',
        detail: 'Ngã tư Hàng Xanh, Bình Thạnh',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Điện thoại & Laptop',
        title: 'Nhặt được chuột không dây Logitech MX Master 3S màu xám',
        description: 'Tìm thấy nằm cạnh ổ cắm bàn ngoài trời tại quán The Coffee House.',
        detail: 'The Coffee House đường Lê Lợi',
        reward: false,
    },

    // Thú cưng
    {
        type: 'LOST',
        category: 'Thú cưng',
        title: 'Tìm chó Corgi chân ngắn lông vàng trắng đi lạc tên Bơ',
        description: 'Bé Corgi đực 2 tuổi, rất thân thiện, đeo vòng cổ màu đỏ có chuông nhỏ. Bé chạy ra khỏi cổng lúc 19h tối và chưa tìm thấy.',
        detail: 'Khu đô thị Sala, Thủ Đức',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Thú cưng',
        title: 'Nhặt được mèo Anh lông ngắn màu xám xanh trước cổng chung cư',
        description: 'Bé mèo khá ngoan, béo tròn, không đeo vòng cổ, có vẻ lạc nhà từ tối qua. Hiện mình đang cho bé ăn tạm và giữ trong phòng sạch sẽ.',
        detail: 'Chung cư Times City, Minh Khai',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Thú cưng',
        title: 'Lạc bé chó Poodle nâu đỏ nặng khoảng 4kg đeo nơ xanh',
        description: 'Bé bị hoảng tiếng pháo nhỏ nên chạy lạc khỏi công viên Gia Định. Gia đình rất lo lắng vì bé cần uống thuốc dị ứng hàng ngày.',
        detail: 'Công viên Gia Định, Phú Nhuận',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Thú cưng',
        title: 'Tìm chủ cho bé mèo tam thể nhỏ quấn người tại ngõ Huế',
        description: 'Bé mèo cái khoảng 6 tháng tuổi, lông sạch thơm, biết đi vệ sinh đúng chỗ nên chắc chắn là mèo nhà đi lạc.',
        detail: 'Phố Huế gần chợ Hôm',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Thú cưng',
        title: 'Vẹt Cockatiel má cam đầu vàng bay lạc khỏi ban công',
        description: 'Bé vẹt dạn người, hay huýt sáo giai điệu ngắn, trên chân có đeo vòng định danh bằng kim loại nhỏ.',
        detail: 'Khu dân cư Nam Long, Ninh Kiều',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Thú cưng',
        title: 'Nhặt được bé chó Phốc sóc trắng nhỏ đi lang thang đường Lê Duẩn',
        description: 'Bé lông trắng muốt mới cắt tỉa kiểu gấu bông, đeo dây yếm màu xanh da trời nhưng bị tuột dây dắt.',
        detail: 'Đường Lê Duẩn gần công viên 29/3',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Thú cưng',
        title: 'Mèo mướp xám sọc đen tên Mun bị tuột khỏi giỏ vận chuyển',
        description: 'Bé rất nhát người lạ, tai trái có vết sẹo nhỏ. Ai thấy bé lẩn quanh khu vực ngõ trọ báo giúp mình với.',
        detail: 'Ngõ 68 Cầu Giấy',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Thú cưng',
        title: 'Nhặt được chó Shiba Inu màu vàng kem trước quán tạp hóa',
        description: 'Bé đeo vòng cổ da nâu có bảng tên nhưng bị mờ chữ. Hiện bé rất khỏe mạnh, đang được chăm tại nhà.',
        detail: 'Đường Lạch Tray, Hải Phòng',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Thú cưng',
        title: 'Tìm bé mèo Ragdoll mắt xanh mũi hồng đi lạc ở Thảo Điền',
        description: 'Lông dài trắng kem, đuôi xù màu nâu socola, rất hiền. Gia đình xin hậu tạ cho ai giữ hộ hoặc báo tin chính xác.',
        detail: 'Đường Xuân Thủy, Thảo Điền',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Thú cưng',
        title: 'Giữ hộ bé chó Poodle trắng bị lạc tại đường Trần Phú',
        description: 'Bé chạy vào sảnh khách sạn lúc trời mưa, lông hơi ướt đã được lau khô và cho ăn.',
        detail: 'Đường Trần Phú, Nha Trang',
        reward: false,
    },

    // Chìa khóa
    {
        type: 'FOUND',
        category: 'Chìa khóa',
        title: 'Nhặt được chìa khóa Smartkey Honda Vision kèm móc gỗ khắc tên',
        description: 'Nhặt được ngay gần cửa hàng Circle K đường Chùa Láng. Chìa có bao silicon màu đen và 1 chìa khóa nhà gắn kèm.',
        detail: 'Trước Circle K Chùa Láng',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Chìa khóa',
        title: 'Chùm 4 chìa khóa nhà & thẻ từ thang máy màu xanh dương',
        description: 'Đánh rơi chùm chìa khóa gồm 2 chìa Việt Tiệp, 1 chìa cửa cuốn và thẻ từ tròn màu xanh trên đường đi bộ về nhà.',
        detail: 'Đoạn đường Nguyễn Trãi, Thanh Xuân',
        reward: false,
    },
    {
        type: 'FOUND',
        category: 'Chìa khóa',
        title: 'Nhặt được chìa khóa ô tô VinFast kèm móc da nâu',
        description: 'Tìm thấy trên vỉa hè gần khu vực gửi xe phố đi bộ. Chủ xe liên hệ bấm thử khóa hoặc mô tả chi tiết móc da để nhận lại.',
        detail: 'Vỉa hè đường Đinh Tiên Hoàng',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Chìa khóa',
        title: 'Chìa khóa xe máy Vespa Sprint có thẻ mã code nhựa đen',
        description: 'Rơi chìa khóa màu nâu kèm móc khóa hình mũ bảo hiểm nhỏ quanh khu vực chợ Bến Thành.',
        detail: 'Cổng Tây chợ Bến Thành',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Chìa khóa',
        title: 'Nhặt được chìa khóa xe ô tô Mazda tại bãi xe siêu thị Lotte',
        description: 'Thấy rơi cạnh cột B2 tầng hầm gửi xe Lotte Mart. Đã gửi lại bảo vệ và đăng tin để chủ xe dễ tìm.',
        detail: 'Hầm B2 Lotte Mart',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Chìa khóa',
        title: 'Mất chùm chìa khóa phòng trọ gắn móc hình quả bơ len',
        description: 'Chùm chìa có 3 chìa khóa đồng và 1 móc len handmade hình quả bơ nhỏ. Rơi trên đoạn đường đi học sáng nay.',
        detail: 'Cổng ký túc xá ĐH Cần Thơ',
        reward: false,
    },
    {
        type: 'FOUND',
        category: 'Chìa khóa',
        title: 'Nhặt được chìa khóa xe Yamaha Grande kèm thẻ gửi xe số 42',
        description: 'Nhặt được tại sân bóng đá mini khu vực Mỹ Đình tối qua.',
        detail: 'Sân bóng Mỹ Đình 2',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Chìa khóa',
        title: 'Thất lạc chìa khóa cửa thông minh dạng thẻ từ màu đen',
        description: 'Thẻ từ chữ nhật đen có in mã số nhỏ ở góc dưới, rơi khi đi tập gym.',
        detail: 'Phòng tập đường Phan Đăng Lưu',
        reward: false,
    },
    {
        type: 'FOUND',
        category: 'Chìa khóa',
        title: 'Nhặt được móc khóa kim loại kèm 2 chìa khóa tủ locker',
        description: 'Nhặt tại khu vực ghế chờ hồ bơi Lan Anh sáng nay.',
        detail: 'Hồ bơi đường Cách Mạng Tháng Tám',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Chìa khóa',
        title: 'Rơi chìa khóa xe Kia Seltos trên cầu Rồng',
        description: 'Rút điện thoại chụp ảnh trên cầu nên bị rơi chìa khóa khỏi túi quần lúc 21h.',
        detail: 'Lối đi bộ cầu Rồng',
        reward: true,
    },

    // Balo & Túi xách
    {
        type: 'LOST',
        category: 'Balo & Túi xách',
        title: 'Balo laptop The North Face màu đen chứa sách giáo trình & áo khoác',
        description: 'Để quên balo ở bến xe Miền Đông mới khi lên xe buýt. Bên trong có vở ghi chép, hộp bút và áo gió màu ghi.',
        detail: 'Nhà chờ bến xe Miền Đông mới',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Balo & Túi xách',
        title: 'Nhặt được túi tote vải trắng in chữ tối giản tại quán cà phê',
        description: 'Túi vải canvas để quên dưới chân bàn góc cửa sổ. Bên trong có ô dù gấp, bình nước và một cuốn tiểu thuyết.',
        detail: 'Quán cà phê đường Nguyễn Thị Minh Khai',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Balo & Túi xách',
        title: 'Túi đeo chéo Uniqlo màu be đựng kính râm và chìa khóa',
        description: 'Bị rơi khi ngồi sau xe máy bạn từ cầu Sài Gòn về Thảo Điền. Túi dạng bán nguyệt vải dù màu kem.',
        detail: 'Đoạn đường Song Hành Xa lộ Hà Nội',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Balo & Túi xách',
        title: 'Nhặt được vali kéo size 20 màu xanh rêu tại ga tàu hỏa',
        description: 'Vali có dán tem hành lý nhưng bị rách tên, nằm ở khu vực ghế chờ tàu SE. Đã bàn giao phòng trực ga.',
        detail: 'Phòng chờ ga Huế',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Balo & Túi xách',
        title: 'Túi đựng vợt cầu lông Yonex màu đen viền đỏ 2 ngăn',
        description: 'Quên túi vợt tại sân cầu lông tối thứ Tư. Bên trong có 2 cây vợt Astrox, ống cầu và đôi giày thể thao.',
        detail: 'Sân cầu lông đường Lê Trọng Tấn',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Balo & Túi xách',
        title: 'Nhặt được túi xách da nữ màu nâu bò thương hiệu Charles & Keith',
        description: 'Thấy bỏ quên trong nhà vệ sinh nữ tầng 2 TTTM Vincom. Bên trong còn son, gương nhỏ và kẹp tóc.',
        detail: 'Vincom Center Phạm Ngọc Thạch',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Balo & Túi xách',
        title: 'Balo Herschel màu xanh navy nắp gập dây da nâu',
        description: 'Thất lạc balo trong lúc di chuyển giữa 2 giảng đường A2 và B1. Rất mong tìm lại cuốn sổ luận văn bên trong.',
        detail: 'Sân trường ĐH Kinh tế Quốc dân',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Balo & Túi xách',
        title: 'Nhặt được túi thể thao Adidas nhỏ màu xám ở phòng tập gym',
        description: 'Túi trống nhỏ bỏ quên ở tủ đồ số 18, bên trong có khăn tập, găng tay và bình shaker.',
        detail: 'Phòng tập đường Tô Hiệu',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Balo & Túi xách',
        title: 'Cặp da công sở màu đen chứa tài liệu hợp đồng',
        description: 'Để quên ở cốp xe taxi khi xuống trước cổng tòa nhà văn phòng buổi sáng.',
        detail: 'Đường Lê Duẩn, Quận 1',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Balo & Túi xách',
        title: 'Nhặt được túi máy tính bảng vải nỉ xám ở trạm xe buýt',
        description: 'Bên trong có sạc cáp và vài tài liệu in tiếng Anh.',
        detail: 'Trạm xe buýt đường 30/4',
        reward: false,
    },

    // Trang sức
    {
        type: 'LOST',
        category: 'Trang sức',
        title: 'Nhẫn bạc trơn khắc chữ ngày kỷ niệm mặt trong',
        description: 'Bị tuột khỏi tay khi rửa tay tại khu vực nhà hàng tầng 4. Kỷ vật rất có ý nghĩa tinh thần, xin hậu tạ cho ai tìm thấy.',
        detail: 'Nhà hàng tầng 4 TTTM Tràng Tiền Plaza',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Trang sức',
        title: 'Nhặt được đồng hồ cơ Seiko dây kim loại bạc tại quán ăn',
        description: 'Đồng hồ mặt xanh dương đậm để quên trên bàn cạnh bồn rửa tay. Chủ nhân nhắn mình mã seri mặt sau hoặc size dây nhé.',
        detail: 'Quán bún chả đường Hàng Mành',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Trang sức',
        title: 'Vòng tay Pandora bạc có 3 hạt charm hình trái tim và ngôi sao',
        description: 'Đứt khóa cài vòng tay khi đi dạo phố cổ Hội An / Đà Nẵng tối qua. Ai nhặt được cho mình xin chuộc lại.',
        detail: 'Đoạn đường Trần Phú, Hải Châu',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Trang sức',
        title: 'Nhặt được dây chuyền mảnh mặt cỏ bốn lá tại bãi cỏ công viên',
        description: 'Dây chuyền màu vàng hồng rơi gần khu vực chụp ảnh kỷ yếu buổi chiều.',
        detail: 'Công viên Hoàng Văn Thụ',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Trang sức',
        title: 'Khuyên tai vàng trắng đính đá nhỏ một bên',
        description: 'Rơi mất một chiếc khuyên tai dạng nụ khi thay đồ tại phòng thử đồ cửa hàng thời trang.',
        detail: 'Cửa hàng phố Chùa Bộc',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Trang sức',
        title: 'Nhặt được đồng hồ Casio Edifice mặt đen dây da nâu',
        description: 'Tìm thấy nằm trong giỏ xe đạp công cộng tại trạm thuê xe gần bến Bạch Đằng.',
        detail: 'Trạm xe đạp công cộng Bến Bạch Đằng',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Trang sức',
        title: 'Lắc tay bạc nữ gắn chuông nhỏ cho bé gái 5 tuổi',
        description: 'Bé làm rơi khi chơi khu cầu trượt ngoài trời buổi chiều.',
        detail: 'Khu vui chơi công viên Cầu Giấy',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Trang sức',
        title: 'Nhặt được nhẫn kim loại màu vàng hồng ở phòng thay đồ hồ bơi',
        description: 'Nhẫn trơn bản nhỏ nằm trên kệ gỗ cạnh gương soi.',
        detail: 'Bể bơi bốn mùa quận Hai Bà Trưng',
        reward: false,
    },

    // Khác
    {
        type: 'LOST',
        category: 'Khác',
        title: 'Mũ bảo hiểm 3/4 KYT màu đen nhám gắn kính râm',
        description: 'Mũ để trên yên xe bị lấy nhầm hoặc rơi tại bãi gửi xe rạp chiếu phim tối qua. Bên hông mũ có dán tem phản quang nhỏ.',
        detail: 'Bãi xe CGV Vincom Nguyễn Chí Thanh',
        reward: false,
    },
    {
        type: 'FOUND',
        category: 'Khác',
        title: 'Nhặt được máy tính cầm tay Casio fx-580VNX nắp trượt hồng',
        description: 'Nhặt được trong phòng thi C2-304 sau giờ kiểm tra Giải tích. Mặt sau máy có dán sticker con mèo.',
        detail: 'Giảng đường C2 ĐH Bách Khoa',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Khác',
        title: 'Kính cận gọng kim loại mảnh Ray-Ban đựng trong hộp da đen',
        description: 'Quên hộp kính trên bàn khi rời quán bún bò trưa nay. Độ cận khá cao nên rất khó nhìn đường nếu không có kính.',
        detail: 'Quán ăn đường Trần Quốc Hoàn',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Khác',
        title: 'Nhặt được bình giữ nhiệt Stanley 900ml màu xanh matcha',
        description: 'Bình có tay cầm và ống hút, bỏ quên trên băng ghế sân tennis lúc sáng sớm.',
        detail: 'Sân tennis khu đô thị Phú Mỹ Hưng',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Khác',
        title: 'Đàn Ukulele gỗ màu nâu sáng đựng trong bao vải đen',
        description: 'Quên bao đàn tại ghế đá khu vực hồ bán nguyệt tối chủ nhật sau buổi giao lưu âm nhạc.',
        detail: 'Hồ Bán Nguyệt, Quận 7',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Khác',
        title: 'Nhặt được áo khoác denim xanh nhạt bỏ quên ở rạp chiếu phim',
        description: 'Áo size M của thương hiệu Uniqlo để quên trên ghế H12 suất chiếu tối. Trong túi áo có vé gửi xe.',
        detail: 'Rạp Lotte Cinema Cộng Hòa',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Khác',
        title: 'Thẻ nhớ SD SanDisk Extreme Pro 128GB trong hộp nhựa trong',
        description: 'Rơi hộp thẻ nhớ chứa toàn bộ ảnh sự kiện tốt nghiệp khi thu dọn đồ tại sân trường.',
        detail: 'Sân khấu ngoài trời ĐH Ngoại Thương',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Khác',
        title: 'Nhặt được ô dù gấp gọn tự động màu xanh than cán gỗ',
        description: 'Bỏ quên tại giá để ô trước cửa hiệu sách Nhã Nam buổi chiều mưa.',
        detail: 'Hiệu sách phố Đinh Lễ',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Khác',
        title: 'Đôi giày chạy bộ Nike Pegasus 40 màu trắng xanh trong túi rút',
        description: 'Rơi túi rút đựng giày khi buộc sau yên xe máy đi qua đường Láng.',
        detail: 'Đoạn cầu Cót – đường Láng',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Khác',
        title: 'Nhặt được cuốn sổ tay bìa da nâu kèm bút máy Lamy Safari',
        description: 'Sổ ghi chép kế hoạch dự án để quên ở bàn góc quán trà sữa đường Sư Vạn Hạnh.',
        detail: 'Đường Sư Vạn Hạnh, Quận 10',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Khác',
        title: 'Gậy leo núi gấp gọn hợp kim nhôm màu đỏ cam',
        description: 'Để quên cặp gậy trekking tại điểm dừng chân bán nước gần đỉnh Sơn Trà.',
        detail: 'Điểm dừng chân bán đảo Sơn Trà',
        reward: false,
    },
    {
        type: 'FOUND',
        category: 'Khác',
        title: 'Nhặt được bộ sạc laptop MacBook 67W chính hãng kèm dây MagSafe',
        description: 'Quên trên ổ cắm bàn học nhóm tầng 1 thư viện khu phố.',
        detail: 'Không gian học tập đường Tạ Quang Bửu',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Khác',
        title: 'Mũ lưỡi trai Adidas màu trắng & kính bơi Speedo trong túi lưới',
        description: 'Quên túi lưới đồ bơi tại ghế chờ bể bơi bốn mùa chiều qua.',
        detail: 'Bể bơi khu Liên hợp Thể thao',
        reward: false,
    },
    {
        type: 'FOUND',
        category: 'Khác',
        title: 'Nhặt được hộp cơm giữ nhiệt Lock&Lock 3 tầng màu xám',
        description: 'Túi đựng hộp cơm bỏ quên ở giỏ xe buýt tuyến 08 sáng nay.',
        detail: 'Trạm trung chuyển Bến Thành',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Khác',
        title: 'Chân máy ảnh mini Ulanzi MT-44 màu đen',
        description: 'Rơi khỏi ngăn hông balo khi quay vlog dọc đường đi bộ Nguyễn Huệ.',
        detail: 'Phố đi bộ Nguyễn Huệ',
        reward: false,
    },
    {
        type: 'FOUND',
        category: 'Khác',
        title: 'Nhặt được vợt Pickleball mặt carbon viền xanh lá',
        description: 'Tìm thấy nằm cạnh hàng rào sân số 3 sau ca đánh tối.',
        detail: 'Cụm sân Pickleball Thảo Điền',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Khác',
        title: 'Áo dài cách tân màu trắng kem đóng gói trong túi giấy cửa hàng',
        description: 'Bị bỏ quên trên giỏ xe GrabBike lúc trả khách tại ngã tư Phan Chu Trinh.',
        detail: 'Ngã tư Phan Chu Trinh – Lý Thường Kiệt',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Khác',
        title: 'Nhặt được bộ cờ vua gỗ gấp gọn kích thước du lịch',
        description: 'Quên trên bãi cỏ khu dã ngoại công viên Yên Sở chiều chủ nhật.',
        detail: 'Công viên Yên Sở, Hoàng Mai',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Điện thoại & Laptop',
        title: 'Bút cảm ứng Samsung S-Pen màu đen rơi gần giảng đường D3',
        description: 'Rút máy tính bảng ra khỏi cặp thì bị rơi mất cây bút S-Pen, ai nhặt được cho mình xin lại nhé.',
        detail: 'Hành lang tầng 1 nhà D3',
        reward: false,
    },
    {
        type: 'FOUND',
        category: 'Ví & Giấy tờ',
        title: 'Nhặt được giấy chứng nhận đăng ký xe máy biển 29-E2',
        description: 'Nhặt được kẹp trong tấm nhựa cứng màu xanh dương trên vỉa hè đường Kim Mã.',
        detail: 'Vỉa hè Kim Mã gần Ngọc Khánh',
        reward: false,
    },
    {
        type: 'LOST',
        category: 'Balo & Túi xách',
        title: 'Túi đựng laptop da PU màu xanh rêu 15.6 inch',
        description: 'Rơi túi khi di chuyển qua hầm chui Kim Liên giờ cao điểm chiều.',
        detail: 'Hầm chui Kim Liên',
        reward: true,
    },
    {
        type: 'FOUND',
        category: 'Chìa khóa',
        title: 'Nhặt được chìa khóa xe ô tô Hyundai kèm móc khóa da đen',
        description: 'Thấy rơi gần quầy thanh toán trạm xăng Petrolimex.',
        detail: 'Cây xăng đường Giải Phóng',
        reward: false,
    },
];

function findCategory(cats, wantedName) {
    const exact = cats.find((c) => c.name === wantedName);
    if (exact) return exact;
    const lower = wantedName.toLowerCase();
    return (
        cats.find((c) => c.name.toLowerCase().includes(lower.split(' ')[0])) ||
        cats.find((c) => c.name.toLowerCase().includes('khác')) ||
        cats[0]
    );
}

function validWardFor(provinceName, preferredWard) {
    const prov = VN_PROVINCES.find((p) => p.name === provinceName);
    if (!prov || !prov.wards.length) return preferredWard || '';
    if (preferredWard && prov.wardSet.has(preferredWard)) return preferredWard;
    return prov.wards[0].name;
}

function slugifyFile(str, idx) {
    const clean = String(str || 'item')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[đĐ]/g, 'd')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 42);
    return `post-demo-${String(idx + 1).padStart(3, '0')}-${clean}.jpg`;
}

await init();

let mainUserFound = false;
let totalPostsAfter = 0;
let pendingImages = [];

await transaction(async (d) => {
    const cats = await d.all('SELECT * FROM categories WHERE active=1');
    const areas = await d.all('SELECT * FROM areas WHERE active=1');
    const demoPwHash = passwordHash('FindBack123!');
    const tsNow = now();

    // 1. Upsert all demo users cleanly
    const userMap = new Map();
    for (const du of DEMO_USERS) {
        const areaRow = areas.find((a) => a.name === du.province) || areas[0];
        const wardName = validWardFor(areaRow.name, du.ward);
        let row = await d.get('SELECT * FROM users WHERE LOWER(email)=?', du.email.toLowerCase());
        if (!row) {
            const byUname = await d.get(
                'SELECT * FROM users WHERE LOWER(username)=?',
                du.username.toLowerCase()
            );
            row = byUname || null;
        }
        if (!row) {
            const uid = id();
            const phoneTaken = await d.get('SELECT id FROM users WHERE phone=?', du.phone);
            const safePhone = phoneTaken ? null : du.phone;
            await d.run(
                'INSERT INTO users(id,email,password_hash,display_name,role,status,phone,phone_verified_at,has_password,username,address,province_id,ward,avatar_key,bio,profile_completed,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                uid,
                du.email.toLowerCase(),
                demoPwHash,
                du.name,
                'USER',
                'ACTIVE',
                safePhone,
                safePhone ? tsNow : null,
                1,
                du.username,
                areaRow.name,
                areaRow.id,
                wardName,
                du.avatar,
                du.bio,
                1,
                new Date(Date.now() - 90 * 86400000).toISOString(),
                tsNow
            );
            row = await d.get('SELECT * FROM users WHERE id=?', uid);
        } else {
            await d.run(
                'UPDATE users SET display_name=?,bio=COALESCE(NULLIF(bio,\'\'),?),province_id=COALESCE(province_id,?),ward=COALESCE(ward,?),avatar_key=COALESCE(avatar_key,?),address=COALESCE(address,?),profile_completed=1,updated_at=? WHERE id=?',
                du.name,
                du.bio,
                areaRow.id,
                wardName,
                du.avatar,
                areaRow.name,
                tsNow,
                row.id
            );
            if (!row.username) {
                const unameTaken = await d.get(
                    'SELECT id FROM users WHERE username=? AND id<>?',
                    du.username,
                    row.id
                );
                if (!unameTaken) {
                    await d.run('UPDATE users SET username=? WHERE id=?', du.username, row.id);
                }
            }
            row = await d.get('SELECT * FROM users WHERE id=?', row.id);
        }
        if (row.username) {
            await d.run(
                'INSERT INTO user_usernames(user_id,username) VALUES(?,?) ON CONFLICT(user_id) DO NOTHING',
                row.id,
                row.username
            );
        }
        await d.run(
            'INSERT INTO account_settings(user_id,verified_at,email_enabled) VALUES(?,?,1) ON CONFLICT(user_id) DO UPDATE SET verified_at=COALESCE(account_settings.verified_at,excluded.verified_at)',
            row.id,
            tsNow
        );
        userMap.set(du.username, row);
    }

    const thu = userMap.get('tranminhthu');
    const chi = userMap.get('phuongchi');
    const nam = userMap.get('lehoangnam');
    const manh = userMap.get('phamducmanh');

    // 2. Locate main user nguyenhuutruong205@gmail.com
    const mainUser = await d.get(
        'SELECT * FROM users WHERE LOWER(email)=?',
        'nguyenhuutruong205@gmail.com'
    );

    async function ensurePost({
        authorId,
        type,
        status,
        title,
        description,
        categoryName,
        provinceName,
        ward,
        locationDetail,
        hasReward,
        hoursAgo,
    }) {
        const existing = await d.get('SELECT * FROM posts WHERE title=?', title);
        if (existing) return existing;
        const catRow = findCategory(cats, categoryName);
        const areaRow = areas.find((a) => a.name === provinceName) || areas[0];
        const finalWard = validWardFor(areaRow.name, ward);
        const pid = id();
        const createdIso = new Date(Date.now() - hoursAgo * 3600000).toISOString();
        const eventIso = new Date(Date.now() - (hoursAgo + 2) * 3600000).toISOString();
        const viewCount = 15 + Math.floor(Math.random() * 180);
        await d.run(
            'INSERT INTO posts(id,author_id,type,status,title,description,category_id,area_id,event_at,ward,location_detail,has_reward,view_count,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
            pid,
            authorId,
            type,
            status,
            title,
            description,
            catRow.id,
            areaRow.id,
            eventIso,
            finalWard,
            locationDetail,
            hasReward ? 1 : 0,
            viewCount,
            createdIso,
            createdIso
        );
        const baseCoord = PROVINCE_COORDS[areaRow.name] || { lat: 21.0285, lng: 105.8542 };
        const jitterLat = baseCoord.lat + (Math.random() - 0.5) * 0.04;
        const jitterLng = baseCoord.lng + (Math.random() - 0.5) * 0.04;
        await setLocation(d, pid, { lat: jitterLat, lng: jitterLng, precision: 150 });
        return d.get('SELECT * FROM posts WHERE id=?', pid);
    }

    async function ensureCompletedHandover({
        foundPost,
        lostPost = null,
        finderId,
        claimantId,
        evidence,
        reviewerId,
        revieweeId,
        rating,
        comment,
        daysAgo,
    }) {
        if (!foundPost || finderId === claimantId) return null;
        let claim = await d.get(
            'SELECT * FROM claims WHERE found_post_id=? AND claimant_id=?',
            foundPost.id,
            claimantId
        );
        const doneIso = new Date(Date.now() - daysAgo * 86400000).toISOString();
        if (!claim) {
            const cid = id();
            await d.run(
                'INSERT INTO claims(id,found_post_id,lost_post_id,claimant_id,finder_id,evidence,status,finder_confirmed_at,claimant_confirmed_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
                cid,
                foundPost.id,
                lostPost?.id || null,
                claimantId,
                finderId,
                evidence,
                'COMPLETED',
                doneIso,
                doneIso,
                doneIso,
                doneIso
            );
            claim = await d.get('SELECT * FROM claims WHERE id=?', cid);
        }
        if (reviewerId && revieweeId) {
            await d.run(
                'INSERT INTO reviews(claim_id,reviewer_id,reviewee_id,rating,comment,is_default,created_at) VALUES(?,?,?,?,?,0,?) ON CONFLICT(claim_id,reviewer_id) DO NOTHING',
                claim.id,
                reviewerId,
                revieweeId,
                rating,
                comment,
                doneIso
            );
        }
        return claim;
    }

    async function ensureConversation({ userA, userB, postId, status, requestedBy, archivedFor = [], messages = [] }) {
        const [ua, ub] = [userA, userB].sort();
        let conv = await d.get(
            'SELECT * FROM conversations WHERE user_a=? AND user_b=? AND post_id=?',
            ua,
            ub,
            postId
        );
        if (!conv) {
            const cid = id();
            await d.run(
                'INSERT INTO conversations(id,user_a,user_b,post_id,status,requested_by,created_at) VALUES(?,?,?,?,?,?,?)',
                cid,
                ua,
                ub,
                postId,
                status,
                requestedBy,
                new Date(Date.now() - 3600000).toISOString()
            );
            for (const uid of [ua, ub]) {
                await d.run(
                    'INSERT INTO conversation_members(conversation_id,user_id,archived) VALUES(?,?,?)',
                    cid,
                    uid,
                    archivedFor.includes(uid) ? 1 : 0
                );
            }
            conv = await d.get('SELECT * FROM conversations WHERE id=?', cid);
        }
        const existingMsgs = await d.all(
            'SELECT id FROM chat_messages WHERE conversation_id=?',
            conv.id
        );
        if (!existingMsgs.length) {
            for (let i = 0; i < messages.length; i++) {
                const m = messages[i];
                const msgIso = new Date(Date.now() - (messages.length - i) * 300000).toISOString();
                await d.run(
                    'INSERT INTO chat_messages(id,conversation_id,sender_id,client_id,body,created_at) VALUES(?,?,?,?,?,?)',
                    id(),
                    conv.id,
                    m.senderId,
                    id(),
                    m.body,
                    msgIso
                );
            }
        }
        return conv;
    }

    // 3. Seed 84 diverse community posts across provinces & categories (mix OPEN & RESOLVED)
    const demoAccountsList = [...userMap.values()];
    for (let i = 0; i < DIVERSE_ITEMS.length; i++) {
        const item = DIVERSE_ITEMS[i];
        const author = demoAccountsList[i % demoAccountsList.length];
        const isResolved = i % 3 === 2;
        const p = await ensurePost({
            authorId: author.id,
            type: item.type,
            status: isResolved ? 'RESOLVED' : 'OPEN',
            title: item.title,
            description: item.description,
            categoryName: item.category,
            provinceName: author.address || 'Thành phố Hà Nội',
            ward: author.ward || '',
            locationDetail: item.detail,
            hasReward: item.reward,
            hoursAgo: 4 + i * 3,
        });
        if (isResolved && item.type === 'FOUND') {
            const peer = demoAccountsList[(i + 1) % demoAccountsList.length];
            await ensureCompletedHandover({
                foundPost: p,
                finderId: author.id,
                claimantId: peer.id,
                evidence: 'Đã đối chiếu đúng đặc điểm riêng và nhận lại tận tay.',
                reviewerId: peer.id,
                revieweeId: author.id,
                rating: 5,
                comment: 'Cảm ơn bạn đã giữ hộ cẩn thận và hẹn bàn giao đúng giờ!',
                daysAgo: 2 + (i % 15),
            });
        }
    }

    // Add extra resolved handovers for Tran Minh Thu, Phuong Chi, Le Hoang Nam
    if (thu && chi && nam && manh) {
        const thuResolved1 = await ensurePost({
            authorId: thu.id,
            type: 'FOUND',
            status: 'RESOLVED',
            title: 'Nhặt được thẻ sinh viên ĐH Quốc Gia tại cổng Xuân Thủy',
            description: 'Nhặt được thẻ sinh viên mang tên Nguyễn Văn An gần trạm xe buýt ĐH Sư Phạm.',
            categoryName: 'Ví & Giấy tờ',
            provinceName: 'Thành phố Hà Nội',
            ward: 'Phường Cầu Giấy',
            locationDetail: 'Cổng ĐH Sư Phạm, Xuân Thủy',
            hasReward: false,
            hoursAgo: 180,
        });
        await ensureCompletedHandover({
            foundPost: thuResolved1,
            finderId: thu.id,
            claimantId: manh.id,
            evidence: 'Thẻ sinh viên mã số 210205xx kèm bao nhựa trong.',
            reviewerId: manh.id,
            revieweeId: thu.id,
            rating: 5,
            comment: 'Rất cảm ơn Minh Thư đã đăng tin và giữ giúp mình thẻ sinh viên nguyên vẹn.',
            daysAgo: 7,
        });

        const chiResolved = await ensurePost({
            authorId: chi.id,
            type: 'FOUND',
            status: 'RESOLVED',
            title: 'Nhặt được thẻ gửi xe & móc khóa mèo tại Duy Tân',
            description: 'Tìm thấy chùm thẻ gửi xe gắn móc khóa mèo trắng trước tòa nhà FPT Duy Tân.',
            categoryName: 'Chìa khóa',
            provinceName: 'Thành phố Hà Nội',
            ward: 'Phường Dịch Vọng',
            locationDetail: 'Phố Duy Tân, Cầu Giấy',
            hasReward: false,
            hoursAgo: 240,
        });
        await ensureCompletedHandover({
            foundPost: chiResolved,
            finderId: chi.id,
            claimantId: nam.id,
            evidence: 'Thẻ gửi xe hầm B1 kèm móc khóa mèo đội mũ len.',
            reviewerId: nam.id,
            revieweeId: chi.id,
            rating: 5,
            comment: 'Bạn rất nhiệt tình giữ giúp thẻ xe và hẹn bàn giao đúng giờ. Cảm ơn Phương Chi nhiều!',
            daysAgo: 10,
        });
    }

    // 4. Seed rich test data for nguyenhuutruong205@gmail.com
    if (mainUser) {
        mainUserFound = true;
        if (!mainUser.bio) {
            await d.run(
                'UPDATE users SET bio=?,updated_at=? WHERE id=?',
                'Thành viên tích cực trên FindBack tại Hà Nội, luôn sẵn sàng hỗ trợ kết nối và bàn giao đồ thất lạc an toàn.',
                tsNow,
                mainUser.id
            );
        }

        const truongFound1 = await ensurePost({
            authorId: mainUser.id,
            type: 'FOUND',
            status: 'OPEN',
            title: 'Nhặt được chìa khóa xe Honda SH tại hầm Royal City',
            description: 'Nhặt được chìa khóa Smartkey Honda SH có móc da nâu tại cột B1-08 hầm gửi xe Royal City. Chủ xe liên hệ xác minh biển số hoặc chi tiết móc khóa để nhận lại.',
            categoryName: 'Chìa khóa',
            provinceName: 'Thành phố Hà Nội',
            ward: 'Phường Thanh Xuân',
            locationDetail: 'Hầm B1 Royal City, Nguyễn Trãi',
            hasReward: false,
            hoursAgo: 6,
        });
        await ensurePost({
            authorId: mainUser.id,
            type: 'LOST',
            status: 'OPEN',
            title: 'Thất lạc ví da gập màu xanh than gần cổng Parabol Bách Khoa',
            description: 'Làm rơi ví da màu xanh than trong lúc gửi xe buổi chiều. Bên trong có thẻ sinh viên, thẻ ATM BIDV và vé tháng xe buýt.',
            categoryName: 'Ví & Giấy tờ',
            provinceName: 'Thành phố Hà Nội',
            ward: 'Phường Bạch Mai',
            locationDetail: 'Cổng Parabol ĐH Bách Khoa',
            hasReward: true,
            hoursAgo: 12,
        });
        await ensurePost({
            authorId: mainUser.id,
            type: 'FOUND',
            status: 'OPEN',
            title: 'Nhặt được bình giữ nhiệt Lock&Lock xanh navy tại thư viện Tạ Quang Bửu',
            description: 'Bình dung tích 500ml để quên ở bàn tự học tầng 3, nắp bình có dán một sticker nhỏ.',
            categoryName: 'Khác',
            provinceName: 'Thành phố Hà Nội',
            ward: 'Phường Bạch Mai',
            locationDetail: 'Thư viện Tạ Quang Bửu tầng 3',
            hasReward: false,
            hoursAgo: 18,
        });
        const truongResolvedFound = await ensurePost({
            authorId: mainUser.id,
            type: 'FOUND',
            status: 'RESOLVED',
            title: 'Nhặt được kính cận gọng titan trong hộp xám tại quán Highlands',
            description: 'Nhặt được hộp kính màu xám để quên ở bàn tầng 2 Highlands Coffee.',
            categoryName: 'Khác',
            provinceName: 'Thành phố Hà Nội',
            ward: 'Phường Cầu Giấy',
            locationDetail: 'Highlands Coffee Xuân Thủy',
            hasReward: false,
            hoursAgo: 96,
        });
        const namFoundResolved = await ensurePost({
            authorId: nam.id,
            type: 'FOUND',
            status: 'RESOLVED',
            title: 'Nhặt được túi vải đựng sạc MacBook và chuột không dây tại Bách Khoa',
            description: 'Tìm thấy túi phụ kiện màu xám bỏ quên ở nhà D5 sau giờ học chiều.',
            categoryName: 'Điện thoại & Laptop',
            provinceName: 'Thành phố Hà Nội',
            ward: 'Phường Bạch Mai',
            locationDetail: 'Tòa nhà D5 ĐH Bách Khoa',
            hasReward: false,
            hoursAgo: 140,
        });

        // Completed handovers + reviews for nguyenhuutruong205@gmail.com
        if (thu) {
            await ensureCompletedHandover({
                foundPost: truongResolvedFound,
                finderId: mainUser.id,
                claimantId: thu.id,
                evidence: 'Hộp kính màu xám nhạt có khăn lau màu xanh bên trong.',
                reviewerId: thu.id,
                revieweeId: mainUser.id,
                rating: 5,
                comment: 'Cảm ơn Trường rất nhiều! Bạn phản hồi nhanh, giữ đồ cẩn thận và hẹn bàn giao cực kỳ đúng giờ.',
                daysAgo: 3,
            });
        }
        if (nam) {
            // Note: we leave Trường's review on Nam empty so Trường can test writing a review on Nam's profile!
            await ensureCompletedHandover({
                foundPost: namFoundResolved,
                finderId: nam.id,
                claimantId: mainUser.id,
                evidence: 'Túi xám hiệu Tomtoc đựng sạc 67W và chuột Logitech.',
                reviewerId: nam.id,
                revieweeId: mainUser.id,
                rating: 5,
                comment: 'Bạn Trường xác minh thông tin rất rõ ràng và nhiệt tình khi nhận lại đồ.',
                daysAgo: 5,
            });
        }

        // Conversations for nguyenhuutruong205@gmail.com
        if (chi) {
            await ensureConversation({
                userA: mainUser.id,
                userB: chi.id,
                postId: truongFound1.id,
                status: 'REQUESTED',
                requestedBy: chi.id,
                messages: [
                    {
                        senderId: chi.id,
                        body: 'Chào Trường, mình thấy bài đăng bạn nhặt được chìa khóa Honda SH tại hầm Royal City!',
                    },
                    {
                        senderId: chi.id,
                        body: 'Chiếc móc khóa da nâu của mình có khắc 2 chữ cái PC ở mặt sau đúng không bạn?',
                    },
                ],
            });
        }
        if (thu) {
            const thuOpenPost =
                (await d.get(
                    "SELECT id FROM posts WHERE author_id=? AND status='OPEN' ORDER BY created_at DESC LIMIT 1",
                    thu.id
                )) || truongFound1;
            await ensureConversation({
                userA: mainUser.id,
                userB: thu.id,
                postId: thuOpenPost.id,
                status: 'ACTIVE',
                requestedBy: mainUser.id,
                messages: [
                    {
                        senderId: thu.id,
                        body: 'Chào Trường, cảm ơn bạn đã nhắn tin về hộp AirPods của mình ạ!',
                    },
                    {
                        senderId: mainUser.id,
                        body: 'Chào Thư, mình có đi qua đoạn Xuân Thủy và thấy bảo vệ cổng ĐH Sư Phạm có giữ một hộp tai nghe bọc ốp trong.',
                    },
                    {
                        senderId: thu.id,
                        body: 'Ôi thật ạ! Móc khóa của mình hình khủng long xanh lá nhỏ xíu. Để chiều nay mình qua hỏi bác bảo vệ luôn, cảm ơn bạn nhiều!',
                    },
                ],
            });
        }
        if (nam) {
            await ensureConversation({
                userA: mainUser.id,
                userB: nam.id,
                postId: namFoundResolved.id,
                status: 'ACTIVE',
                requestedBy: mainUser.id,
                archivedFor: [mainUser.id],
                messages: [
                    {
                        senderId: mainUser.id,
                        body: 'Anh Nam ơi, mình đã nhận lại đầy đủ sạc và chuột rồi, cảm ơn anh nhiều ạ!',
                    },
                    {
                        senderId: nam.id,
                        body: 'Không có gì đâu em, lần sau nhớ kiểm tra bàn trước khi về nhé!',
                    },
                ],
            });
        }
    }

    // 5. Count posts and export JSON list of posts missing images
    const countRow = await d.get('SELECT COUNT(*) AS n FROM posts');
    totalPostsAfter = Number(countRow.n);

    const missingImgRows = await d.all(
        `SELECT p.id,p.type,p.status,p.title,p.description,c.name AS category_name,a.name AS area_name,p.ward
         FROM posts p
         LEFT JOIN post_images pi ON pi.post_id=p.id
         JOIN categories c ON c.id=p.category_id
         JOIN areas a ON a.id=p.area_id
         WHERE pi.id IS NULL
         ORDER BY p.created_at DESC`
    );
    pendingImages = missingImgRows.map((r, idx) => ({
        index: idx + 1,
        postId: r.id,
        suggestedFile: slugifyFile(r.title, idx),
        type: r.type,
        status: r.status,
        category: r.category_name,
        province: r.area_name,
        ward: r.ward || '',
        title: r.title,
        description: r.description,
        imageUrl: '',
    }));
});

const outJsonPath = resolve('seed/pending-post-images.json');
await writeFile(outJsonPath, JSON.stringify(pendingImages, null, 2) + '\n', 'utf8');

await close();
console.log(
    JSON.stringify(
        {
            mainUserFound,
            totalPostsAfter,
            pendingImagesCount: pendingImages.length,
            exportedJson: outJsonPath,
        },
        null,
        2
    )
);
