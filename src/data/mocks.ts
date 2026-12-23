/**
 * Hình minh họa cho dự án công ty: vẽ lại hoàn toàn, dữ liệu bịa, không có logo hay tên thật.
 * Trả về chuỗi SVG để chèn thẳng vào trang.
 */
type Lang = 'vi' | 'en';
export interface MockColors {
  bg: string;
  card: string;
  line: string;
  text: string;
  dim: string;
  brand: string;
  accent: string;
  sun: string;
  on: string;
}
const CSS_COLORS: MockColors = {
  bg: '#0b1218',
  card: '#17222a',
  line: '#2c3a45',
  text: '#ffffff',
  dim: '#a7b1ba',
  brand: 'var(--color-violet)',
  accent: '#7cc1fe',
  sun: '#ea9e15',
  on: '#ffffff',
};

const rect = (x: number, y: number, w: number, h: number, r: number, fill: string, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const text = (x: number, y: number, s: string, size: number, fill: string, w = 600, anchor = '') =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${w}" fill="${fill}"${anchor ? ` text-anchor="${anchor}"` : ''}>${s}</text>`;
const wrap = (w: number, h: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="var(--font-text), 'Segoe UI', system-ui, sans-serif" aria-hidden="true">${body}</svg>`;

export type PhoneScreen = 'home' | 'lesson' | 'quiz' | 'schedule' | 'grades';

/** Màu cố định cho ảnh trong cảnh 3D (ảnh không đọc được biến CSS). */
export const FIXED_COLORS: MockColors = { ...CSS_COLORS, brand: '#1d59fd' };

/** Bản nền trắng, nhấn cam cho ô LMS ở trang chủ. */
export const ORANGE_COLORS: MockColors = {
  bg: '#ffffff',
  card: '#f3f5f7',
  line: '#dbe0e5',
  text: '#0f171d',
  dim: '#5b6670',
  brand: '#ff4c22',
  accent: '#0f171d',
  sun: '#ffae98',
  on: '#ffffff',
};

export const toDataUri = (svg: string) =>
  `data:image/svg+xml,${encodeURIComponent(svg.replace('var(--font-text), ', ''))}`;

export function phone(screen: PhoneScreen, lang: Lang, c: MockColors = CSS_COLORS): string {
  const v = lang === 'vi';
  let b = rect(0, 0, 360, 640, 0, c.bg);
  if (screen === 'home') {
    b += text(24, 62, v ? 'Chào buổi sáng' : 'Good morning', 14, c.dim, 400);
    b += text(24, 90, v ? 'Hôm nay học gì?' : 'What’s on today?', 23, c.text, 800);
    b += rect(24, 114, 312, 136, 22, c.brand);
    b += text(44, 148, v ? 'Tiếp tục học' : 'Continue learning', 13, c.on, 600);
    b += text(44, 176, v ? 'Lập trình giao diện' : 'Interface programming', 19, c.on, 800);
    b += rect(44, 210, 190, 8, 4, c.on, 'opacity=".3"') + rect(44, 210, 124, 8, 4, c.on);
    b += `<circle cx="292" cy="182" r="24" fill="${c.on}"/><path d="M285 171l17 11-17 11z" fill="${c.brand}"/>`;
    const days = v ? ['T2', 'T3', 'T4', 'T5', 'T6'] : ['Mo', 'Tu', 'We', 'Th', 'Fr'];
    days.forEach((d, i) => {
      const x = 24 + i * 64;
      b += rect(x, 272, 56, 68, 16, i === 2 ? c.accent : c.card);
      const f = i === 2 ? '#06121a' : c.dim;
      b += text(x + 28, 298, d, 12, f, 600, 'middle');
      b += text(x + 28, 324, String(12 + i), 18, i === 2 ? '#06121a' : c.text, 800, 'middle');
    });
    b += text(24, 378, v ? 'Việc cần làm' : 'To do', 16, c.text, 800);
    (v
      ? [
          ['Bài tập buổi 8', 'Hạn 21:00'],
          ['Quiz trên lớp', '10 câu'],
          ['Ôn flashcard', '24 thẻ'],
        ]
      : [
          ['Session 8 homework', 'Due 9 pm'],
          ['In-class quiz', '10 questions'],
          ['Flashcard review', '24 cards'],
        ]
    ).forEach(([t, s], i) => {
      const y = 396 + i * 74;
      b += rect(24, y, 312, 62, 18, c.card);
      b += rect(38, y + 13, 36, 36, 11, [c.brand, c.accent, c.sun][i]!, 'opacity=".9"');
      b += text(88, y + 28, t!, 14, c.text, 700) + text(88, y + 47, s!, 12, c.dim, 400);
    });
  } else if (screen === 'lesson') {
    b += text(24, 66, v ? 'Buổi 8 · Bài 3' : 'Session 8 · Lesson 3', 13, c.dim, 400);
    b += text(24, 94, v ? 'Bố cục linh hoạt' : 'Flexible layouts', 23, c.text, 800);
    b += rect(24, 118, 312, 176, 20, c.card);
    b +=
      rect(48, 146, 88, 88, 12, c.brand) +
      rect(148, 146, 74, 40, 10, c.accent) +
      rect(148, 194, 74, 40, 10, c.sun) +
      rect(234, 146, 78, 88, 12, c.line);
    b +=
      rect(44, 264, 272, 6, 3, c.line) +
      rect(44, 264, 120, 6, 3, c.accent) +
      `<circle cx="164" cy="267" r="8" fill="${c.text}"/>`;
    const tabs = v ? ['Video', 'Bài đọc', 'Quiz'] : ['Video', 'Reading', 'Quiz'];
    tabs.forEach((t, i) => {
      b += rect(24 + i * 106, 314, 98, 38, 19, i ? c.card : c.brand);
      b += text(73 + i * 106, 338, t, 13, i ? c.dim : c.on, 700, 'middle');
    });
    [0, 1, 2].forEach((i) => {
      const y = 374 + i * 78;
      b += rect(24, y, 312, 64, 18, c.card);
      b += `<circle cx="56" cy="${y + 32}" r="15" fill="${i ? 'none' : c.accent}" stroke="${i ? c.line : c.accent}" stroke-width="3"/>`;
      if (!i)
        b += `<path d="M49 ${y + 32}l5 6 10-11" fill="none" stroke="#06121a" stroke-width="3" stroke-linecap="round"/>`;
      b += text(
        86,
        y + 29,
        (v ? ['Trục chính', 'Căn chỉnh', 'Thực hành'] : ['Main axis', 'Alignment', 'Practice'])[i]!,
        14,
        c.text,
        700,
      );
      b += text(86, y + 48, ['06:20', '08:45', '12:10'][i]!, 12, c.dim, 400);
    });
  } else if (screen === 'schedule') {
    b += text(24, 66, v ? 'Tuần này' : 'This week', 13, c.dim, 400);
    b += text(24, 94, v ? 'Lịch học' : 'Schedule', 25, c.text, 800);
    ['08:00', '10:00', '13:30', '15:30', '19:00'].forEach((t, i) => {
      const y = 122 + i * 98;
      const col = [c.brand, c.accent, c.sun][i % 3]!;
      b +=
        text(24, y + 24, t, 13, c.dim, 600) +
        rect(84, y, 252, 82, 18, c.card) +
        rect(84, y + 16, 5, 50, 3, col);
      b += text(
        106,
        y + 36,
        (v
          ? ['Giao diện web', 'Cơ sở dữ liệu', 'Thực hành', 'Dự án nhóm', 'Ôn tập']
          : ['Web interfaces', 'Databases', 'Practice', 'Group project', 'Review'])[i]!,
        16,
        c.text,
        700,
      );
      b += text(106, y + 59, `${v ? 'Buổi' : 'Session'} ${i + 4}`, 13, c.dim, 400);
    });
  } else if (screen === 'grades') {
    b += rect(24, 40, 34, 34, 10, c.brand) + text(70, 64, 'LMS', 20, c.text, 800);
    b += text(24, 118, v ? 'Duyệt điểm' : 'Grade review', 25, c.text, 800);
    (v ? ['Chờ duyệt', 'Đã duyệt'] : ['Pending', 'Approved']).forEach((t, i) => {
      b +=
        rect(24 + i * 160, 140, 152, 78, 18, c.card) + text(40 + i * 160, 170, t, 13, c.dim, 600);
      b +=
        rect(40 + i * 160, 190, 120, 9, 5, c.line) +
        rect(40 + i * 160, 190, i ? 84 : 40, 9, 5, i ? c.accent : c.sun);
    });
    for (let i = 0; i < 6; i++) {
      const y = 236 + i * 64;
      b +=
        rect(24, y, 312, 54, 16, c.card) +
        `<circle cx="54" cy="${y + 27}" r="14" fill="${[c.brand, c.accent, c.sun][i % 3]}"/>`;
      b += text(
        80,
        y + 32,
        `${v ? 'Học viên' : 'Student'} ${String.fromCharCode(65 + i)}`,
        15,
        c.text,
        600,
      );
      b +=
        rect(212, y + 22, 104, 10, 5, c.line) +
        rect(212, y + 22, 50 + ((i * 29) % 50), 10, 5, c.brand);
    }
  } else {
    b += text(24, 66, v ? 'Quiz trên lớp' : 'In-class quiz', 13, c.dim, 400);
    b += text(24, 94, v ? 'Câu 4 / 10' : 'Question 4 / 10', 23, c.text, 800);
    b += rect(24, 114, 312, 8, 4, c.line) + rect(24, 114, 125, 8, 4, c.accent);
    b += `<circle cx="180" cy="204" r="50" fill="none" stroke="${c.line}" stroke-width="9"/><circle cx="180" cy="204" r="50" fill="none" stroke="${c.sun}" stroke-width="9" stroke-linecap="round" stroke-dasharray="210 315" transform="rotate(-90 180 204)"/>`;
    b += text(180, 214, '18', 30, c.text, 800, 'middle');
    b += text(24, 304, v ? 'Thuộc tính nào đổi' : 'Which property changes', 18, c.text, 800);
    b += text(24, 330, v ? 'hướng của trục chính?' : 'the main axis direction?', 18, c.text, 800);
    ['align-items', 'flex-direction', 'justify-content', 'flex-wrap'].forEach((t, i) => {
      const y = 354 + i * 62;
      const on = i === 1;
      b += rect(24, y, 312, 50, 16, on ? c.brand : c.card, on ? '' : `stroke="${c.line}"`);
      b +=
        text(46, y + 31, 'ABCD'[i]!, 14, on ? c.on : c.dim, 800) +
        text(76, y + 31, t, 14, on ? c.on : c.text, 600);
    });
  }
  return wrap(360, 640, b);
}

/** Màn quản trị khổ ngang. */
export function dashboard(lang: Lang, c: MockColors = CSS_COLORS): string {
  const v = lang === 'vi';
  let b = rect(0, 0, 1200, 720, 0, c.bg) + rect(0, 0, 220, 720, 0, c.card);
  b += rect(28, 28, 34, 34, 10, c.brand) + text(76, 52, 'LMS', 20, c.text, 800);
  (v
    ? ['Tổng quan', 'Lớp học', 'Bài tập', 'Duyệt điểm', 'Học viên', 'Phân quyền']
    : ['Overview', 'Classes', 'Homework', 'Grade review', 'Students', 'Permissions']
  ).forEach((t, i) => {
    const y = 98 + i * 54;
    const on = i === 3;
    if (on) b += rect(16, y, 188, 44, 14, c.brand);
    b +=
      rect(34, y + 14, 16, 16, 5, on ? c.on : c.line) +
      text(64, y + 28, t, 15, on ? c.on : c.dim, 600);
  });
  b += text(256, 60, v ? 'Duyệt điểm môn học' : 'Course grade review', 27, c.text, 800);
  b +=
    rect(990, 32, 176, 46, 23, c.brand) +
    text(1078, 61, v ? 'Duyệt đã chọn' : 'Approve selected', 15, c.on, 700, 'middle');
  (v ? ['Chờ duyệt', 'Đã duyệt', 'Đã chốt'] : ['Pending', 'Approved', 'Finalised']).forEach(
    (t, i) => {
      const x = 256 + i * 310;
      const col = [c.sun, c.accent, c.brand][i]!;
      const part = [0.3, 0.55, 0.8][i]!;
      b += rect(x, 104, 290, 112, 20, c.card) + text(x + 24, 142, t, 16, c.dim, 600);
      b += rect(x + 24, 170, 242, 12, 6, c.line) + rect(x + 24, 170, 242 * part, 12, 6, col);
    },
  );
  b += rect(256, 240, 910, 450, 22, c.card);
  (v
    ? ['Học viên', 'Chuyên cần', 'Bài tập', 'Trạng thái']
    : ['Student', 'Attendance', 'Homework', 'Status']
  ).forEach((t, i) => {
    b += text([316, 610, 790, 970][i]!, 282, t, 14, c.dim, 700);
  });
  for (let i = 0; i < 6; i++) {
    const y = 306 + i * 62;
    b += `<path d="M256 ${y}H1166" stroke="${c.line}" stroke-opacity=".6"/>`;
    const tick = i < 3;
    b += rect(
      280,
      y + 21,
      20,
      20,
      6,
      tick ? c.brand : 'none',
      `stroke="${tick ? c.brand : c.line}" stroke-width="2"`,
    );
    b += `<circle cx="334" cy="${y + 31}" r="15" fill="${[c.brand, c.accent, c.sun][i % 3]}" opacity=".75"/>`;
    b += text(
      362,
      y + 36,
      `${v ? 'Học viên' : 'Student'} ${String.fromCharCode(65 + i)}`,
      16,
      c.text,
      600,
    );
    b +=
      rect(610, y + 26, 130, 10, 5, c.line) +
      rect(610, y + 26, 70 + ((i * 23) % 60), 10, 5, c.accent);
    b +=
      rect(790, y + 26, 130, 10, 5, c.line) +
      rect(790, y + 26, 60 + ((i * 37) % 70), 10, 5, c.brand);
    const st = i % 3;
    b += rect(970, y + 15, 118, 32, 16, [c.sun, c.accent, c.brand][st]!, 'opacity=".18"');
    b += text(
      1029,
      y + 36,
      (v ? ['Chờ duyệt', 'Đã duyệt', 'Đã chốt'] : ['Pending', 'Approved', 'Finalised'])[st]!,
      14,
      c.text,
      700,
      'middle',
    );
  }
  return wrap(1200, 720, b);
}
