/**
 * Nội dung trong Nhà của Tuấn.
 *
 * Thêm ảnh: chép ảnh vào public/media/tuan/ rồi ghi đường dẫn và mô tả vào PHOTOS.
 * Ảnh đầu tiên là chân dung lớn ở phòng khách, bốn ảnh sau treo cạnh đó.
 */
export const PHOTOS: { src: string; alt: string }[] = [
  {
    src: '/media/tuan/chan-dung.webp',
    alt: 'Tuấn ngồi bên bờ sông, phía sau là thành phố lên đèn',
  },
  { src: '/media/tuan/hoang-hon.webp', alt: 'Tuấn đứng ngắm hoàng hôn bên mặt nước' },
  { src: '/media/tuan/ao-do.webp', alt: 'Tuấn mặc sơ mi đỏ đô, chụp ảnh trước gương' },
  { src: '/media/tuan/ho-thong.webp', alt: 'Tuấn quàng khăn ngồi dưới tán thông bên hồ' },
  { src: '/media/tuan/dao-pho.webp', alt: 'Tuấn dang tay trước một dãy hàng quán' },
];

/** Góc riêng: sở thích, câu chuyện, mục tiêu. Để trống thì hiện khung chờ. */
export const STORY: { title: string; text: string }[] = [
  {
    title: 'Hai công việc, một niềm vui',
    text: 'Tôi từng làm front-end ở công ty phần mềm và đứng lớp dạy web. Đến giờ tôi vẫn làm cả hai: viết sản phẩm và dạy người khác viết sản phẩm.',
  },
  {
    title: 'Tôi đang dồn sức cho',
    text: 'Arka Interactive, và những học viên đang đi từ bài học đầu tiên đến dự án thật.',
  },
  {
    title: 'Ngoài giờ làm',
    text: 'Hoàng hôn bên mặt nước, một ngày gió ở biển, và thành phố lúc lên đèn.',
  },
];

/** Công cụ lên lịch và đăng bài của Tuấn: trong nút Web liên kết và trong máy tính ở phòng. */
export const SOCIAL = { name: 'TT Social', url: 'https://social.tuanmentor.com' };

/** Các web khác, nằm trong nút Web liên kết trên thanh menu. Có web mới thì thêm một dòng. */
export const LINKS = [
  { ...SOCIAL, vi: 'Lên lịch và đăng bài lên mọi kênh', en: 'Schedule and post to every channel' },
  {
    name: 'Arka Interactive',
    url: 'https://arkainteractive.click',
    vi: 'Biến kịch bản thành video hoạt hình',
    en: 'Turn a script into an animated video',
  },
];

export const ABOUT = [
  'Tôi là lập trình viên và cũng là giảng viên.',
  'Tôi phát triển sản phẩm AI, app di động và hệ thống web, từ ý tưởng đến khi có người dùng. Song song với đó, tôi dạy và dẫn dắt thế hệ lập trình viên mới.',
];

export const WINS = [
  {
    n: '3.000+',
    label: 'Học viên trên hệ thống LMS',
    note: 'Tôi tham gia xây dựng cùng nhóm phát triển.',
  },
  {
    n: '300+',
    label: 'Người dùng app học tiếng Trung',
    note: 'Sản phẩm học ngoại ngữ do tôi phát triển.',
  },
  {
    n: '100+',
    label: 'Khách hàng của Arka Interactive',
    note: 'Ứng dụng AI biến kịch bản thành video hoạt hình.',
  },
];

export interface Service {
  /** Tên icon Lucide; thêm icon mới thì thêm cả vào GLYPHS trong scripts/nha/icons.ts. */
  icon: string;
  /** Tên ngắn trên màn hình dịch vụ trong phòng. */
  short: string;
  /** Tên và vài câu nói thêm. */
  vi: [string, string];
  en: [string, string];
}
/** Dịch vụ, dùng chung cho trang chủ, màn hình trong phòng, máy tính và mẫu liên hệ. */
export const SERVICES: Service[] = [
  {
    icon: 'PanelsTopLeft',
    short: 'Làm web',
    vi: ['Thiết kế website', 'Website doanh nghiệp, bán hàng và đặt lịch.'],
    en: ['Website development', 'Business websites, online stores and booking.'],
  },
  {
    icon: 'Smartphone',
    short: 'Làm app',
    vi: ['Ứng dụng di động', 'Ứng dụng iOS và Android, từ giao diện đến phát hành.'],
    en: ['Mobile apps', 'iOS and Android apps, from interface to release.'],
  },
  {
    icon: 'LayoutDashboard',
    short: 'Phần mềm',
    vi: ['Phần mềm quản lý', 'Quản trị, phân quyền và báo cáo theo quy trình riêng.'],
    en: ['Management software', 'Administration, permissions and reporting for your process.'],
  },
  {
    icon: 'BrainCircuit',
    short: 'Làm AI',
    vi: ['Giải pháp AI', 'Trợ lý AI, tạo nội dung và tự động hóa công việc.'],
    en: ['AI solutions', 'AI assistants, content generation and automation.'],
  },
  {
    icon: 'Lightbulb',
    short: 'Tư vấn',
    vi: ['Tư vấn công nghệ', 'Lựa chọn giải pháp, công nghệ và lộ trình triển khai.'],
    en: ['Technology consulting', 'Choosing the solution, the technology and the roadmap.'],
  },
  {
    icon: 'Wrench',
    short: 'Việc khác',
    vi: ['Yêu cầu khác', 'Bảo trì, nâng cấp và kết nối hệ thống sẵn có.'],
    en: ['Other requests', 'Maintaining, upgrading and connecting existing systems.'],
  },
];

