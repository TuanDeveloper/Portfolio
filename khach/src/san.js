/**
 * Sân đấu của phòng game: bản đồ, va chạm và đường đạn. Máy chủ và trình duyệt dùng chung file này,
 * nên đổi bản đồ ở đây là đổi cả hai nơi. Đơn vị là mét, gốc ở giữa sân.
 */

/** Người chơi: bán kính khi đi lại, chiều cao và bán kính trúng đạn, độ cao của mắt. */
export const BODY = { r: 0.42, tall: 1.9, hit: 0.42, eye: 1.45 };
/** Trúng từ độ cao này trở lên (tính từ chân) là trúng đầu. */
export const HEAD = 1.28;
/** Tốc độ chạy (m/giây), lực nhảy và trọng lực: nhảy cao khoảng 1,5 m, đủ qua vật cản thấp 1,1 m. */
export const MOVE = { speed: 6, jump: 7, fall: 16 };
/** Vật cản thấp hơn mức này thì đứng dưới sàn nhảy lên được; cao hơn thì phải nhờ bệ nhảy. */
export const LOW = 1.4;
/** Bệ nhảy: bán kính (m) và lực hất, cao khoảng 4,1 m nên lên được mọi nóc. */
export const PAD = { r: 0.75, push: 11.5 };
/** Tầm xa nhất của một tia. */
export const FAR = 60;
/**
 * Các loại súng, người chơi chọn theo thứ tự này. `gap` nhịp bắn và `load` thời gian nạp (ms), `clip` số viên,
 * `hurt` máu mất mỗi tia, `head` máu mất nếu tia đó trúng đầu, `rays` số tia mỗi phát, `spread` độ tản (radian), `far` tầm xa (m).
 */
export const GUNS = [
  {
    name: 'Súng trường',
    gap: 220,
    load: 1400,
    clip: 12,
    hurt: 20,
    head: 30,
    rays: 1,
    spread: 0,
    far: FAR,
  },
  {
    name: 'Tiểu liên',
    gap: 100,
    load: 1500,
    clip: 28,
    hurt: 10,
    head: 15,
    rays: 1,
    spread: 0.035,
    far: FAR,
  },
  {
    name: 'Súng hoa cải',
    gap: 800,
    load: 1700,
    clip: 5,
    hurt: 14,
    head: 14,
    rays: 6,
    spread: 0.075,
    far: 14,
  },
  {
    name: 'Súng ngắm',
    gap: 1200,
    load: 1900,
    clip: 4,
    hurt: 75,
    head: 100,
    rays: 1,
    spread: 0,
    far: FAR,
  },
];
/** Dao: nhịp chém (ms), máu mất, tầm với (m), nửa góc chém (radian). */
export const KNIFE = { gap: 600, hurt: 55, far: 2, wide: 0.9 };
/** Đổi giữa súng và dao thì phải chờ chừng này mới ra đòn tiếp (ms). */
export const SWAP = 250;
/**
 * Bom: số quả mỗi mạng, nhịp ném (ms), chạm đất rồi bao lâu thì nổ và bay tối đa bao lâu (ms), máu mất nhiều nhất,
 * bán kính nổ và cỡ quả bom (m), lực ném. Đếm từ lúc chạm đất nên ném bổng qua tường không nổ giữa trời.
 */
export const BOMB = {
  count: 2,
  gap: 700,
  fuse: 600,
  most: 3200,
  hurt: 90,
  wide: 4,
  r: 0.13,
  push: 15,
  lift: 4.5,
};
/** Hộp hồi máu: máu được thêm, tầm nhặt (m) và thời gian có lại (ms); chỗ đặt nằm trong từng bản đồ. */
export const HEAL = { hp: 40, near: 0.95, back: 15e3 };

/**
 * Vật phẩm mạnh trên nóc khối giữa sân, lần lượt từng loại theo POWERS. `first` và `back`: đầu trận và sau khi có người
 * lấy thì chờ chừng này (ms); `last` có tác dụng bao lâu (ms); `near` tầm nhặt (m); `armor` khiên đỡ được
 * chừng này máu; `twice` nhân sát thương; `quick` nhân tốc độ chạy.
 */
