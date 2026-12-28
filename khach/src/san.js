/**
 * Sân đấu của phòng game: bản đồ, va chạm và đường đạn. Máy chủ và trình duyệt dùng chung file này,
 * nên đổi bản đồ ở đây là đổi cả hai nơi. Đơn vị là mét, gốc ở giữa sân.
 */

/** Nửa bề rộng (x) và nửa bề sâu (z) của sân. */
export const FIELD = { x: 18, z: 14 };
/** Người chơi: bán kính khi đi lại, chiều cao và bán kính trúng đạn, độ cao của mắt. */
export const BODY = { r: 0.42, tall: 1.9, hit: 0.42, eye: 1.45 };
/** Tốc độ chạy (m/giây), lực nhảy và trọng lực: khớp với cách đi trong phòng của Tuấn. */
export const MOVE = { speed: 6, jump: 6, fall: 16 };
/** Súng: nhịp bắn và thời gian nạp (ms), số viên, tầm xa. */
export const GUN = { gap: 220, load: 1400, clip: 12, far: 60 };

const block = (x, z, w, d, h) => ({ x, z, hw: w / 2, hd: d / 2, h });
const four = (x, z, w, d, h) =>
  [-1, 1].flatMap((i) => [-1, 1].map((k) => block(i * x, k * z, w, d, h)));
/** Vật cản, không xoay. Thấp hơn mắt (1,1 m) thì bắn qua được nhưng không đi qua được. */
export const BLOCKS = [
  block(0, 0, 4, 4, 3),
  block(-9, 0, 1, 7, 3),
  block(9, 0, 1, 7, 3),
  block(0, -8, 8, 1, 3),
  block(0, 8, 8, 1, 3),
  ...four(5, 4.5, 2.4, 1, 1.1),
  ...four(13.5, 6, 1, 3, 1.1),
  ...four(13, 11, 2, 2, 2),
];

/** Chỗ hồi sinh. */
export const SPAWNS = [
  [-16, -12],
  [16, -12],
  [-16, 12],
  [16, 12],
  [-16, 0],
  [16, 0],
  [0, -12],
  [0, 12],
];

const at = (b, x, z, r) => Math.abs(x - b.x) < b.hw + r && Math.abs(z - b.z) < b.hd + r;
/** Hình tròn bán kính r đặt ở đây có chạm vật cản hoặc ra ngoài sân không. */
export const blocked = (x, z, r) =>
  Math.abs(x) > FIELD.x - r || Math.abs(z) > FIELD.z - r || BLOCKS.some((b) => at(b, x, z, r));

/** Đẩy người chơi ra khỏi vật cản và giữ trong sân; sửa thẳng vào p. */
export function push(p, r = BODY.r) {
  for (const b of BLOCKS) {
    if (!at(b, p.x, p.z, r)) continue;
    const dx = b.hw + r - Math.abs(p.x - b.x);
    const dz = b.hd + r - Math.abs(p.z - b.z);
    if (dx < dz) p.x += p.x < b.x ? -dx : dx;
    else p.z += p.z < b.z ? -dz : dz;
  }
  p.x = Math.max(r - FIELD.x, Math.min(FIELD.x - r, p.x));
  p.z = Math.max(r - FIELD.z, Math.min(FIELD.z - r, p.z));
}

/** Đoạn của tia (tính theo t) nằm giữa hai mặt phẳng lo và hi trên một trục; null là không cắt. */
function slab(o, d, lo, hi, t) {
  if (Math.abs(d) < 1e-9) return o >= lo && o <= hi ? t : null;
  const a = (lo - o) / d;
  const b = (hi - o) / d;
  const from = Math.max(t[0], Math.min(a, b));
  const to = Math.min(t[1], Math.max(a, b));
  return from <= to ? [from, to] : null;
}

/** Khoảng cách tia đi được tới vật cản, tường hoặc sàn, tối đa `far`. `d` dài 1. */
export function rayField(o, d, far = GUN.far) {
  let best = far;
  for (const b of BLOCKS) {
    let t = slab(o[0], d[0], b.x - b.hw, b.x + b.hw, [0, best]);
    t = t && slab(o[2], d[2], b.z - b.hd, b.z + b.hd, t);
    t = t && slab(o[1], d[1], 0, b.h, t);
    if (t) best = Math.min(best, t[0]);
  }
  for (const [i, half] of [
    [0, FIELD.x],
    [2, FIELD.z],
  ])
    if (Math.abs(d[i]) > 1e-9) best = Math.min(best, (Math.sign(d[i]) * half - o[i]) / d[i]);
  if (d[1] < -1e-9) best = Math.min(best, -o[1] / d[1]);
  return Math.max(0, best);
}

/** Khoảng cách tia chạm người đứng ở p = [x, y, z] (hình trụ đứng), hoặc null. */
export function rayBody(o, d, p, far = GUN.far) {
  const x = o[0] - p[0];
  const z = o[2] - p[2];
  const a = d[0] ** 2 + d[2] ** 2;
  const c = x * x + z * z - BODY.hit ** 2;
  let t = [0, far];
  if (a < 1e-9) {
    if (c > 0) return null;
  } else {
    const b = x * d[0] + z * d[2];
    const q = b * b - a * c;
    if (q < 0) return null;
    const s = Math.sqrt(q);
    t = [Math.max(0, (-b - s) / a), Math.min(far, (-b + s) / a)];
    if (t[0] > t[1]) return null;
  }
  return slab(o[1], d[1], p[1], p[1] + BODY.tall, t)?.[0] ?? null;
}

/** Hướng nhìn thành véc-tơ dài 1: `yaw` 0 là nhìn về phía z dương, `pitch` dương là ngước lên. */
export const aim = (yaw, pitch) => [
  Math.sin(yaw) * Math.cos(pitch),
  Math.sin(pitch),
  Math.cos(yaw) * Math.cos(pitch),
];

/** Đi thẳng từ a tới b (đều là [x, z]) với bề rộng r có vướng gì không. */
export function clear(a, b, r) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  return !BLOCKS.some((k) => {
    const t = slab(a[0], dx, k.x - k.hw - r, k.x + k.hw + r, [0, 1]);
    return t && slab(a[1], dz, k.z - k.hd - r, k.z + k.hd + r, t);
  });
}

/** Các điểm robot đi qua, và với mỗi điểm là những điểm đi thẳng tới được. */
export const NODES = [
  ...SPAWNS,
  ...[-1, 1].flatMap((i) => [
    [i * 7, -11],
    [i * 7, 11],
    [i * 11, -8],
    [i * 11, 8],
    [i * 11, 0],
    [i * 6.5, -6.5],
    [i * 6.5, 6.5],
    [i * 5.5, 0],
    [0, i * 5],
  ]),
];
export const LINKS = NODES.map((a, i) =>
  NODES.flatMap((b, k) =>
    k !== i && Math.hypot(a[0] - b[0], a[1] - b[1]) < 15 && clear(a, b, BODY.r + 0.1) ? [k] : [],
  ),
);
