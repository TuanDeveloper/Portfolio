/**
 * Dự án trong portfolio.
 *
 * Hai dự án đào tạo dùng hình minh họa vẽ lại (mocks.ts), không dùng ảnh chụp màn hình.
 */
type Text = { vi: string; en: string };
type List = { vi: string[]; en: string[] };

export interface Project {
  id: 'arka' | 'mobile' | 'platform';
  slug: Text;
  title: Text;
  kind: Text;
  summary: Text;
  role: Text;
  stack: string[];
  url?: string;
  overview: Text;
  done: List;
  tech: { title: Text; text: Text }[];
  /** Ghi chú cho dự án công ty. */
  private?: boolean;
}

export const PROJECTS: Project[] = [
  {
    id: 'mobile',
    slug: { vi: 'app-hoc-vien', en: 'student-app' },
    title: { vi: 'App học viên', en: 'Student mobile app' },
    kind: { vi: 'App di động · iOS và Android', en: 'Mobile app · iOS and Android' },
    summary: {
      vi: 'App học tập cho một hệ thống đào tạo: xem bài giảng, làm bài tập, quiz trên lớp và theo dõi lịch học. Tôi làm toàn bộ phần app.',
      en: 'A learning app for a training organisation: lessons, homework, in-class quizzes and schedules. I built the entire app myself.',
    },
    role: { vi: 'Một mình làm toàn bộ app', en: 'Sole developer of the app' },
    stack: ['Flutter', 'Dart', 'Riverpod', 'go_router', 'Dio', 'Firebase', 'Socket.IO'],
    private: true,
    overview: {
      vi: 'Học viên cần học và nộp bài ngay trên điện thoại, dùng chung tài khoản với hệ thống web. Tôi dựng app từ dự án trống: giao diện, điều hướng, kết nối API, thông báo đẩy, kiểm thử và ký bản phát hành.',
      en: 'Students needed to study and hand in work from their phones, using the same account as the web platform. I built the app from an empty project: interface, navigation, API integration, push notifications, tests and release signing.',
    },
    done: {
      vi: [
        'Luồng học theo môn, buổi và bài, gồm video, bài đọc và quiz',
        'Làm và nộp bài tập, xem tài liệu, slide và flashcard trong app',
        'Quiz trên lớp theo thời gian thực',
        'Lịch học, chuyên cần, kết quả và lịch thi',
        'Gửi đơn, xin nghỉ và xem học phí',
        'Thông báo đẩy và tiện ích nhanh trên trang chủ',
      ],
      en: [
        'Course, session and lesson flow with video, reading and quizzes',
        'Homework, documents, slides and flashcards inside the app',
        'Real-time in-class quizzes',
        'Schedule, attendance, results and exam dates',
        'Requests, leave and tuition',
        'Push notifications and quick widgets on the home screen',
      ],
    },
    tech: [
      {
        title: { vi: 'Chia theo chức năng', en: 'Organised by feature' },
        text: {
          vi: 'Hơn 20 nhóm chức năng, mỗi nhóm tách riêng dữ liệu, xử lý và giao diện. Thêm màn mới không phải động vào phần cũ.',
          en: 'More than 20 feature modules, each separating data, logic and interface. New screens can be added without touching existing ones.',
        },
      },
      {
        title: { vi: 'Chịu được mạng yếu', en: 'Built for unreliable networks' },
        text: {
          vi: 'Phiên đăng nhập tự làm mới, tệp đang tải lên được gửi lại khi cần, và lỗi hiện bằng câu dễ hiểu.',
          en: 'Sessions refresh on their own, uploads are retried when needed, and errors are shown in plain language.',
        },
      },
      {
        title: { vi: 'Có kiểm thử', en: 'Tested' },
        text: {
          vi: 'Bộ kiểm thử đi theo cấu trúc chức năng, cùng quy tắc phân tích mã chặt, để sửa nhanh mà vẫn yên tâm.',
          en: 'The test suite mirrors the feature structure and runs alongside strict static analysis, so changes stay quick and safe.',
        },
      },
    ],
  },
  {
    id: 'platform',
    slug: { vi: 'nen-tang-dao-tao', en: 'training-platform' },
    title: { vi: 'Nền tảng quản lý đào tạo', en: 'Training management platform' },
    kind: { vi: 'Hệ thống web · Làm cùng nhóm', en: 'Web platform · Team project' },
    summary: {
      vi: 'Hệ thống LMS cho giảng viên, quản trị và học viên. Tôi tham gia web quản trị, web học viên, API và dịch vụ chăm sóc học viên.',
      en: 'An LMS for teachers, administrators and students. I contributed to the admin web app, the student web app, the API and the student care service.',
    },
    role: {
      vi: 'Thành viên nhóm phát triển, full-stack',
      en: 'Full-stack member of the development team',
    },
    stack: ['Next.js', 'React', 'TypeScript', 'NestJS', 'MongoDB', 'Go', 'Socket.IO', 'Ant Design'],
    private: true,
    overview: {
      vi: 'Đây là hệ thống lớn do nhiều người cùng xây. Phần của tôi thường đi trọn một tính năng: từ API, phân quyền đến màn hình cho giảng viên và học viên.',
      en: 'This is a large system built by many people. My work usually covers a feature end to end: the API, its permissions, and the screens for teachers and students.',
    },
    done: {
      vi: [
        'Giao bài tập theo nhóm, hẹn giờ và nhập câu hỏi từ Excel',
        'Quy trình duyệt và chốt điểm',
        'Phân quyền chi tiết theo vai trò và phạm vi',
        'Trang chủ mới và tìm kiếm toàn trang cho học viên',
        'Thông báo mở thẳng tới đúng việc cần làm',
        'API phục vụ app di động',
      ],
      en: [
        'Group homework with scheduling and Excel question import',
        'Grade approval and finalisation workflow',
        'Fine-grained permissions by role and scope',
        'New student home page and site-wide search',
        'Notifications that open the exact task to do',
        'APIs for the mobile app',
      ],
    },
    tech: [
      {
        title: { vi: 'Làm trọn tính năng', en: 'Features end to end' },
        text: {
          vi: 'Cùng một tính năng, tôi làm cả phía máy chủ lẫn hai giao diện, nên dữ liệu và cách hiển thị luôn khớp.',
          en: 'For a given feature I work on the server and both interfaces, so the data and what people see stay consistent.',
        },
      },
      {
        title: { vi: 'Gọn cho người dùng hằng ngày', en: 'Tidy for daily users' },
        text: {
          vi: 'Bảng duyệt hiện nhiều dòng hơn, menu gọn theo quyền, thông báo viết bằng câu dễ hiểu.',
          en: 'Review tables show more rows, menus adapt to permissions, and messages are written in plain language.',
        },
      },
      {
        title: { vi: 'Phối hợp nhiều dịch vụ', en: 'Working across services' },
        text: {
          vi: 'Tính năng đi qua nhiều dịch vụ viết bằng TypeScript và Go, trong một nhóm có quy trình nhánh và review.',
          en: 'Features cross services written in TypeScript and Go, within a team that works through branches and reviews.',
        },
      },
    ],
  },
  {
    id: 'arka',
    slug: { vi: 'arka-interactive', en: 'arka-interactive' },
    title: { vi: 'Arka Interactive', en: 'Arka Interactive' },
    kind: {
      vi: 'Sản phẩm AI · Desktop, máy chủ, website',
      en: 'AI product · Desktop, server, website',
    },
    summary: {
      vi: 'Ứng dụng biến kịch bản thành video hoạt hình hoàn chỉnh. AI dựng cảnh và vẽ nhân vật bằng code, lồng giọng clone, thêm phụ đề và nhạc, ngay trên máy người dùng. Hiện có hơn 100 khách hàng.',
      en: 'An app that turns a script into a finished animated video. AI builds the scenes and draws characters in code, narrates with a cloned voice, and adds captions and music, all on the user’s own computer. Over 100 customers so far.',
    },
    role: { vi: 'Người phát triển chính', en: 'Lead developer' },
    stack: ['Claude', 'Electron', 'Node.js', 'NestJS', 'MySQL', 'Astro', 'three.js', 'Python'],
    url: 'https://arkainteractive.click',
    overview: {
      vi: 'Làm một video hoạt hình có lời kể thường cần người viết, người vẽ, người đọc và người dựng. Arka Interactive gom các việc đó vào một ứng dụng: người dùng dán kịch bản, chọn phong cách và giọng, rồi theo dõi AI làm từng cảnh. Xong video vẫn sửa được trong trình chỉnh sửa có timeline.',
      en: 'A narrated animation usually needs a writer, an illustrator, a voice and an editor. Arka Interactive brings those jobs into one app: paste a script, choose a style and a voice, then watch AI build it scene by scene. The finished video can still be changed in a timeline editor.',
    },
    done: {
      vi: [
        'Ứng dụng desktop cho Windows và macOS, có bộ cài riêng',
        'Quy trình AI làm video với 25 phong cách, có bước dừng để người dùng duyệt',
        'Clone giọng và căn phụ đề tiếng Việt theo từng từ',
        'Trình chỉnh sửa có timeline, chuyển cảnh, bộ lọc màu và phụ đề sửa được',
        'Máy chủ tài khoản, mã kích hoạt và trang quản trị',
        'Website song ngữ có cảnh 3D và trợ lý chat',
      ],
      en: [
        'Desktop app for Windows and macOS, each with its own installer',
        'AI video workflow with 25 styles and pauses for the user to approve',
        'Voice cloning and word-level Vietnamese caption alignment',
        'Timeline editor with transitions, colour filters and editable captions',
        'Account server, activation codes and an admin area',
        'Bilingual website with a 3D scene and a chat assistant',
      ],
    },
    tech: [
      {
        title: { vi: 'AI chạy theo quy trình', en: 'AI that follows a workflow' },
        text: {
          vi: 'Claude nhận kịch bản và làm theo bộ hướng dẫn riêng của từng phong cách. Mỗi bước báo tiến độ, và người dùng nhắn thêm để sửa đúng cảnh mình muốn.',
          en: 'Claude takes the script and follows a dedicated guide for each style. Every step reports progress, and the user can send a message to change exactly the scene they want.',
        },
      },
      {
        title: { vi: 'Xử lý nặng ở máy người dùng', en: 'Heavy work stays local' },
        text: {
          vi: 'Giọng đọc, căn chữ và dựng hình chạy tại chỗ. Mô hình tải nền có tiến độ, nên người dùng mở ứng dụng là bắt đầu được.',
          en: 'Voice, alignment and rendering run on the user’s machine. Models download in the background with progress, so people can start as soon as the app opens.',
        },
      },
      {
        title: { vi: 'Hình vẽ bằng code', en: 'Pictures drawn in code' },
        text: {
          vi: 'Nhân vật và bối cảnh được sinh ra dưới dạng code nên sửa được từng chi tiết. Bản xem trước và bản xuất dùng chung một engine nên khớp nhau.',
          en: 'Characters and scenes are generated as code, so every detail can be edited. Preview and export share one engine, so they match.',
        },
      },
    ],
  },
];

/** Phim do Arka Interactive dựng (không gồm video mẫu của dự án mã nguồn mở khác). */
export const FILMS = [
  { id: 'meo-hop-giay', vi: 'Meme sôi động', en: 'Lively meme' },
  { id: 'phim-2d', vi: 'Phim 2D minh họa', en: 'Illustrated 2D film' },
  { id: 'motion-graphic', vi: 'Motion graphic', en: 'Motion graphic' },
  { id: 'bang-trang', vi: 'Bảng trắng', en: 'Whiteboard' },
] as const;

/** Màu quầng sáng của từng dự án (biến --tone của thẻ). */
export const TONES: Record<Project['id'], string> = {
  arka: '--tone: var(--color-violet)',
  mobile: '--tone: var(--color-mint)',
  platform: '--tone: var(--color-warm)',
};