export const POWER = {
  first: 15e3,
  back: 45e3,
  last: 10e3,
  near: 1.1,
  armor: 50,
  twice: 2,
  quick: 1.35,
};
export const POWERS = ['Sát thương gấp đôi', 'Khiên', 'Chạy nhanh'];

/** Đoạn của tia (tính theo t) nằm giữa hai mặt phẳng lo và hi trên một trục; null là không cắt. */
function slab(o, d, lo, hi, t) {
  if (Math.abs(d) < 1e-9) return o >= lo && o <= hi ? t : null;
  const a = (lo - o) / d;
  const b = (hi - o) / d;
  const from = Math.max(t[0], Math.min(a, b));
  const to = Math.min(t[1], Math.max(a, b));
  return from <= to ? [from, to] : null;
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
  /** Đã chạm mặt nằm ngang nào chưa. */
  down: false,
});
/** Một bước bay của bom; bước luôn dài bằng nhau nên máy chủ và mọi trình duyệt ra cùng một đường. */
export const FLY = 1 / 60;

const at = (b, x, z, r) => Math.abs(x - b.x) < b.hw + r && Math.abs(z - b.z) < b.hd + r;
/** Vật cản này có chặn người đang ở độ cao y không. */
const stops = (b, y) => y < b.h - 0.02;

/** Khoảng cách từ điểm p tới đoạn thẳng ab. */
function near(p, a, b) {
  const [x, z] = [b[0] - a[0], b[1] - a[1]];
  const t = ((p[0] - a[0]) * x + (p[1] - a[1]) * z) / (x * x + z * z || 1);
  const k = Math.max(0, Math.min(1, t));
  return Math.hypot(a[0] + x * k - p[0], a[1] + z * k - p[1]);
}

/**
 * Một bản đồ. Nhiều phòng trong máy chủ có thể đang chơi các bản đồ khác nhau cùng lúc, nên mọi phép tính
 * đều hỏi thẳng bản đồ của phòng mình chứ không có biến "bản đồ hiện tại" dùng chung.
 */
class San {
  /**
   * `size` nửa bề rộng (x) và nửa bề sâu (z); `blocks` vật cản không xoay; `spawns` chỗ hồi sinh;
   * `packs` chỗ đặt hộp máu; `pads` bệ nhảy, luôn nằm trên sàn; `ways` các điểm robot đi qua, ngoài những chỗ hồi sinh.
   * @param {{ name: string, size: { x: number, z: number },
   *   blocks: { x: number, z: number, hw: number, hd: number, h: number }[],
   *   spawns: number[][], packs: number[][], pads: number[][], ways: number[][] }} plan
   */
  constructor({ name, size, blocks, spawns, packs, pads, ways }) {
    this.name = name;
    this.size = size;
    this.blocks = blocks;
    this.spawns = spawns;
    this.packs = packs;
    this.pads = pads;
    this.nodes = [...spawns, ...ways];
    /** Chỗ của vật phẩm mạnh: nóc khối ở chính giữa sân. */
    this.gift = [0, this.under(0, 0, 0, FAR), 0];
    /** Với mỗi điểm là những điểm đi thẳng tới được mà không giẫm vào bệ nhảy (robot không biết nhảy). */
    this.links = this.nodes.map((a, i) =>
      this.nodes.flatMap((b, k) =>
        k !== i &&
        Math.hypot(a[0] - b[0], a[1] - b[1]) < 15 &&
        this.clear(a, b, BODY.r + 0.1) &&
        !pads.some((p) => near(p, a, b) < PAD.r)
          ? [k]
          : [],
      ),
    );
  }

  /** Hình tròn bán kính r đặt ở đây, chân ở độ cao y, có chạm vật cản hoặc ra ngoài sân không. */
  blocked(x, z, r, y = 0) {
    return (
      Math.abs(x) > this.size.x - r ||
      Math.abs(z) > this.size.z - r ||
      this.blocks.some((b) => stops(b, y) && at(b, x, z, r))
    );
  }

  /** Độ cao của mặt đứng ngay dưới chân người đang ở độ cao y: sàn hoặc nóc vật cản. */
  under(x, z, r, y) {
    let top = 0;
    for (const b of this.blocks)
      if (b.h > top && b.h <= y + 0.02 && !stops(b, y) && at(b, x, z, r)) top = b.h;
    return top;
  }

