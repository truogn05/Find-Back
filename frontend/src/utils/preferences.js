const THEME_KEY = 'fb_theme';
const LOCALE_KEY = 'fb_locale';
const CACHE_PREFIX = 'fb_settings_cache:';

const DICT = {
    vi: {
        // Header & Navigation
        nav_explore: 'Khám phá',
        nav_map: 'Bản đồ',
        nav_messages: 'Tin nhắn',
        nav_my_posts: 'Tin của tôi',
        nav_login: 'Đăng nhập',
        nav_post: 'Đăng tin',
        nav_post_lost: 'Đăng tin thất lạc',
        nav_notifications: 'Thông báo',
        nav_notif_new: 'Thông báo mới',
        nav_read_all: 'Đọc tất cả',
        nav_view_all_notif: 'Xem tất cả thông báo',
        menu_profile: 'Trang cá nhân',
        menu_info: 'Thông tin cá nhân',
        menu_security: 'Bảo mật & Mật khẩu',
        menu_privacy: 'Quyền riêng tư',
        menu_notifications: 'Cài đặt thông báo',
        menu_settings: 'Cài đặt',
        menu_admin: 'Quản trị hệ thống',
        menu_insights: 'Phân tích hệ thống',
        menu_logout: 'Đăng xuất',

        // Account Sidebar
        verified_badge: ' ',
        tab_info: 'Thông tin cá nhân',
        tab_security: 'Bảo mật & Mật khẩu',
        tab_privacy: 'Quyền riêng tư',
        tab_notifications: 'Thông báo',
        tab_settings: 'Cài đặt',

        // Info tab
        info_title: 'Thông tin cá nhân',
        info_lead: 'Cập nhật ảnh đại diện và thông tin cơ bản của bạn.',
        info_contact_title: 'Thông tin liên hệ',
        info_contact_lead: 'Số điện thoại và địa chỉ giúp kết nối bàn giao đồ thuận tiện hơn.',
        avatar_title: 'Ảnh đại diện',
        avatar_hint: 'Ảnh đại diện sẽ được hiển thị công khai với mọi người',
        avatar_choose: 'Chọn ảnh',
        field_email: 'Email',
        field_display_name: 'Tên hiển thị',
        field_username: 'Tên đăng nhập',
        field_username_ph: 'Dùng để đăng nhập thay email',
        field_gender: 'Giới tính',
        gender_none: 'Chưa chọn',
        gender_male: 'Nam',
        gender_female: 'Nữ',
        gender_other: 'Khác',
        field_birth_date: 'Ngày sinh',
        field_show_birth_date: 'Hiển thị ngày sinh trên hồ sơ',
        field_nationality: 'Quốc tịch',
        field_nationality_ph: 'VD: Việt Nam',
        field_hometown: 'Quê quán',
        field_hometown_ph: 'VD: Nam Định',
        field_phone: 'Số điện thoại',
        field_province: 'Tỉnh / Thành phố',
        field_ward: 'Phường / Xã',
        field_address_detail: 'Địa chỉ chi tiết',
        optional_tag: '(tùy chọn)',
        field_address_detail_ph: 'Số nhà, tên đường, ngõ/xóm...',
        btn_edit: 'Chỉnh sửa',
        btn_cancel: 'Hủy',
        save_changes: 'Lưu thay đổi',

        // Security tab
        sec_title: 'Bảo mật & Mật khẩu',
        sec_lead: 'Quản lý mật khẩu đăng nhập và khôi phục tài khoản khi cần.',
        sec_change_pw_btn: 'Đổi mật khẩu',
        sec_forgot_pw_btn: 'Quên mật khẩu',
        sec_old_pw: 'Mật khẩu hiện tại',
        sec_new_pw: 'Mật khẩu mới',
        sec_new_pw_ph: 'Tối thiểu 8 ký tự, gồm chữ và số',
        sec_confirm_pw: 'Xác nhận mật khẩu mới',
        sec_confirm_pw_ph: 'Nhập lại mật khẩu mới',
        sec_recovery_title: 'Tài khoản khôi phục',
        sec_recovery_lead: 'Email dự phòng dùng để nhận mã xác thực khi tài khoản chính không khả dụng.',
        sec_recovery_empty: 'Hiện tại chưa có tài khoản khôi phục nào.',
        sec_recovery_label: 'Thêm email khôi phục mới',
        sec_recovery_ph: 'backup@example.com',
        sec_recovery_add_btn: 'Thêm tài khoản khôi phục',
        sec_recovery_verified: 'Đã xác minh',
        sec_send_otp: 'Gửi mã OTP',
        sec_verify_otp: 'Xác nhận',
        sec_otp_ph: 'Nhập mã OTP 6 chữ số',
        sec_2fa_title: 'Xác thực hai lớp (Email OTP)',
        sec_2fa_desc: 'Yêu cầu mã OTP khi đăng nhập từ thiết bị lạ.',
        sec_sessions_title: 'Phiên đăng nhập đang hoạt động',
        sec_sessions_desc: 'Trình duyệt hiện tại',
        sec_revoke_others: 'Đăng xuất thiết bị khác',
        sec_danger_title: 'Xóa tài khoản',
        sec_danger_lead: 'Xóa vĩnh viễn dữ liệu định danh và vô hiệu hóa tài khoản FindBack của bạn.',
        sec_delete_btn: 'Yêu cầu xóa tài khoản',

        // Privacy tab
        priv_title: 'Quyền riêng tư',
        priv_lead: 'Kiểm soát thông tin cá nhân hiển thị và cách người khác liên hệ với bạn.',
        set_privacy_info_label: 'Hiển thị dữ liệu cá nhân',
        set_privacy_info_desc: 'Cho phép hiển thị số điện thoại và khu vực của bạn khi cần liên hệ.',
        set_privacy_msg_label: 'Cho phép người khác nhắn tin',
        set_privacy_msg_desc: 'Cho phép người dùng khác mở cuộc trò chuyện mới với bạn từ tin đăng.',

        // Notifications tab
        notif_title: 'Cài đặt thông báo',
        notif_lead: 'Chọn các loại thông báo bạn muốn nhận qua email từ FindBack.',
        set_notif_email: 'Nhận email nghiệp vụ',
        set_notif_email_desc: 'Thông báo xác nhận yêu cầu nhận đồ, lịch hẹn bàn giao và kiểm duyệt.',
        set_notif_msg: 'Nhận email tin nhắn',
        set_notif_msg_desc: 'Gửi email nhắc khi bạn có tin nhắn mới chưa đọc.',
        set_notif_digest: 'Nhận bản tin hằng tuần',
        set_notif_digest_desc: 'Tổng hợp tin thất lạc và nhặt được phù hợp theo khu vực của bạn.',

        // Settings tab
        set_title: 'Cài đặt',
        set_lead: 'Tùy chỉnh giao diện sáng/tối và ngôn ngữ hiển thị.',
        set_appearance_title: 'Giao diện & Ngôn ngữ',
        set_theme_label: 'Chế độ hiển thị',
        set_theme_desc: 'Chuyển đổi giữa giao diện sáng và tối toàn trang.',
        set_theme_light: 'Sáng',
        set_theme_dark: 'Tối',
        set_lang_label: 'Ngôn ngữ',
        set_lang_desc: 'Áp dụng cho thanh điều hướng và khu vực cài đặt.',
        set_lang_vi: 'Tiếng Việt',
        set_lang_en: 'English',
    },
    en: {
        // Header & Navigation
        nav_explore: 'Explore',
        nav_map: 'Map',
        nav_messages: 'Messages',
        nav_my_posts: 'My Posts',
        nav_login: 'Sign in',
        nav_post: 'Post Item',
        nav_post_lost: 'Report Lost Item',
        nav_notifications: 'Notifications',
        nav_notif_new: 'Recent notifications',
        nav_read_all: 'Mark all read',
        nav_view_all_notif: 'View all notifications',
        menu_profile: 'Profile Page',
        menu_info: 'Personal Info',
        menu_security: 'Security & Password',
        menu_privacy: 'Privacy',
        menu_notifications: 'Notification Settings',
        menu_settings: 'Settings',
        menu_admin: 'Admin Console',
        menu_insights: 'System Insights',
        menu_logout: 'Sign out',

        // Account Sidebar
        verified_badge: 'Email verified',
        tab_info: 'Personal Info',
        tab_security: 'Security & Password',
        tab_privacy: 'Privacy',
        tab_notifications: 'Notifications',
        tab_settings: 'Settings',

        // Info tab
        info_title: 'Personal Information',
        info_lead: 'Manage your avatar and basic personal details.',
        info_contact_title: 'Contact Information',
        info_contact_lead: 'Your phone number and address help coordinate item handovers.',
        avatar_title: 'Avatar',
        avatar_hint: 'Choose a preset avatar or upload JPG, PNG, WebP up to 2MB.',
        avatar_choose: 'Choose image',
        field_email: 'Email',
        field_display_name: 'Display name',
        field_username: 'Username',
        field_username_ph: 'Used to sign in instead of email',
        field_gender: 'Gender',
        gender_none: 'Not specified',
        gender_male: 'Male',
        gender_female: 'Female',
        gender_other: 'Other',
        field_birth_date: 'Date of birth',
        field_show_birth_date: 'Show date of birth on profile',
        field_nationality: 'Nationality',
        field_nationality_ph: 'e.g., Vietnam',
        field_hometown: 'Hometown',
        field_hometown_ph: 'e.g., Hanoi',
        field_phone: 'Phone number',
        field_province: 'Province / City',
        field_ward: 'Ward / Commune',
        field_address_detail: 'Detailed address',
        optional_tag: '(optional)',
        field_address_detail_ph: 'Street, house number, landmark...',
        btn_edit: 'Edit',
        btn_cancel: 'Cancel',
        save_changes: 'Save changes',

        // Security tab
        sec_title: 'Security & Password',
        sec_lead: 'Manage your login password and account recovery options.',
        sec_change_pw_btn: 'Change password',
        sec_forgot_pw_btn: 'Forgot password',
        sec_old_pw: 'Current password',
        sec_new_pw: 'New password',
        sec_new_pw_ph: 'At least 8 characters with letters and numbers',
        sec_confirm_pw: 'Confirm new password',
        sec_confirm_pw_ph: 'Re-enter new password',
        sec_recovery_title: 'Recovery Accounts',
        sec_recovery_lead: 'Backup emails used to receive verification codes if your primary email is unavailable.',
        sec_recovery_empty: 'No recovery account added yet.',
        sec_recovery_label: 'Add recovery email',
        sec_recovery_ph: 'backup@example.com',
        sec_recovery_add_btn: 'Add recovery account',
        sec_recovery_verified: 'Verified',
        sec_send_otp: 'Send OTP',
        sec_verify_otp: 'Verify',
        sec_otp_ph: 'Enter 6-digit OTP code',
        sec_2fa_title: 'Two-factor authentication (Email OTP)',
        sec_2fa_desc: 'Require an OTP code when signing in from an unrecognized device.',
        sec_sessions_title: 'Active sign-in sessions',
        sec_sessions_desc: 'Current browser',
        sec_revoke_others: 'Sign out other devices',
        sec_danger_title: 'Delete Account',
        sec_danger_lead: 'Permanently erase your identifying information and deactivate your FindBack account.',
        sec_delete_btn: 'Request account deletion',

        // Privacy tab
        priv_title: 'Privacy',
        priv_lead: 'Control what personal info is visible and who can message you.',
        set_privacy_info_label: 'Show personal info',
        set_privacy_info_desc: 'Allow displaying your phone number and area when needed for contact.',
        set_privacy_msg_label: 'Allow others to message me',
        set_privacy_msg_desc: 'Allow other users to start new direct conversations from your posts.',

        // Notifications tab
        notif_title: 'Notification Settings',
        notif_lead: 'Choose which email alerts you want to receive from FindBack.',
        set_notif_email: 'Activity emails',
        set_notif_email_desc: 'Claim updates, handover appointments, and moderation notices.',
        set_notif_msg: 'Message email alerts',
        set_notif_msg_desc: 'Receive an email reminder when you have unread chat messages.',
        set_notif_digest: 'Weekly digest',
        set_notif_digest_desc: 'Weekly summary of matching lost and found posts in your area.',

        // Settings tab
        set_title: 'Settings',
        set_lead: 'Customize light/dark theme and display language.',
        set_appearance_title: 'Appearance & Language',
        set_theme_label: 'Color theme',
        set_theme_desc: 'Switch between light and dark mode across the entire site.',
        set_theme_light: 'Light',
        set_theme_dark: 'Dark',
        set_lang_label: 'Language',
        set_lang_desc: 'Applies to the navigation bar and settings workspace.',
        set_lang_vi: 'Tiếng Việt',
        set_lang_en: 'English',
    },
};

