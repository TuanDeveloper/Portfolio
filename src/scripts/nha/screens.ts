/**
 * Ba màn hình trên bàn, vẽ theo thời gian: gõ mã, chạy phim, chạy lệnh rồi lặp lại sau LOOP giây.
 * Trang chủ dùng bản ghi sẵn của các màn này (public/media/nha/may-*.webp).
 */
import { canvasTexture, font, rng } from './kit';

const MONO = 'Consolas, "Cascadia Mono", Menlo, monospace';
export const LOOP = 12;
/** Thời điểm mọi thứ đã viết xong, dùng khi máy tắt hiệu ứng. */
export const SCREEN_REST = 10.6;
/** Góc quay đủ `n` vòng trong một vòng lặp, để cuối khớp với đầu. */
const turn = (t: number, n: number) => (t / LOOP) * n * Math.PI * 2;

type Draw = (g: CanvasRenderingContext2D, w: number, h: number, t: number) => void;
function live(w: number, h: number, draw: Draw) {
  const map = canvasTexture(w, h, () => {});
  const g = (map.image as HTMLCanvasElement).getContext('2d')!;
  const paint = (t: number) => {
    draw(g, w, h, t % LOOP);
    map.needsUpdate = true;
  };
  return { map, paint };
}

/** Màn hình chính: trình soạn mã, bản xem trước và biểu đồ, chữ đọc được. */
export const workScreen = () =>
  live(3072, 1013, (g, w, h, t) => {
    g.fillStyle = '#0c1026';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#080b1c';
    g.fillRect(0, 0, w, 54);
    ['#ff6a5a', '#ffc04a', '#3fd07f'].forEach((c, i) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(34 + i * 34, 27, 10, 0, 7);
      g.fill();
    });
    g.fillStyle = '#aeb9e8';
    g.font = `600 26px ${MONO}`;
    g.fillText('tuan-mentor / src / studio.ts', 160, 36);
    // cây thư mục
    g.fillStyle = '#10152f';
    g.fillRect(0, 54, 400, h);
    [
      'src',
      '  agents',
      '    director.ts',
      '    voice.ts',
      '  scenes',
      '    render.ts',
      '  app',
      '    lesson.dart',
      '    quiz.dart',
      '  studio.ts',
      'package.json',
      'README.md',
    ].forEach((t, i) => {
      if (i === 9) {
        g.fillStyle = '#26336f';
        g.fillRect(0, 84 + i * 48, 400, 46);
      }
      g.fillStyle = i === 9 ? '#fff' : /\./.test(t) ? '#a9b4e4' : '#7cc1fe';
      g.font = `28px ${MONO}`;
      g.fillText(t, 34, 116 + i * 48);
    });
    // mã nguồn tô màu
    const code: [string, string][][] = [
      [
        ['import', '#ff8ac0'],
        [' { agent } ', '#dfe6ff'],
        ['from', '#ff8ac0'],
        [" './agents'", '#a5e88a'],
      ],
      [],
      [
        ['export async function', '#c79bff'],
        [' makeFilm', '#7cc1fe'],
        ['(script) {', '#dfe6ff'],
      ],
      [
        ['  const', '#c79bff'],
        [' scenes = ', '#dfe6ff'],
        ['await', '#ff8ac0'],
        [' agent.', '#dfe6ff'],
        ['split', '#7cc1fe'],
        ['(script)', '#dfe6ff'],
      ],
      [
        ['  const', '#c79bff'],
        [' voice = ', '#dfe6ff'],
        ['await', '#ff8ac0'],
        [' agent.', '#dfe6ff'],
        ['narrate', '#7cc1fe'],
        ['(scenes)', '#dfe6ff'],
      ],
      [],
      [
        ['  for', '#ff8ac0'],
        [' (', '#dfe6ff'],
        ['const', '#c79bff'],
        [' scene ', '#dfe6ff'],
        ['of', '#ff8ac0'],
        [' scenes) {', '#dfe6ff'],
      ],
      [
        ['    scene.art = ', '#dfe6ff'],
        ['await', '#ff8ac0'],
        [' agent.', '#dfe6ff'],
        ['draw', '#7cc1fe'],
        ['(scene)', '#dfe6ff'],
      ],
      [
        ['    scene.captions = ', '#dfe6ff'],
        ['align', '#7cc1fe'],
        ['(voice, scene)', '#dfe6ff'],
      ],
      [['  }', '#dfe6ff']],
      [],
      [['  // Khách duyệt từng cảnh trước khi xuất', '#7f8bbf']],
      [
        ['  await', '#ff8ac0'],
        [' review(scenes)', '#dfe6ff'],
      ],
      [
        ['  return', '#ff8ac0'],
        [' render', '#7cc1fe'],
        ['({ scenes, voice, fps: ', '#dfe6ff'],
        ['60', '#ffb870'],
        [' })', '#dfe6ff'],
      ],
      [['}', '#dfe6ff']],
    ];
    g.font = `34px ${MONO}`;
    // ba dòng đầu có sẵn, phần còn lại gõ dần rồi xóa để viết lại
    const KEEP = 3;
    const len = (l: [string, string][]) => l.reduce((n, [x]) => n + x.length, 0) + 1;
    const total = code.slice(KEEP).reduce((n, l) => n + len(l), 0);
    const typed = t < 9 ? t / 9 : t < 11 ? 1 : 1 - Math.min(1, (t - 11) / 0.8);
    let left = Math.round(total * typed);
    code.forEach((line, i) => {
      if (i >= KEEP && left <= 0 && typed < 1) return;
      const y = 124 + i * 54;
      const busy = i >= KEEP && left <= len(line) && typed < 1;
      if (busy) {
        g.fillStyle = '#1a2250';
        g.fillRect(400, y - 38, 1360, 52);
      }
      g.fillStyle = '#56619a';
      g.fillText(String(i + 1).padStart(2), 430, y);
      let x = 510;
      for (const [word, c] of line) {
        const cut = i < KEEP ? word : word.slice(0, Math.max(0, left));
        g.fillStyle = c;
        g.fillText(cut, x, y);
        x += g.measureText(cut).width;
        if (i >= KEEP) left -= word.length;
      }
      if (i >= KEEP) left--;
      if (busy || (i === code.length - 1 && t % 1 < 0.5)) {
        g.fillStyle = '#ff9d5c';
        g.fillRect(x + 3, y - 32, 17, 42);
      }
    });
    // bản xem trước
    const X = 1760;
    g.fillStyle = '#12183a';
    g.fillRect(X, 54, w - X, h);
    const sky = g.createLinearGradient(0, 100, 0, 620);
    sky.addColorStop(0, '#3a2c86');
    sky.addColorStop(0.65, '#e0658c');
    sky.addColorStop(1, '#ffbe7a');
    g.fillStyle = sky;
    g.beginPath();
    g.roundRect(X + 40, 96, 760, 470, 26);
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = '#fff0cf';
    g.beginPath();
    const k = t / LOOP;
    g.arc(X + 130 + 580 * k, 330 - Math.sin(k * Math.PI) * 120, 62, 0, 7);
    g.fill();
    const r = rng(6);
    for (let i = 0; i < 15; i++) {
      g.fillStyle = i % 2 ? '#241a52' : '#33256c';
      const q = 90 + r() * 190;
      g.fillRect(X + 30 + i * 54, 566 - q, 48, q);
      g.fillStyle = '#ffd98a';
      for (let f = 0; f * 40 + 30 < q; f++)
        if ((i * 7 + f * 5 + Math.floor(t / 1.5)) % 4 === 0)
          g.fillRect(X + 40 + i * 54 + (f % 2) * 16, 566 - q + 16 + f * 40, 11, 15);
    }
    g.restore();
    g.fillStyle = '#fff';
    g.font = font(40);
    g.fillText('Nhà của Tuấn', X + 74, 170);
    ['#8b6bff', '#ff7ab0', '#ffb870', '#6fe6c0'].forEach((c, k) => {
      g.fillStyle = c;
      for (let x = X + 40; x < X + 770;) {
        const l = 60 + r() * 150;
        g.beginPath();
        g.roundRect(x, 612 + k * 82, Math.min(l, X + 800 - x), 62, 12);
        g.fill();
        x += l + 10;
      }
    });
    g.fillStyle = '#fff';
    g.fillRect(X + 40 + 756 * k, 596, 6, 340);
    // cột AI
    const A = 2620;
    g.fillStyle = '#0e1330';
    g.fillRect(A, 54, w - A, h);
    g.fillStyle = '#fff';
    g.font = font(38);
    g.fillText('Trợ lý AI', A + 40, 124);
    ['Chia 6 cảnh', 'Vẽ nhân vật', 'Lồng giọng'].forEach((name, i) => {
      const done = Math.min(1, Math.max(0, (t - i * 3.4) / 3.2));
      g.fillStyle = '#222c62';
      g.beginPath();
      g.roundRect(A + 36, 166 + i * 112, 376, 88, 24);
      g.fill();
      g.save();
      g.clip();
      g.fillStyle = done < 1 ? '#5b3fd8' : '#1f7a5c';
      g.fillRect(A + 36, 166 + i * 112, 376 * done, 88);
      g.restore();
      g.fillStyle = '#fff';
      g.font = font(32, 600);
      g.fillText(done === 1 ? name + '  ✓' : name, A + 64, 220 + i * 112);
    });
    g.strokeStyle = '#7cc1fe';
    g.lineWidth = 7;
    g.beginPath();
    for (let i = 0; i < 44; i++) {
      const q =
        12 + Math.abs(Math.sin(i * 0.7 + turn(t, 5)) * Math.cos(i * 0.23 - turn(t, 3))) * 110;
      g.moveTo(A + 44 + i * 8.6, 720 - q);
      g.lineTo(A + 44 + i * 8.6, 720 + q);
    }
    g.stroke();
  });

