/** Khách ghé nhà: nhân vật đã chọn, tên và đường nối tới sổ khách (thư mục khach/). */
import type { Look } from './actors';

/** Kiểu tóc, màu áo, màu tóc, màu da. Đổi số lượng thì sửa cả LOOK trong khach/src/index.js. */
export type Pick4 = [number, number, number, number];
export const LOOKS = {
  style: ['Tóc ngắn', 'Tóc dài', 'Búi tóc', 'Đội mũ'],
  top: [
    ['Xanh dương', 0x2f6bff],
    ['Cam', 0xff6a3d],
    ['Trắng', 0xeef2fb],
    ['Xanh ngọc', 0x18b7a6],
    ['Hồng', 0xf0568f],
    ['Vàng', 0xf2b134],
  ],
  hair: [
    ['Đen', 0x1b1622],
    ['Nâu', 0x6a4128],
    ['Vàng', 0xd9a441],
    ['Đỏ', 0xb23a2e],
    ['Bạc', 0xb9c3dc],
  ],
  skin: [
    ['Sáng', 0xf6cfb0],
    ['Tự nhiên', 0xefbd99],
    ['Ngăm', 0xc98d63],
    ['Nâu', 0x8a5a3c],
  ],
} as const;

export const toLook = ([style, top, hair, skin]: Pick4): Look => ({
  style,
  top: LOOKS.top[top]![1],
  hair: LOOKS.hair[hair]![1],
  skin: LOOKS.skin[skin]![1],
  pants: 0x1c2342,
  bag: top === 1 ? 0x2f6bff : 0xff5a2e,
});
const any = (n: number) => Math.floor(Math.random() * n);
export const randomPick = (): Pick4 => [
  any(LOOKS.style.length),
  any(LOOKS.top.length),
  any(LOOKS.hair.length),
  any(LOOKS.skin.length),
];

interface Saved {
  key: string;
  name: string;
  look: Pick4;
}
const SLOT = 'nha-khach';
export function load(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(SLOT) ?? '') as Saved;
    toLook(s.look);
    if (s.key && typeof s.name === 'string') return s;
  } catch {
    // khách mới, hoặc trình duyệt không cho lưu
  }
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('');
  return { key, name: '', look: randomPick() };
}
export const save = (s: Saved) => {
  try {
    localStorage.setItem(SLOT, JSON.stringify(s));
  } catch {
    // không lưu được thì lần sau khách nhập lại
  }
};

/**
 * Khóa chủ nhà: mở /nha#chu-nha=<khóa> một lần thì trình duyệt này nhớ, và khóa biến khỏi thanh địa chỉ.
 */
const HOST = 'nha-chu';
let hostKey = '';
export function takeKey() {
  const [, key] = /^#chu-nha=(\w{32,})$/.exec(location.hash) ?? [];
  if (key) history.replaceState(null, '', '#guests');
  try {
    if (key) localStorage.setItem(HOST, key);
    hostKey = key ?? localStorage.getItem(HOST) ?? '';
  } catch {
    hostKey = key ?? '';
  }
}
export function dropKey() {
  hostKey = '';
  try {
    localStorage.removeItem(HOST);
  } catch {
    // trình duyệt không cho lưu thì cũng không có gì để xóa
  }
}

export interface Guest {
  id: number;
  name: string;
  look: Pick4;
  at: number;
  /** Đang ở trong nhà. */
  on: boolean;
  wish: string;
  sign: string;
}
export interface Book {
  list: Guest[];
  total: number;
  here: number;
  /** Giờ máy chủ trừ giờ máy khách. */
  skew: number;
}
/** Vị trí trong phòng: x, độ cao, z, hướng mặt, số ghế đang ngồi (0 là đứng). */
export type Place = [number, number, number, number, number];
/** Người khác trong phòng: `c` là tên tạm của kết nối. */
export interface Others {
  came: (c: string, name: string, look: Pick4, p: Place) => void;
  moved: (c: string, p: Place) => void;
  left: (c: string) => void;
  clear: () => void;
}
export type Joined = 'ok' | 'ten' | 'nhanh' | 'mat' | 'chuc';