  /** Chỗ này có nằm trên bệ nhảy không; `more` là nới thêm ra ngoài mép (m). */
  pad(x, z, more = 0) {
    return this.pads.some((k) => Math.hypot(k[0] - x, k[1] - z) < PAD.r + more);
  }

  /** Đẩy người chơi ra khỏi vật cản và giữ trong sân; sửa thẳng vào p. */
  push(p, r = BODY.r) {
    for (const b of this.blocks) {
      if (!stops(b, p.y) || !at(b, p.x, p.z, r)) continue;
      const dx = b.hw + r - Math.abs(p.x - b.x);
      const dz = b.hd + r - Math.abs(p.z - b.z);
      if (dx < dz) p.x += p.x < b.x ? -dx : dx;
      else p.z += p.z < b.z ? -dz : dz;
    }
    p.x = Math.max(r - this.size.x, Math.min(this.size.x - r, p.x));
    p.z = Math.max(r - this.size.z, Math.min(this.size.z - r, p.z));
  }

  /** Khoảng cách tia đi được tới vật cản, tường hoặc sàn, tối đa `far`. `d` dài 1. */
  ray(o, d, far = FAR) {
    let best = far;
    for (const b of this.blocks) {
      let t = slab(o[0], d[0], b.x - b.hw, b.x + b.hw, [0, best]);
      t = t && slab(o[2], d[2], b.z - b.hd, b.z + b.hd, t);
      t = t && slab(o[1], d[1], 0, b.h, t);
      if (t) best = Math.min(best, t[0]);
    }
    for (const [i, half] of [
      [0, this.size.x],
      [2, this.size.z],
    ])
      if (Math.abs(d[i]) > 1e-9) best = Math.min(best, (Math.sign(d[i]) * half - o[i]) / d[i]);
    if (d[1] < -1e-9) best = Math.min(best, -o[1] / d[1]);
    return Math.max(0, best);
  }

  /** Đi thẳng từ a tới b (đều là [x, z]) ở độ cao y, bề rộng r, có thông không. */
  clear(a, b, r, y = 0) {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    return !this.blocks.some((k) => {
      if (!stops(k, y)) return false;
      const t = slab(a[0], dx, k.x - k.hw - r, k.x + k.hw + r, [0, 1]);
      return t && slab(a[1], dz, k.z - k.hd - r, k.z + k.hd + r, t);
    });
  }

  /** Quả bom ở đây có chạm gì không. */
  solid([x, y, z]) {
    return (
      Math.abs(x) > this.size.x - BOMB.r ||
      Math.abs(z) > this.size.z - BOMB.r ||
      y < BOMB.r ||
      this.blocks.some((b) => y < b.h + BOMB.r && at(b, x, z, BOMB.r))
    );
  }
  /** Bom bay một bước. */
  fly(b) {
    b.v[1] -= MOVE.fall * FLY;
    for (const i of [0, 2, 1]) {
      const was = b.p[i];
      b.p[i] += b.v[i] * FLY;
      if (!this.solid(b.p)) continue;
      // chạm: nảy ngược lại, yếu đi; chạm mặt nằm ngang thì lăn chậm dần
      b.p[i] = was;
      b.v[i] *= -0.4;
      if (i === 1) {
        b.down = true;
        b.v[0] *= 0.8;
        b.v[2] *= 0.8;
      }
    }
  }
  /** Bay trọn một quả từ mắt theo hướng d: chỗ nổ và số bước bay. */
  lob(eye, d) {
    const b = toss(eye, d);
    const [rest, most] = [BOMB.fuse, BOMB.most].map((ms) => Math.round(ms / 1000 / FLY));
    let n = 0;
    for (let land = most; n < Math.min(most, land + rest); n++) {
      this.fly(b);
      if (b.down) land = Math.min(land, n + 1);
    }
    return { p: b.p, n };
  }
}