/** Màn hình dọc trái: tiến độ dự án. */
export const statsScreen = () =>
  live(640, 1126, (g, w, h, t) => {
    g.fillStyle = '#11173a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.font = font(54);
    g.fillText('Dự án', 44, 96);
    ['App học viên', 'Nền tảng đào tạo', 'Arka Interactive'].forEach((name, i) => {
      const y = 140 + i * 190;
      g.fillStyle = ['#5b3fd8', '#1d59fd', '#d8492a'][i]!;
      g.beginPath();
      g.roundRect(40, y, w - 80, 164, 30);
      g.fill();
      g.fillStyle = '#fff';
      g.font = font(42);
      g.fillText(name, 76, y + 70);
      g.fillStyle = 'rgba(255,255,255,.35)';
      g.fillRect(76, y + 108, 420, 14);
      g.fillStyle = '#fff';
      g.fillRect(
        76,
        y + 108,
        420 * ([0.86, 0.76, 0.66][i]! + 0.08 * Math.sin(turn(t, 1) + i * 2)),
        14,
      );
    });
    [120, 170, 140, 210, 190, 260, 300].forEach((top, i) => {
      const v = top * (0.82 + 0.18 * Math.sin(turn(t, 3) + i * 1.1));
      g.fillStyle = i === 6 ? '#ffb870' : '#7cc1fe';
      g.beginPath();
      g.roundRect(48 + i * 79, h - 60 - v, 56, v, 12);
      g.fill();
    });
  });

