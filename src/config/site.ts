import type { Lang } from '@/i18n';

/** Thông tin chung. Sửa ở đây, mọi trang cập nhật theo. */
export const SITE = {
  name: 'Tuấn Trần',
  role: 'AI Developer',
  tagline: {
    vi: 'AI Developer, biến ý tưởng thành sản phẩm chạy được',
    en: 'AI Developer, taking products from idea to working release',
  },
  description: {
    vi: 'Portfolio của Tuấn Trần, AI Developer. Sản phẩm Arka Interactive, app di động Flutter và hệ thống web đào tạo.',
    en: 'Portfolio of Tuấn Trần, AI Developer. Arka Interactive, Flutter mobile apps and web platforms for education.',
  },
  locale: { vi: 'vi_VN', en: 'en_US' },
} as const;

export interface Contact {
  icon: string;
  label: string;
  /** Chữ hiện trên trang. */
  value: string;
  /** Đường dẫn: mailto:..., tel:..., https://... */
  href: string;
}

/**
 * Kênh liên hệ. Mục để trống `href` KHÔNG hiện trên bản build; khi chạy `npm run dev`
 * nó hiện kèm nhãn "chưa điền" để bạn biết còn thiếu.
 */
export const CONTACTS: Contact[] = [
  {
    icon: 'Mail',
    label: 'Email',
    value: 'it.coder.quoctuan@gmail.com',
    href: 'mailto:it.coder.quoctuan@gmail.com',
  },
  {
    icon: 'MessageCircle',
    label: 'Zalo',
    value: '0868 256 755',
    href: 'https://zalo.me/0868256755',
  },
  { icon: 'Phone', label: 'Điện thoại', value: '0868 256 755', href: 'tel:+84868256755' },
  {
    icon: 'CodeXml',
    label: 'GitHub',
    value: 'TuanDeveloper',
    href: 'https://github.com/TuanDeveloper',
  },
  {
    icon: 'BriefcaseBusiness',
    label: 'LinkedIn',
    value: 'tuanmentor',
    href: 'https://www.linkedin.com/in/tuanmentor',
  },
  {
    icon: 'Users',
    label: 'Facebook',
    value: 'tuanmentor',
    href: 'https://facebook.com/tuanmentor',
  },
  {
    icon: 'MessagesSquare',
    label: 'Discord',
    value: 'Tuan Mentor',
    href: 'https://discord.gg/RMa7DnvJJr',
  },
  {
    icon: 'Music2',
    label: 'TikTok',
    value: '@tuanmentor',
    href: 'https://www.tiktok.com/@tuanmentor',
  },
];

export const contactLabel = (c: Contact, lang: Lang) =>
  lang === 'en' && c.icon === 'Phone' ? 'Phone' : c.label;