const block = (x, z, w, d, h) => ({ x, z, hw: w / 2, hd: d / 2, h });
/** Lặp một điểm hay một vật cản sang bên kia sân: hai bên trái phải, hai đầu, hoặc cả bốn góc. */
const sides = (x, z) => [
  [-x, z],
  [x, z],
];
const ends = (x, z) => [
  [x, -z],
  [x, z],
];
const corners = (x, z) => [...sides(x, -z), ...sides(x, z)];
const blocks = (list, w, d, h) => list.map(([x, z]) => block(x, z, w, d, h));

/** Các bản đồ, mỗi trận một cái, xoay vòng theo thứ tự này. Hình của từng cái ở src/scripts/game/arena.ts. */
export const MAPS = [
  new San({
    name: 'Sân đêm',
    size: { x: 18, z: 14 },
    blocks: [
      block(0, 0, 4, 4, 3),
      ...blocks(sides(9, 0), 1, 7, 3),
      ...blocks(ends(0, 8), 8, 1, 3),
      ...blocks(corners(5, 4.5), 2.4, 1, 1.1),
      ...blocks(corners(13.5, 6), 1, 3, 1.1),
      ...blocks(corners(13, 11), 2, 2, 2),
    ],
    spawns: [...corners(16, 12), ...sides(16, 0), ...ends(0, 12)],
    packs: [...sides(11.5, 0), ...ends(0, 5)],
    // hai bệ sau nằm ở đầu tường, hất dọc theo nóc (tường mỏng, nhảy ngang là bay qua luôn)
    pads: [...sides(3.4, 0), [5.6, -8], [-5.6, 8]],
    ways: [
      ...corners(7, 11),
      ...corners(11, 8),
      ...corners(6.5, 6.5),
      ...sides(11, 0),
      ...sides(5.5, 0),
      ...ends(0, 5),
    ],
  }),
  // hẹp, nhiều lối rẽ: hợp hoa cải và dao
  new San({
    name: 'Kho hàng',
    size: { x: 15, z: 12 },
    blocks: [
      block(0, 0, 3, 1.2, 1.1),
      ...blocks(corners(4.5, 3.2), 5, 1.6, 2.6),
      ...blocks(corners(10.5, 5.5), 1.6, 5, 2.6),
      ...blocks(sides(10.5, 0), 1.2, 2.4, 1.1),
      ...blocks(corners(4, 8), 3, 1.2, 1.1),
      ...blocks(ends(0, 7), 1.6, 2.6, 2.6),
    ],
    spawns: [...corners(13.2, 10.2), ...sides(13.2, 0), ...ends(0, 10.6)],
    packs: [...sides(8.4, 0), ...ends(0, 4.6)],
    pads: corners(8.35, 3.6),
    ways: [
      ...corners(8.35, 5.5),
      ...corners(8.35, 10.3),
      ...corners(13.2, 5),
      ...corners(3.5, 5.7),
      ...corners(4, 10.3),
      ...sides(8.35, 0),
      ...sides(4.5, 0),
      ...ends(0, 1.5),
      ...ends(0, 4.6),
    ],
  }),
  // rộng và thoáng, nhiều tường thấp để nhảy: hợp súng ngắm
  new San({
    name: 'Sân thượng',
    size: { x: 22, z: 15 },
    blocks: [
      block(0, 0, 3, 3, 2.8),
      ...blocks(corners(7, 4), 4, 0.8, 1.1),
      ...blocks(corners(12.5, 8.5), 0.8, 4, 1.1),
      ...blocks(sides(11, 0), 0.8, 5, 1.1),
      ...blocks(ends(0, 8), 5, 0.8, 1.1),
      ...blocks(corners(16.5, 3.5), 2, 2, 2.4),
      ...blocks(corners(5.5, 10.8), 2.2, 1.4, 2.2),
    ],
    spawns: [...corners(20, 13), ...sides(20, 0), ...ends(0, 13)],
    packs: [...sides(14, 0), ...ends(0, 4.5)],
    pads: [...sides(3, 0), ...sides(16.5, 0)],
    ways: [
      ...corners(19.5, 7),
      ...corners(16, 11),
      ...corners(9, 12.8),
      ...corners(9.8, 7),
      ...corners(14.3, 6),
      ...corners(3.8, 6.2),
      ...sides(14, 0),
      ...sides(7, 0),
      ...ends(0, 4.5),
      ...ends(0, 10.5),
    ],
  }),
];