/** Màn hình dọc phải: cửa sổ dòng lệnh. */
export const terminalScreen = () =>
  live(640, 1126, (g, w, h, t) => {
    g.fillStyle = '#0a0d1e';
    g.fillRect(0, 0, w, h);
    g.font = `32px ${MONO}`;
    const lines: [string, string][] = [
      ['$ npm run build', '#ffffff'],
      ['  10 trang đã dựng', '#6fe6c0'],
      ['  hoàn tất', '#6fe6c0'],
      ['', ''],
      ['$ flutter test', '#ffffff'],
      ['  tất cả đều đạt', '#6fe6c0'],
      ['', ''],
      ['$ git push', '#ffffff'],
      ['  master -> master', '#7cc1fe'],
      ['', ''],
      ['$ claude', '#ffffff'],
      ['  Hôm nay mình', '#ffb870'],
      ['  xây gì tiếp?', '#ffb870'],
      ['', ''],
      ['$ _', '#ffffff'],
    ];
    const row = t / 0.62;
    lines.forEach(([text, c], i) => {
      if (i > row) return;
      // lệnh thì gõ từng chữ, kết quả thì hiện cả dòng
      const now = Math.floor(row) === i;
      const shown = c === '#ffffff' && now ? text.slice(0, 2 + (row - i) * text.length) : text;
      g.fillStyle = c;
      g.fillText(shown, 44, 90 + i * 62);
      if (now) g.fillRect(48 + g.measureText(shown).width, 64 + i * 62, 16, 34);
    });
  });