export function getTheme() {
    try {
        return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
        return 'light';
    }
}

export function applyTheme(theme) {
    const normalized = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = normalized;
    try {
        localStorage.setItem(THEME_KEY, normalized);
    } catch {}
    return normalized;
}

export function getLocale() {
    try {
        return localStorage.getItem(LOCALE_KEY) === 'en' ? 'en' : 'vi';
    } catch {
        return 'vi';
    }
}

export function applyLocale(locale) {
    const normalized = locale === 'en' ? 'en' : 'vi';
    document.documentElement.lang = normalized;
    try {
        localStorage.setItem(LOCALE_KEY, normalized);
    } catch {}
    return normalized;
}

export function syncPreferencesFromUser(u) {
    if (!u) return;
    if (u.theme === 'dark' || u.theme === 'light') applyTheme(u.theme);
    if (u.locale === 'en' || u.locale === 'vi') applyLocale(u.locale);
}

export function readSettingsCache(userId) {
    if (!userId) return null;
    try {
        const raw = localStorage.getItem(CACHE_PREFIX + userId);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

export function writeSettingsCache(userId, patch) {
    if (!userId) return;
    try {
        const prev = readSettingsCache(userId) || {};
        localStorage.setItem(
            CACHE_PREFIX + userId,
            JSON.stringify({ ...prev, ...patch, updatedAt: Date.now() })
        );
    } catch {}
}

export function clearSettingsCache() {
    try {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith(CACHE_PREFIX)) keys.push(k);
        }
        for (const k of keys) localStorage.removeItem(k);
    } catch {}
}

export function t(key) {
    const loc = getLocale();
    return DICT[loc]?.[key] ?? DICT.vi[key] ?? key;
}
