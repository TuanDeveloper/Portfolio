/** Năm góc trong phòng, xếp theo thứ tự trên thanh nút: chỗ đứng của khách, chỗ của Bíp và các khung hình quay cận. */
import { HOME_X, SPOT } from './office';

type V3 = [number, number, number];
/** Điểm nhìn, hướng máy quay, bề rộng và chiều cao cần thấy trọn. */
export interface Shot {
  at: V3;
  from: V3;
  wide: number;
  tall: number;
}
export interface Station {
  id: 'services' | 'desk' | 'skills' | 'bio' | 'contact';
  name: string;
  /** Chữ trên nút mở bảng chi tiết. */
  open: string;
  say: string;
  x: number;
  z: number;
  /** Hướng khách quay mặt về. */
  face: number;
  bip: V3;
  shot: Shot;
  /** Màn hình dọc xem lần lượt từng phần. */
  parts: Shot[];
}
/** Khung hình nhìn thẳng vào tường sau. */
const back = (x: number, y: number, wide: number, tall: number, z = -8.8): Shot => ({
  at: [HOME_X + x, y, z],
  from: [0, 0.03, 1],
  wide,
  tall,
});
const { gallery, phone, shelf, board } = SPOT;
/** Nhìn thẳng vào màn hình dịch vụ đang quay chéo. */
const display = (wide: number, tall: number): Shot => ({
  at: [HOME_X + board.x, board.y, board.z],
  from: [Math.sin(board.ry), 0.04, Math.cos(board.ry)],
  wide,
  tall,
});

export const STATIONS: Station[] = [
  {
    id: 'services',
    name: 'Dịch vụ',
    open: 'Xem chi tiết dịch vụ',
    say: 'Tuấn nhận làm web, làm app, tư vấn và các việc liên quan đến công nghệ. Bấm vào việc bạn cần nhé.',
    x: HOME_X + 6.2,
    z: -0.6,
    face: Math.PI + board.ry,
    bip: [HOME_X + 9.7, 2.5, -4.2],
    shot: display(4.2, 3.5),
    parts: [display(3.5, 3.2)],
  },
  {
    id: 'desk',
    name: 'Máy tính',
    open: 'Mở máy tính',
    say: 'Mời bạn ngồi. Dự án và ảnh của Tuấn đều ở trong máy này.',
    x: HOME_X,
    z: -4.1,
    face: Math.PI,
    bip: [HOME_X + 1.9, 3.25, -5.9],
    shot: back(0, 3, 7, 5),
    parts: [back(0, 3, 7, 5)],
  },
  {
    id: 'skills',
    name: 'Kỹ năng',
    open: 'Xem kỹ năng',
    say: 'Kệ đồ công nghệ: mỗi ngăn là một nhóm kỹ năng, ở giữa là ba thành tựu của Tuấn.',
    x: HOME_X + shelf.x,
    z: -6.3,
    face: Math.PI,
    bip: [HOME_X + 2.7, 3.4, -7.9],
    shot: back(shelf.x, shelf.y - 0.2, 5, 8),
    parts: [back(shelf.x, shelf.y + 0.2, 4, 6.2)],
  },
  {
    id: 'bio',
    name: 'Tiểu sử',
    open: 'Đọc tiểu sử',
    say: 'Đây là Tuấn: lập trình viên và giảng viên. Ảnh đời thường treo ngay trên đầu giường.',
    x: HOME_X - 5.2,
    z: -5,
    face: Math.PI + 0.7,
    bip: [HOME_X - 5.2, 3.7, -7.6],
    shot: back(gallery.x, gallery.y - 0.35, 5.2, 4.6),
    parts: [
      back(gallery.x - 1.4, gallery.y - 0.2, 2.6, 3.8),
      back(gallery.x + 1.06, gallery.y - 0.1, 2.7, 3.6),
    ],
  },
  {
    id: 'contact',
    name: 'Liên hệ',
    open: 'Soạn lời nhắn',
    say: 'Bấm một biểu tượng là sang thẳng kênh đó của Tuấn.',
    x: HOME_X - 4.75,
    z: -4.9,
    face: Math.PI,
    bip: [HOME_X - 1.5, 3.6, -6.4],
    shot: back(phone.x, phone.y, 2.6, 4.5, phone.z),
    parts: [back(phone.x, phone.y, 2, 3.6, phone.z)],
  },
];
