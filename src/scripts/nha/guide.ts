/** Robot Bíp: trả lời bằng câu soạn sẵn, chọn theo từ khóa. */
import type { Station } from './stations';

export interface Reply {
  text: string;
  go?: Station['id'] | 'front' | 'all' | 'door';
}
const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Xếp từ cụ thể đến chung: câu khớp trước thì thắng. */
const RULES: [string[], Reply][] = [
  [
    ['game', 'choi game', 'phong game', 'ban sung', 'choi'],
    { text: 'Phòng game ở sau cánh cửa bên trái. Tôi dẫn bạn tới đó.', go: 'door' },
  ],
  [
    ['tt social', 'social', 'dang bai', 'len lich', 'mang xa hoi'],
    {
      text: 'TT Social giúp viết một lần, lên lịch và đăng lên mọi kênh. Bạn bấm biểu tượng TT Social trong máy tính của Tuấn.',
      go: 'desk',
    },
  ],
  [
    [
      'dich vu',
      'nhan lam',
      'tu van',
      'bao gia',
      'gia',
      'lam web',
      'lam website',
      'website',
      'lam app',
      'lam ung dung',
      'lam ai',
      'phan mem',
      'sua loi',
      'nang cap',
      'thue',
    ],
    {
      text: 'Tuấn nhận làm web, app, ứng dụng AI, phần mềm quản lý và tư vấn công nghệ. Bấm vào việc bạn cần trên màn hình, rồi kể vài dòng là được.',
      go: 'services',
    },
  ],
  [
    ['ky nang', 'cong nghe', 'ngon ngu', 'stack', 'ke sach', 'thanh tuu', 'thanh tich'],
    { text: 'Kỹ năng và thành tựu của Tuấn nằm trên kệ đồ công nghệ.', go: 'skills' },
  ],
  [
    [
      'khach',
      'bang khach',
      'khach ghe',
      'ai dang o day',
      'so khach',
      'loi chuc',
      'chuc',
      'ky ten',
      'chu ky',
    ],
    {
      text: 'Bảng khách ở bên trái phòng. Bạn bấm Để lại lời chúc để viết và ký tên.',
      go: 'guests',
    },
  ],
  [['toan canh', 'ca phong'], { text: 'Toàn cảnh căn phòng đây.', go: 'all' }],
  [['ra ngoai', 'mat tien', 'thoat'], { text: 'Mình ra ngoài ngắm nhà nhé.', go: 'front' }],
  [
    [
      'qua trinh',
      'kinh nghiem',
      'cong ty',
      'lam o dau',
      'rikkei',
      'rikkeisoft',
      'tma',
      'misa',
      'mindx',
      'nghe nghiep',
    ],
    {
      text: 'Tuấn từng làm ở MindX, MISA, TMA và đang ở Rikkei. Logo các nơi treo ở góc phải phòng.',
      go: 'all',
    },
  ],
  [
    [
      'lien he',
      'hop tac',
      'zalo',
      'email',
      'facebook',
      'discord',
      'tiktok',
      'github',
      'linkedin',
      'gap tuan',
      'nhan tin',
      'so dien thoai',
      'goi',
    ],
    {
      text: 'Các kênh liên hệ ở trụ kính cạnh bàn làm việc. Bấm biểu tượng nào là sang thẳng kênh đó.',
      go: 'contact',
    },
  ],
  [
    [
      'may tinh',
      'ban lam viec',
      'du an',
      'san pham',
      'arka',
      'flutter',
      'mobile',
      'di dong',
      'app',
      'lms',
    ],
    { text: 'Các dự án nằm trong máy tính của Tuấn. Mời bạn ngồi vào bàn!', go: 'desk' },
  ],
  [
    ['tieu su', 'gioi thieu', 'tuan la ai', 'ai la tuan', 've tuan', 'xem anh', 'tuan'],
    { text: 'Ảnh và tiểu sử của Tuấn ở ngay trên đầu giường.', go: 'bio' },
  ],
  [
    ['ban la ai', 'robot', 'bip', 'chatgpt', 'ai that'],
    { text: 'Tôi là Bíp, robot dẫn đường. Tôi trả lời bằng câu soạn sẵn, chưa phải AI thật.' },
  ],
  [['xin chao', 'hello', 'chao', 'hi', 'alo'], { text: 'Chào bạn! Bạn muốn xem góc nào trước?' }],
  [
    ['dieu khien', 'di chuyen', 'huong dan', 'giup', 'lam gi'],
    {
      text: 'Bấm các nút ở dưới để tới từng góc. Bạn cũng có thể bấm xuống sàn để đi, hoặc vuốt ngang trên điện thoại.',
    },
  ],
];

export function answer(input: string): Reply {
  const s = ` ${plain(input)} `;
  for (const [keys, reply] of RULES)
    if (keys.some((k) => s.includes(` ${k} `))) return { ...reply };
  return { text: 'Câu này tôi chưa trả lời được. Bạn thử một trong các gợi ý dưới đây nhé.' };
}
