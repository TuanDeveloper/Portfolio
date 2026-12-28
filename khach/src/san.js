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
/** Tầm xa nhất của một tia. */
export const FAR = 60;
/**
 * Các loại súng, người chơi chọn theo thứ tự này. `gap` nhịp bắn và `load` thời gian nạp (ms), `clip` số viên,
 * `hurt` máu mất mỗi tia, `rays` số tia mỗi phát, `spread` độ tản (radian), `far` tầm xa (m).
 */
export const GUNS = [
  { name: 'Súng trường', gap: 220, load: 1400, clip: 12, hurt: 20, rays: 1, spread: 0, far: FAR },
  { name: 'Tiểu liên', gap: 100, load: 1500, clip: 28, hurt: 10, rays: 1, spread: 0.035, far: FAR },
  {
    name: 'Súng hoa cải',
    gap: 800,
    load: 1700,
    clip: 5,
    hurt: 14,
    rays: 6,
    spread: 0.075,
    far: 14,
  },
  { name: 'Súng ngắm', gap: 1200, load: 1900, clip: 4, hurt: 75, rays: 1, spread: 0, far: FAR },
];
/** Dao: nhịp chém (ms), máu mất, tầm với (m), nửa góc chém (radian). */
export const KNIFE = { gap: 600, hurt: 55, far: 2, wide: 0.9 };
/** Đổi giữa súng và dao thì phải chờ chừng này mới ra đòn tiếp (ms). */
export const SWAP = 250;
/** Bom: số quả mỗi mạng, nhịp ném và lúc nổ (ms), máu mất nhiều nhất, bán kính nổ và cỡ quả bom (m), lực ném. */
export const BOMB = {
  count: 2,
  gap: 700,
  fuse: 1600,
  hurt: 90,
  wide: 4,
  r: 0.13,
  push: 12,
  lift: 3,
};
/** Hộp hồi máu: máu được thêm, tầm nhặt (m), thời gian có lại (ms) và chỗ đặt. */
export const HEAL = { hp: 40, near: 0.95, back: 15e3 };
export const PACKS = [
  [-11.5, 0],
  [11.5, 0],
  [0, -5],
  [0, 5],
];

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
export function rayField(o, d, far = FAR) {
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
export function rayBody(o, d, p, far = FAR) {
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

/**
 * Độ lệch [ngang, dọc] của từng tia trong một phát. Tính từ số viên còn lại chứ không bốc thăm, để người bắn
 * vẽ được ngay đúng những tia mà máy chủ sẽ tính.
 */
export const scatter = (gun, ammo) =>
  Array.from({ length: gun.rays }, (_, i) => {
    const a = (ammo * 7 + i) * 2.4;
    const r = gun.rays > 1 ? Math.sqrt(i / gun.rays) : (((ammo * 5) % 7) + 1) / 7;
    return [Math.cos(a) * r * gun.spread, Math.sin(a) * r * gun.spread];
  });

/** Quả bom lúc vừa rời tay: từ mắt, theo hướng nhìn, hất lên một chút. */
export const toss = (eye, d) => ({
  p: [...eye],
  v: [d[0] * BOMB.push, d[1] * BOMB.push + BOMB.lift, d[2] * BOMB.push],
});
/** Một bước bay của bom; bước luôn dài bằng nhau nên máy chủ và mọi trình duyệt ra cùng một đường. */
export const FLY = 1 / 60;
const solid = ([x, y, z]) =>
  Math.abs(x) > FIELD.x - BOMB.r ||
  Math.abs(z) > FIELD.z - BOMB.r ||
  y < BOMB.r ||
  BLOCKS.some((b) => y < b.h + BOMB.r && at(b, x, z, BOMB.r));
export function fly(b) {
  b.v[1] -= MOVE.fall * FLY;
  for (const i of [0, 2, 1]) {
    const was = b.p[i];
    b.p[i] += b.v[i] * FLY;
    if (!solid(b.p)) continue;
    // chạm: nảy ngược lại, yếu đi; chạm mặt nằm ngang thì lăn chậm dần
    b.p[i] = was;
    b.v[i] *= -0.4;
    if (i === 1) {
      b.v[0] *= 0.8;
      b.v[2] *= 0.8;
    }
  }
}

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