/** Các bước làm việc với khách. */
export const STEPS: { vi: [string, string]; en: [string, string] }[] = [
  {
    vi: ['Trao đổi nhu cầu', 'Tìm hiểu mục tiêu và phạm vi công việc.'],
    en: ['Discuss', 'Understanding your goals and the scope.'],
  },
  {
    vi: ['Báo giá', 'Thống nhất hạng mục và chi phí trước khi bắt đầu.'],
    en: ['Quote', 'Agreeing on scope and cost before work begins.'],
  },
  {
    vi: ['Thực hiện', 'Cập nhật tiến độ và nhận góp ý theo từng phần.'],
    en: ['Build', 'Regular updates, with your feedback on each part.'],
  },
  {
    vi: ['Bàn giao', 'Đưa vào vận hành và hướng dẫn sử dụng.'],
    en: ['Deliver', 'Going live, with guidance on how to use it.'],
  },
];

/**
 * Câu hỏi gửi Bíp. Câu nào để trống phần trả lời thì không hiện trên trang:
 * điền cả tiếng Việt và tiếng Anh là tự hiện.
 */
export const FAQ: { vi: [string, string]; en: [string, string] }[] = [
  {
    vi: [
      'Không rành công nghệ có làm việc được không?',
      'Được. Bạn mô tả công việc và mục tiêu, Tuấn đề xuất giải pháp kỹ thuật phù hợp.',
    ],
    en: [
      'Do I need technical knowledge?',
      'No. Describe your work and goals, and Tuấn will propose a suitable technical solution.',
    ],
  },
  {
    vi: [
      'Chi phí được tính thế nào?',
      'Chi phí tùy theo phạm vi công việc và được báo trước khi bắt đầu.',
    ],
    en: [
      'How is the cost calculated?',
      'It depends on the scope and is quoted before work begins.',
    ],
  },
  {
    vi: [
      'Có nhận nâng cấp hệ thống có sẵn không?',
      'Có. Tuấn xem hiện trạng rồi đề xuất sửa chữa, nâng cấp hoặc xây dựng lại.',
    ],
    en: [
      'Do you upgrade existing systems?',
      'Yes. Tuấn reviews the current state, then recommends a fix, an upgrade or a rebuild.',
    ],
  },
  {
    vi: [
      'Nên chọn website hay ứng dụng?',
      'Tùy vào khách hàng và mục tiêu của bạn. Tuấn tư vấn hướng phù hợp trước khi triển khai.',
    ],
    en: [
      'Should I choose a website or an app?',
      'It depends on your customers and goals. Tuấn will advise on the right option first.',
    ],
  },
  { vi: ['Thời gian thực hiện bao lâu?', ''], en: ['How long does it take?', ''] },
  { vi: ['Chính sách bảo hành thế nào?', ''], en: ['Is there support after delivery?', ''] },
  { vi: ['Có được nhận mã nguồn không?', ''], en: ['Do I get the source code?', ''] },
];

/** Công nghệ theo nhóm, dùng chung cho trang chủ, kệ đồ và máy tính trong phòng. Tên mạnh nhất đứng trước. */
export const SKILLS: [string, string[]][] = [
  ['AI', ['Claude', 'GPT', 'Gemini', 'MCP', 'LangChain', 'PyTorch', 'Whisper', 'Python']],
  ['Di động, desktop', ['Flutter', 'React Native', 'Swift', 'Kotlin', 'Firebase', 'Electron']],
  ['Giao diện web', ['React', 'Next.js', 'TypeScript', 'three.js', 'Astro', 'Tailwind CSS']],
  [
    'Máy chủ, dữ liệu',
    ['Go', 'Node.js', 'NestJS', 'Java', 'PostgreSQL', 'MongoDB', 'Redis', 'Kafka'],
  ],
  ['Công cụ', ['AWS', 'Docker', 'Kubernetes', 'Cloudflare', 'GitHub Actions', 'Figma']],
];

/**
 * Tiểu sử: quê quán, trường học, vì sao theo nghề, mục tiêu. Đang trống nên chưa hiện.
 * Thêm một dòng là tự hiện trên tường và trong bảng, ví dụ: ['Quê quán', 'Hà Nội'].
 */
export const LIFE: [string, string][] = [];
