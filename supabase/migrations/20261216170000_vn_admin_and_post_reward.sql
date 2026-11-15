-- Add province code to areas and ward, location_detail, has_reward to posts.
ALTER TABLE public.areas ADD COLUMN IF NOT EXISTS code TEXT;
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS ward TEXT;
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS location_detail TEXT;
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS has_reward INTEGER NOT NULL DEFAULT 0;

UPDATE public.categories
SET active = 0
WHERE name IN (
    'Điện tử',
    'Sách và văn phòng phẩm',
    'Đồ dùng cá nhân',
    'Quần áo',
    'Phụ kiện'
);

UPDATE public.areas
SET active = 0
WHERE name IN (
    'Thư viện',
    'Khu giảng đường',
    'Sân thể thao',
    'Căn tin',
    'Khu khác'
);
