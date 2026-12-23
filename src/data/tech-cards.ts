/**
 * Thẻ công nghệ cho vòng 3D đầu trang (khổ 9:16). Chỉ là hình minh họa: số liệu, mã chỉ số và tên miền đều bịa.
 * Đây không phải danh sách dự án; dự án thật nằm ở projects.ts.
 */
type Lang = 'vi' | 'en';
const C = {
  bg: '#07101f',
  card: '#101d35',
  line: '#26395c',
  text: '#ffffff',
  dim: '#a9b9d6',
  blue: '#3f86ff',
  cyan: '#38d9ff',
  up: '#2fe6a0',
  down: '#ff5d7a',
  sun: '#ffd479',
  violet: '#9a8bff',
};
const rect = (x: number, y: number, w: number, h: number, r: number, f: string, more = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${more}/>`;
const text = (x: number, y: number, s: string, size: number, f: string, w = 600, more = '') =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${w}" fill="${f}" ${more}>${s}</text>`;
const line = (pts: [number, number][], stroke: string, w = 3) =>
  `<polyline points="${pts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fade = (id: string, color: string) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".45"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient>`;
/** Sóng giả ngẫu nhiên nhưng cố định, để mỗi lần build ra cùng một hình. */
const wave = (i: number, k = 1) => Math.sin(i * 0.9 * k) * 0.5 + Math.sin(i * 0.37 * k + 2) * 0.5;

/** Bảng giá: nến, khối lượng, danh sách mã. */
function market(v: boolean) {
  let b =
    text(24, 58, v ? 'Thị trường' : 'Market', 15, C.dim) +
    text(24, 98, '1.284,60', 34, C.text, 800);
  b +=
    rect(214, 72, 122, 32, 16, C.up, 'opacity=".18"') +
    text(275, 94, '▲ 1,82%', 15, C.up, 800, 'text-anchor="middle"');
  for (let i = 0; i < 5; i++)
    b += `<path d="M24 ${140 + i * 50}H336" stroke="${C.line}" stroke-width="1" opacity=".7"/>`;
  let prev = 318;
  const mid: [number, number][] = [];
  for (let i = 0; i < 18; i++) {
    const x = 28 + i * 17.4;
    const next = 316 - i * 8.2 + wave(i, 1.4) * 26;
    const up = next <= prev;
    const col = up ? C.up : C.down;
    const top = Math.min(prev, next);
    const h = Math.max(6, Math.abs(prev - next));
    b +=
      `<path d="M${x + 5} ${top - 12}V${top + h + 10}" stroke="${col}" stroke-width="2"/>` +
      rect(x, top, 10, h, 2, col);
    b += rect(
      x,
      392 - (12 + Math.abs(wave(i, 2.1)) * 30),
      10,
      12 + Math.abs(wave(i, 2.1)) * 30,
      2,
      col,
      'opacity=".45"',
    );
    mid.push([x + 5, 326 - i * 7.6 + wave(i, 0.7) * 10]);
    prev = next;
  }
  b += line(mid, C.sun, 2.5);
  [
    ['TTX', '86,40', '+2,4%'],
    ['AIX', '142,10', '+4,1%'],
    ['WEB', '37,25', '-0,8%'],
    ['MOB', '64,90', '+1,3%'],
  ].forEach(([n, p, d], i) => {
    const y = 412 + i * 54;
    const col = d!.startsWith('-') ? C.down : C.up;
    b += rect(24, y, 312, 46, 12, C.card) + text(40, y + 29, n!, 16, C.text, 800);
    b += line(
      Array.from({ length: 9 }, (_, k): [number, number] => [
        112 + k * 9,
        y + 23 - (d!.startsWith('-') ? -1 : 1) * (k - 4) * 1.6 + wave(k + i * 5, 2) * 6,
      ]),
      col,
      2,
    );
    b +=
      text(258, y + 29, p!, 14, C.text, 600, 'text-anchor="end"') +
      text(324, y + 29, d!, 14, col, 800, 'text-anchor="end"');
  });
  return b;
}

/** Trình soạn mã. */
function code() {
  let b = rect(0, 0, 360, 52, 0, C.card);
  [C.down, C.sun, C.up].forEach(
    (c, i) => (b += `<circle cx="${28 + i * 20}" cy="26" r="6" fill="${c}"/>`),
  );
  b += text(180, 31, 'agent.ts', 14, C.dim, 600, 'text-anchor="middle"');
  const P = C.violet;
  const rows: [number, [string, string][]][] = [
    [
      0,
      [
        ['import', P],
        [' { Claude }', C.text],
      ],
    ],
    [
      0,
      [
        ['  from', P],
        [" './ai'", C.up],
      ],
    ],
    [0, []],
    [
      0,
      [
        ['export async', P],
        [' function', C.blue],
      ],
    ],
    [
      0,
      [
        ['build', C.cyan],
        ['(idea) {', C.text],
      ],
    ],
    [
      1,
      [
        ['const', P],
        [' plan =', C.text],
      ],
    ],
    [
      2,
      [
        ['await', P],
        [' ai.', C.text],
        ['think', C.cyan],
        ['(idea)', C.text],
      ],
    ],
    [0, []],
    [
      1,
      [
        ['for', P],
        [' (', C.text],
        ['const', P],
        [' s ', C.text],
        ['of', P],
        [' plan) {', C.text],
      ],
    ],
    [
      2,
      [
        ['await', P],
        [' ', C.text],
        ['code', C.cyan],
        ['(s)', C.text],
      ],
    ],
    [
      2,
      [
        ['await', P],
        [' ', C.text],
        ['test', C.cyan],
        ['(s)', C.text],
      ],
    ],
    [1, [['}', C.text]]],
    [
      1,
      [
        ['return', P],
        [' ', C.text],
        ['ship', C.cyan],
        ['()', C.text],
      ],
    ],
    [0, [['}', C.text]]],
  ];
  rows.forEach(([ind, parts], i) => {
    const y = 88 + i * 29;
    if (i === 6) b += rect(0, y - 20, 360, 29, 0, C.blue, 'opacity=".2"');
    b += text(18, y, String(i + 1), 13, '#5a6f95', 500);
    b += `<text x="${48 + ind * 18}" y="${y}" font-size="16" font-weight="600" font-family="Consolas, monospace" xml:space="preserve">${parts.map(([s, c]) => `<tspan fill="${c}">${s}</tspan>`).join('')}</text>`;
  });
  b +=
    rect(0, 500, 360, 140, 0, '#040a15') +
    text(20, 530, '$ npm test', 15, C.dim, 600, 'font-family="Consolas, monospace"');
  ['build', 'types', 'ship'].forEach(
    (t, i) =>
      (b += text(20, 560 + i * 26, `✓ ${t}`, 15, C.up, 700, 'font-family="Consolas, monospace"')),
  );
  return b;
}

/** Trợ lý AI: mạng nút và hội thoại. */
function ai(v: boolean) {
  let b =
    text(24, 58, v ? 'Trợ lý AI' : 'AI agent', 15, C.dim) +
    text(24, 92, v ? 'Đang suy nghĩ' : 'Thinking', 27, C.text, 800);
  const cols = [3, 5, 5, 3].map((n, x) =>
    Array.from({ length: n }, (_, i): [number, number] => [
      54 + x * 84,
      225 + (i - (n - 1) / 2) * 42,
    ]),
  );
  for (let x = 0; x < 3; x++)
    cols[x]!.forEach(([ax, ay], i) =>
      cols[x + 1]!.forEach(([bx, by], j) => {
        const hot = (i + j + x) % 4 === 0;
        b += `<path d="M${ax} ${ay}L${bx} ${by}" stroke="${hot ? C.cyan : C.blue}" stroke-width="${hot ? 2.2 : 1}" opacity="${hot ? 0.9 : 0.35}"/>`;
      }),
    );
  cols.forEach((c, x) =>
    c.forEach(([cx, cy], i) => {
      const f = (x + i) % 3 === 0 ? C.cyan : C.blue;
      b += `<circle cx="${cx}" cy="${cy}" r="17" fill="${f}" opacity=".2"/><circle cx="${cx}" cy="${cy}" r="8" fill="${f}"/>`;
    }),
  );
  b +=
    rect(84, 366, 252, 56, 18, C.blue) +
    text(104, 400, v ? 'Tóm tắt báo cáo này' : 'Summarise this report', 16, C.text, 700);
  b += rect(24, 438, 270, 122, 18, C.card);
  [220, 190, 210, 120].forEach(
    (w, i) => (b += rect(44, 462 + i * 23, w, 9, 5, i === 3 ? C.cyan : '#4a6190')),
  );
  b +=
    rect(24, 580, 312, 42, 21, C.card, `stroke="${C.line}"`) +
    `<circle cx="314" cy="601" r="15" fill="${C.cyan}"/>`;
  return (
    b +
    `<path d="M314 608v-13m-6 6l6-6 6 6" fill="none" stroke="${C.bg}" stroke-width="2.5" stroke-linecap="round"/>`
  );
}

/** Trang web quản trị: biểu đồ truy cập. */
function web(v: boolean) {
  let b =
    `<defs>${fade('wa', C.cyan)}</defs>` +
    rect(0, 0, 360, 56, 0, C.card) +
    rect(24, 14, 312, 28, 14, C.bg) +
    text(48, 33, 'app.example.com', 13, C.dim);
  b +=
    `<circle cx="37" cy="28" r="4" fill="${C.up}"/>` +
    text(24, 98, v ? 'Tổng quan' : 'Overview', 27, C.text, 800);
  [
    [v ? 'Truy cập' : 'Visits', '48,2K', C.cyan],
    [v ? 'Phản hồi' : 'Latency', '82 ms', C.up],
  ].forEach(([t, n, c], i) => {
    b +=
      rect(24 + i * 160, 118, 152, 86, 16, C.card) +
      text(40 + i * 160, 146, t!, 13, C.dim) +
      text(40 + i * 160, 182, n!, 26, c!, 800);
  });
  const pts = Array.from({ length: 15 }, (_, i): [number, number] => [
    44 + i * 19.5,
    350 - i * 4.6 - wave(i, 1.2) * 26,
  ]);
  b +=
    rect(24, 220, 312, 190, 16, C.card) +
    `<path d="M44 392L${pts.map((p) => p.join(' ')).join('L')}L317 392Z" fill="url(#wa)"/>` +
    line(pts, C.cyan, 3.5);
  b += rect(24, 426, 152, 190, 16, C.card) + rect(184, 426, 152, 190, 16, C.card);
  [
    [0.62, C.blue, 0],
    [0.24, C.cyan, 0.62],
    [0.14, C.violet, 0.86],
  ].forEach(([p, c, o]) => {
    const len = 2 * Math.PI * 42;
    b += `<circle cx="100" cy="521" r="42" fill="none" stroke="${c}" stroke-width="16" stroke-dasharray="${(p as number) * len - 4} ${len}" transform="rotate(${-90 + (o as number) * 360} 100 521)"/>`;
  });
  for (let i = 0; i < 6; i++) {
    const h = 46 + Math.abs(wave(i + 2, 1.7)) * 88;
    b += rect(202 + i * 20, 596 - h, 13, h, 4, i === 4 ? C.cyan : C.blue);
  }
  return b;
}

/** Giám sát máy chủ. */
function server(v: boolean) {
  let b =
    text(24, 58, v ? 'Hệ thống' : 'Systems', 15, C.dim) +
    text(24, 92, v ? 'Đang hoạt động' : 'All running', 27, C.text, 800);
  b += `<circle cx="318" cy="82" r="14" fill="${C.up}" opacity=".25"/><circle cx="318" cy="82" r="7" fill="${C.up}"/>`;
  [
    ['API', 0.42],
    ['CPU', 0.68],
  ].forEach(([n, k], i) => {
    const x = 100 + i * 160;
    const len = 2 * Math.PI * 50;
    b +=
      rect(24 + i * 160, 118, 152, 160, 18, C.card) +
      `<circle cx="${x}" cy="198" r="50" fill="none" stroke="${C.line}" stroke-width="11"/>`;
    b += `<circle cx="${x}" cy="198" r="50" fill="none" stroke="${i ? C.violet : C.cyan}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${(k as number) * len} ${len}" transform="rotate(-90 ${x} 198)"/>`;
    b +=
      text(x, 196, `${(k as number) * 100}%`, 23, C.text, 800, 'text-anchor="middle"') +
      text(x, 217, n as string, 13, C.dim, 600, 'text-anchor="middle"');
  });
  ['gateway', 'auth', 'realtime', 'database', 'storage'].forEach((n, i) => {
    const y = 296 + i * 65;
    b +=
      rect(24, y, 312, 55, 14, C.card) +
      `<circle cx="46" cy="${y + 28}" r="5" fill="${i === 3 ? C.sun : C.up}"/>` +
      text(62, y + 33, n, 16, C.text, 700);
    b += line(
      Array.from({ length: 16 }, (_, k): [number, number] => [
        186 + k * 9,
        y + 28 + wave(k + i * 7, 2.3) * 14,
      ]),
      i === 3 ? C.sun : C.cyan,
      2.5,
    );
  });
  return b;
}

export function techCards(lang: Lang): Record<'market' | 'code' | 'ai' | 'web' | 'server', string> {
  const v = lang === 'vi';
  const wrap = (body: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280" viewBox="0 0 360 640" font-family="'Segoe UI', system-ui, sans-serif">${rect(0, 0, 360, 640, 0, C.bg)}${body}</svg>`;
  return {
    market: wrap(market(v)),
    code: wrap(code()),
    ai: wrap(ai(v)),
    web: wrap(web(v)),
    server: wrap(server(v)),
  };
}
