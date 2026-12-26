/** Nơi Tuấn đã và đang làm, xếp từ trước đến nay. Chỉ hiện logo, ở trang chủ và trong phòng. */
export interface Job {
  place: string;
  /** Ảnh logo và màu nền của tấm bảng. */
  logo: string;
  back: string;
  now?: boolean;
}
export const JOBS: Job[] = [
  { place: 'MindX Technology School', logo: '/media/logo/mindx.png', back: '#ffffff' },
  { place: 'MISA', logo: '/media/logo/misa.svg', back: '#ffffff' },
  { place: 'TMA Solutions', logo: '/media/logo/tma.png', back: '#1e9fff' },
  {
    place: 'Rikkei Education và RikkeiSoft',
    logo: '/media/logo/rikkei.png',
    back: '#ffffff',
    now: true,
  },
];
