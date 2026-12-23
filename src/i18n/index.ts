/**
 * Tiếng Việt (mặc định, đường dẫn gốc) và tiếng Anh (/en/...).
 * Mỗi thành phần giữ chữ của mình theo dạng { vi, en }: sửa một bên thì sửa luôn bên cạnh.
 */
import { PROJECTS } from '@/data/projects';

export type Lang = 'vi' | 'en';

/** Đường dẫn tiếng Việt -> tiếng Anh. */
const ROUTES: Record<string, string> = {
  '/': '/en',
  ...Object.fromEntries(PROJECTS.map((p) => [`/du-an/${p.slug.vi}`, `/en/projects/${p.slug.en}`])),
};
const BACK = Object.fromEntries(Object.entries(ROUTES).map(([v, e]) => [e, v]));

/** Bỏ dấu / cuối và đuôi .html (build xuất ra file). */
const clean = (p: string) => p.replace(/(\/index)?\.html$/, '').replace(/\/+$/, '') || '/';

export function langOf(url: URL | string): Lang {
  const p = clean(typeof url === 'string' ? url : url.pathname);
  return p === '/en' || p.startsWith('/en/') ? 'en' : 'vi';
}

/** Đường dẫn của trang tiếng Việt `path` (có thể kèm #mục) trong ngôn ngữ `lang`. */
export function href(lang: Lang, path: string): string {
  if (lang === 'vi') return path;
  const [base = '/', hash] = path.split('#');
  return (ROUTES[clean(base)] ?? '/en') + (hash ? `#${hash}` : '');
}

/** Cặp đường dẫn hai ngôn ngữ của trang hiện tại. */
export function alternates(url: URL): { vi: string; en: string } | null {
  const p = clean(url.pathname);
  if (ROUTES[p]) return { vi: p, en: ROUTES[p] };
  if (BACK[p]) return { vi: BACK[p], en: p };
  return null;
}

export const switchPath = (url: URL) => {
  const other = langOf(url) === 'vi' ? 'en' : 'vi';
  return alternates(url)?.[other] ?? (other === 'en' ? '/en' : '/');
};

export const pick = <T>(lang: Lang, t: { vi: T; en: T }): T => t[lang];