/** Giữ một đường nối tới sổ khách, tự nối lại khi rớt mạng. */
export function openBook(
  onChange: (b: Book | null, mine: number | null) => void,
  onHost: (yes: boolean) => void,
  others: Others,
) {
  let spot: { look: Pick4; p: Place } | null = null;
  const place = () =>
    ws?.readyState === WebSocket.OPEN &&
    ws.send(JSON.stringify({ t: 'di', ...(spot ?? { p: null }) }));
  let ws: WebSocket | null = null;
  let tries = 0;
  let mine: number | null = null;
  let me: Saved | null = null;
  let reply: ((r: Joined) => void) | null = null;
  let wished: ((r: Joined) => void) | null = null;
  let beat = 0;
  const answer = (r: Joined) => {
    reply?.(r);
    reply = null;
  };
  const send = () =>
    ws?.readyState === WebSocket.OPEN && me && ws.send(JSON.stringify({ t: 'vao', ...me }));
  const connect = () => {
    ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/api/khach`);
    ws.onopen = () => {
      tries = 0;
      if (hostKey) ws!.send(JSON.stringify({ t: 'chu', key: hostKey }));
      send();
      if (spot) place();
      beat = window.setInterval(() => ws?.readyState === 1 && ws.send('ping'), 40_000);
    };
    ws.onmessage = (e) => {
      if (e.data === 'pong') return;
      const m = JSON.parse(e.data as string);
      if (m.t === 'so') {
        const { list, total, here } = m;
        onChange({ list, total, here, skew: m.now - Date.now() }, mine);
      } else if (m.t === 'phong') {
        others.clear();
        for (const o of m.list) others.came(o.c, o.name, o.look, o.p);
      } else if (m.t === 'toi') others.came(m.c, m.name, m.look, m.p);
      else if (m.t === 'di') others.moved(m.c, m.p);
      else if (m.t === 'roi') others.left(m.c);
      else if (m.t === 'loi' && m.of === 'di') return;
      else if (m.t === 'moi') {
        mine = m.id;
        answer('ok');
      } else if (m.t === 'luu') wished?.('ok');
      else if (m.t === 'chu') onHost(true);
      else if (m.t === 'loi' && m.of === 'chu') onHost(false);
      else if (m.t === 'loi' && m.of === 'xoa') onHost(false);
      else if (m.t === 'loi' && m.of === 'chuc')
        wished?.(m.why === 'chuc' || m.why === 'nhanh' ? m.why : 'mat');
      else if (m.t === 'loi') {
        me = null;
        answer(m.why === 'ten' || m.why === 'nhanh' ? m.why : 'mat');
      }
    };
    ws.onclose = () => {
      clearInterval(beat);
      others.clear();
      if (++tries > 1) onChange(null, mine);
      // 1, 2, 4... tối đa 60 giây một lần
      setTimeout(connect, Math.min(60_000, 1000 * 2 ** (tries - 1)));
    };
  };
  connect();
  return {
    /** Ghi tên lên bảng; mạng chậm quá thì thôi chờ, tên vẫn được gửi khi nối lại. */
    join: (s: Saved) =>
      new Promise<Joined>((ok) => {
        me = { ...s };
        reply = ok;
        send();
        setTimeout(() => answer('mat'), 2500);
      }),
    /** Lưu lời chúc và chữ ký của khách đã ghi tên. */
    wish: (wish: string, sign: string) =>
      new Promise<Joined>((ok) => {
        if (ws?.readyState !== WebSocket.OPEN) return ok('mat');
        wished = ok;
        ws.send(JSON.stringify({ t: 'chuc', wish, sign }));
        setTimeout(() => ok('mat'), 4000);
      }),
    /** Báo chỗ đứng của mình; `null` là đã ra khỏi phòng. */
    here: (look: Pick4, p: Place | null) => {
      if (!p && !spot) return;
      spot = p && { look: [...look], p };
      place();
    },
    /** Chủ nhà xóa lời chúc và chữ ký, hoặc xóa cả khách. */
    remove: (id: number, all: boolean) => {
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'xoa', id, all }));
    },
  };
}

export function ago(g: Guest, skew: number) {
  if (g.on) return 'Đang ở đây';
  const m = Math.max(0, Math.floor((Date.now() + skew - g.at) / 60e3));
  if (m < 1) return 'Vừa ghé';
  if (m < 60) return `${m} phút trước`;
  if (m < 1440) return `${Math.floor(m / 60)} giờ trước`;
  if (m < 43200) return `${Math.floor(m / 1440)} ngày trước`;
  return new Date(g.at).toLocaleDateString('vi-VN');
}

/** Khung ký tên rộng 1000, cao 400. */
export const SIGN = { w: 1000, h: 400 };
type Dot = [number, number];
const code = (n: number) => Math.round(n).toString(36).padStart(2, '0');
/** Bỏ bớt điểm thừa trên nét gần thẳng. */
function thin(p: Dot[], e: number): Dot[] {
  if (p.length < 3) return p;
  const [ax, ay] = p[0]!;
  const [bx, by] = p.at(-1)!;
  const len = Math.hypot(bx - ax, by - ay);
  let far = 0;
  let at = 0;
  p.forEach(([x, y], i) => {
    const d = len
      ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / len
      : Math.hypot(x - ax, y - ay);
    if (d > far) [far, at] = [d, i];
  });
  return far <= e
    ? [p[0]!, p.at(-1)!]
    : [...thin(p.slice(0, at + 1), e).slice(0, -1), ...thin(p.slice(at), e)];
}
/** Nén chữ ký còn tối đa 900 ký tự. */
export function packSign(strokes: Dot[][]) {
  for (let e = 3; e < 200; e *= 1.5) {
    const s = strokes
      .map((p) =>
        thin(p, e)
          .map(([x, y]) => code(x) + code(y))
          .join(''),
      )
      .join('.');
    if (s.length <= 900) return s;
  }
  return '';
}
/** Vẽ chữ ký vào ô rộng w, góc trên trái ở x, y; `part` là phần nét đã hiện. */
export function drawSign(
  g: CanvasRenderingContext2D,
  sign: string,
  x: number,
  y: number,
  w: number,
  part = 1,
) {
  const k = w / SIGN.w;
  const all = sign
    .split('.')
    .map((s) =>
      (s.match(/.{4}/g) ?? []).map((c): Dot => [
        x + parseInt(c.slice(0, 2), 36) * k,
        y + parseInt(c.slice(2), 36) * k,
      ]),
    );
  let left = Math.ceil(all.reduce((n, p) => n + p.length, 0) * part);
  g.lineCap = g.lineJoin = 'round';
  for (const p of all) {
    const q = p.slice(0, left);
    left -= q.length;
    if (!q.length) break;
    g.beginPath();
    g.moveTo(...q[0]!);
    if (q.length === 1) g.lineTo(q[0]![0] + 0.1, q[0]![1]);
    // cong qua điểm giữa cho nét mềm
    for (let i = 1; i < q.length - 1; i++)
      g.quadraticCurveTo(...q[i]!, (q[i]![0] + q[i + 1]![0]) / 2, (q[i]![1] + q[i + 1]![1]) / 2);
    if (q.length > 1) g.lineTo(...q.at(-1)!);
    g.stroke();
  }
}

const css = (c: number) => '#' + c.toString(16).padStart(6, '0');
/** Khuôn mặt nhỏ của khách, vẽ trong hình tròn bán kính r. */
export function drawFace(
  g: CanvasRenderingContext2D,
  pick: Pick4,
  x: number,
  y: number,
  r: number,
) {
  const l = toLook(pick);
  const ball = (cx: number, cy: number, k: number, c: string, a = 0, b = 7) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x + cx * r, y + cy * r, k * r, a, b);
    g.fill();
  };
  g.save();
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fillStyle = '#26357c';
  g.fill();
  g.clip();
  if (l.style === 1) {
    g.fillStyle = css(l.hair);
    g.beginPath();
    g.roundRect(x - r * 0.62, y - r * 0.4, r * 1.24, r * 1.15, r * 0.4);
    g.fill();
  }
  if (l.style === 2) ball(0, -0.76, 0.24, css(l.hair));
  ball(0, 1.12, 0.72, css(l.top));
  ball(0, -0.02, 0.52, css(l.skin));
  ball(0, -0.08, 0.57, css(l.style === 3 ? l.top : l.hair), Math.PI * 1.04, Math.PI * 1.96);
  if (l.style === 3) {
    g.fillStyle = css(l.top);
    g.beginPath();
    g.roundRect(x - r * 0.66, y - r * 0.24, r * 1.32, r * 0.13, r * 0.06);
    g.fill();
  }
  ball(-0.18, 0.06, 0.065, '#14161f');
  ball(0.18, 0.06, 0.065, '#14161f');
  g.restore();
}
