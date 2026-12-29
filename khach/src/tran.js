/**
 * Luật của một trận bắn súng: ai cũng là đối thủ của nhau. File này không biết gì về mạng: giờ được
 * đưa vào từ ngoài và mọi thông báo đi qua `out(tin, id)` (không có id là gửi cho cả phòng), nên thử được
 * bằng đồng hồ giả.
 *
 * Máy khách chỉ báo mình đứng đâu và bắn hướng nào. Có đi được tới đó không, có trúng không, còn bao nhiêu
 * máu và điểm đều do ở đây tính.
 */
import {
  aim,
  BODY,
  BOMB,
  FLY,
  GUNS,
  HEAD,
  HEAL,
  KNIFE,
  MAPS,
  MOVE,
  PAD,
  POWER,
  POWERS,
  rayBody,
  scatter,
  SWAP,
} from './san.js';

export const RULES = {
  /** Một trận, nghỉ giữa hai trận, chờ hồi sinh, không bị bắn sau khi hồi sinh (ms). */
  play: 180e3,
  rest: 10e3,
  dead: 3000,
  safe: 1500,
  hp: 100,
  /** Người chơi hạ được đối thủ thì hồi chừng này máu. */
  prize: 25,
  seats: 8,
  /** Robot vào thêm cho đủ số đấu thủ này. */
  crowd: 4,
  /** Đứng yên quá lâu thì mời ra. */
  idle: 60e3,
};
/** Bù trễ mạng: tính trúng theo chỗ đối thủ đứng lúc người bắn nhìn thấy, lùi tối đa chừng này. */
const BACK = 400;
/** Nới tốc độ cho mạng chập chờn, và quãng đường dồn lại được tối đa sau một lần khựng (m). */
const SLACK = 1.15;
const BURST = 4;
/** Hết giờ chạy nhanh rồi vẫn nới thêm chừng này, vì đồng hồ của trình duyệt chậm hơn vì đường truyền (ms). */
const LATE = 500;
const HOP = MOVE.jump ** 2 / (2 * MOVE.fall);
/** Bệ nhảy hất cao tới đâu (m). */
const FLING = PAD.push ** 2 / (2 * MOVE.fall);
const TALL = Math.max(...MAPS.flatMap((m) => m.blocks.map((b) => b.h)));
/** Bay lâu nhất có thể (giây): bị bệ hất lên rồi rơi về sàn, hoặc nhảy từ nóc cao nhất xuống. */
const AIR = Math.max(
  (2 * PAD.push) / MOVE.fall,
  (MOVE.jump + Math.sqrt(MOVE.jump ** 2 + 2 * MOVE.fall * TALL)) / MOVE.fall,
);
/** Robot: chậm hơn và bắn yếu hơn người. */
const BOT = {
  speed: 3.4,
  see: 17,
  react: 650,
  gap: 750,
  miss: 0.075,
  gun: { ...GUNS[0], hurt: 8, head: 8 },
};

const num = (v, max) => Number.isFinite(v) && Math.abs(v) <= max;
/** Giờ của khung hình người chơi đang nhìn, lùi tối đa BACK. */
const seenAt = (at, now) => (Number.isFinite(at) ? Math.min(now, Math.max(now - BACK, at)) : now);
/** Trên bản đồ này, từ a nhìn thẳng tới b có thông không. */
function seen(map, a, b) {
  const v = b.map((k, i) => k - a[i]);
  const d = Math.hypot(...v);
  return (
    d < 0.01 ||
    map.ray(
      a,
      v.map((k) => k / d),
      d,
    ) >=
      d - 0.01
  );
}
const cm = (v) => Math.round(v * 100) / 100;
const isAim = (d) => Array.isArray(d) && d.length === 2 && num(d[0], 7) && num(d[1], 1.5);
const gunNo = (n) => (Number.isInteger(n) && GUNS[n] ? n : 0);

export class Tran {
  people = new Map();
  phase = 'dau';
  ends = 0;
  last = 0;
  next = 1;
  /** Bom đang bay, và lúc từng hộp máu có lại (0 là đang có). */
  bombs = [];
  packs = [];
  /** Vật phẩm mạnh sắp hoặc đang có ở giữa sân: loại (số thứ tự trong POWERS) và lúc xuất hiện. */
  gift = { kind: 0, at: 0 };

  /** `first` là số thứ tự bản đồ của trận đầu tiên, các trận sau lần lượt theo MAPS. */
  constructor(out, random = Math.random, first = 0) {
    this.out = out;
    this.random = random;
    this.no = (first + MAPS.length - 1) % MAPS.length;
    this.clean(0);
  }
  get map() {
    return MAPS[this.no];
  }

  get humans() {
    return [...this.people.values()].filter((p) => !p.bot).length;
  }
  face = ({ id, name, look, bot, gun }) => ({ id, name, look, bot, gun });
  clock = (now) => ({
    phase: this.phase,
    ends: this.ends,
    now,
    packs: this.packs,
    gift: this.gift,
    map: this.no,
  });
  score = () =>
    [...this.people.values()]
      .map(({ id, kills, deaths }) => ({ id, kills, deaths }))
      .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || a.id - b.id);

  /** Thêm một người; trả về null nếu hết chỗ. */
  join(name, look, now, gun = 0) {
    if (this.humans >= RULES.seats) return null;
    // phòng đang trống: trận bắt đầu khi người đầu tiên bước vào
    if (!this.humans) {
      this.phase = 'dau';
      this.ends = now + RULES.play;
      this.last = now;
      this.go(now);
    }
    const p = this.add(name, look, false, now, gunNo(gun));
    this.crowd(now);
    return p;
  }
  /** Mọi thứ người vừa vào cần biết; gọi sau khi nơi gọi đã gắn id với kết nối. */
  hello(p, now) {
    this.out(
      {
        t: 'chao',
        me: p.id,
        p: this.place(p),
        ...this.clock(now),
        people: [...this.people.values()].map(this.face),
        score: this.score(),
      },
      p.id,
    );
  }
  /** Dọn bom, bày lại hộp máu và hẹn giờ vật phẩm mạnh. */
  clean(now) {
    this.bombs = [];
    this.packs = this.map.packs.map(() => 0);
    this.gift = { kind: this.gift.kind, at: now + POWER.first };
  }
  /** Sang bản đồ kế tiếp. */
  go(now) {
    this.no = (this.no + 1) % MAPS.length;
    this.clean(now);
  }
  /** Chọn súng: có tác dụng từ lần hồi sinh sau. */
  pick(id, gun) {
    const p = this.people.get(id);
    if (p) p.want = gunNo(gun);
  }
  add(name, look, bot, now, gun = 0) {
    const p = { id: this.next++, name, look, bot, gun, want: gun, kills: 0, deaths: 0, seen: now };
    this.people.set(p.id, p);
    this.out({ t: 'vao', ...this.face(p) });
    this.spawn(p, now);
    return p;
  }
  leave(id, now) {
    if (!this.people.delete(id)) return;
    this.out({ t: 'roi', id });
    this.crowd(now);
  }
  /** Thêm bớt robot cho đủ đấu thủ; không còn người thì robot cũng nghỉ. */
  crowd(now) {
    const bots = [...this.people.values()].filter((p) => p.bot);
    const want = this.humans ? Math.max(0, RULES.crowd - this.humans) : 0;
    for (const b of bots.slice(want)) {
      this.people.delete(b.id);
      this.out({ t: 'roi', id: b.id });
    }
    for (let i = bots.length; i < want; i++) {
      const used = new Set([...this.people.values()].map((p) => p.name));
      const name = ['Robot Cam', 'Robot Xanh', 'Robot Tím'].find((n) => !used.has(n)) ?? 'Robot';
      this.add(name, [0, i % 6, 0, 0], true, now);
    }
  }

  /** Hồi sinh ở chỗ xa mọi người nhất. */
  spawn(p, now) {
    const others = [...this.people.values()].filter((o) => o !== p && o.hp > 0);
    const far = ([x, z]) => Math.min(99, ...others.map((o) => Math.hypot(o.x - x, o.z - z)));
    const [x, z] = this.map.spawns
      .map((s) => [far(s), this.random(), s])
      .sort((a, b) => b[0] - a[0] || a[1] - b[1])[0][2];
    Object.assign(p, {
      x,
      y: 0,
      z,
      yaw: Math.atan2(-x, -z),
      pitch: 0,
      hp: RULES.hp,
      back: 0,
      safe: now + RULES.safe,
      gun: p.want,
      ammo: GUNS[p.want].clip,
      load: 0,
      shot: 0,
      cut: 0,
      bombs: BOMB.count,
      threw: 0,
      // quãng đường còn được đi, cộng dần theo thời gian
      run: 0,
      moved: now,
      // lúc rời mặt đứng (0 là đang đứng) và độ cao của mặt đứng gần nhất
      air: 0,
      base: 0,
      // đang bay vì bệ nhảy hất
      flung: false,
      // vật phẩm mạnh: gấp đôi sát thương và chạy nhanh tới lúc nào, khiên còn đỡ được bao nhiêu máu
      twice: 0,
      fast: 0,
      armor: 0,
      told: 0,
      trail: [],
      // robot: điểm đang tới, điểm vừa rời, mục tiêu và lúc nhìn thấy
      to: -1,
      from: -1,
      prey: 0,
      spot: 0,
    });
    this.out({ t: 'song', id: p.id, p: this.place(p), gun: p.gun });
  }
  place = (p) => [cm(p.x), cm(p.y), cm(p.z), cm(p.yaw), cm(p.pitch)];

  /** Người chơi báo chỗ đứng mới. Đi quá nhanh, xuyên vật cản hay bay thì bị kéo về chỗ cũ. */
  move(id, to, now) {
    const p = this.people.get(id);
    if (!p || p.hp <= 0) return;
    const ok =
      Array.isArray(to) &&
      to.length === 5 &&
      num(to[0], 50) &&
      num(to[1], 50) &&
      num(to[2], 50) &&
      num(to[3], 7) &&
      num(to[4], 1.5);
    if (!ok) return;
    const [x, y, z, yaw, pitch] = to;
    const speed = MOVE.speed * (p.fast && now < p.fast + LATE ? POWER.quick : 1);
    p.run = Math.min(BURST, p.run + ((now - p.moved) / 1000) * speed * SLACK);
    p.moved = now;
    const d = Math.hypot(x - p.x, z - p.z);
    const floor = this.map.under(x, z, BODY.r + 0.05, y + 0.05);
    const up = y > floor + 0.05;
    // nới quanh bệ, vì tin tới theo từng nhịp chứ không đúng lúc giẫm vào bệ
    const near = this.map.pad(x, z, 0.5) || this.map.pad(p.x, p.z, 0.5);
    const top = Math.max(p.base + HOP, near || p.flung ? FLING : 0);
    const long = up && p.air && now - p.air > AIR * 1000 + 350;
    if (
      d > p.run + 0.05 ||
      y < -0.02 ||
      y > top + 0.1 ||
      long ||
      // nới độ cao một chút, vì tin tới theo từng nhịp chứ không đúng lúc chân chạm mép
      this.map.blocked(x, z, BODY.r - 0.07, y + 0.1) ||
      !this.map.clear([p.x, p.z], [x, z], 0.1, Math.max(p.y, y) + 0.1)
    ) {
      // vẫn nhận hướng nhìn, chỉ không nhận chỗ đứng
      p.yaw = yaw;
      p.pitch = pitch;
      if (long) p.y = this.map.under(p.x, p.z, BODY.r, p.y);
      if (now - p.told > 150) {
        p.told = now;
        this.out({ t: 've', p: this.place(p) }, id);
      }
      return;
    }
    if (d > 0.01 || Math.abs(yaw - p.yaw) > 0.005 || Math.abs(pitch - p.pitch) > 0.005)
      p.seen = now;
    p.run -= d;
    p.air = up ? p.air || now : 0;
    p.flung = near || (up && p.flung);
    if (!up) p.base = floor;
    Object.assign(p, { x, y: Math.max(0, y), z, yaw, pitch });
  }

  reload(id, now) {
    const p = this.people.get(id);
    if (!p || p.hp <= 0 || p.load || p.ammo === GUNS[p.gun].clip) return;
    p.seen = now;
    this.load(p, now);
  }
  load(p, now) {
    const { load } = GUNS[p.gun];
    p.load = now + load;
    this.out({ t: 'nap', id: p.id, ms: load });
  }

  /** Người này có đang ra đòn được không, và hướng gửi lên có hợp lệ không. */
  ready(id, d) {
    const p = this.people.get(id);
    return p && p.hp > 0 && this.phase === 'dau' && isAim(d) ? p : null;
  }
  /** Chém: trúng người gần nhất trong tầm với, ở phía trước và không có gì chắn giữa. */
  stab(id, d, at, now) {
    const p = this.ready(id, d);
    if (!p || now < p.cut - 60) return;
    p.cut = Math.max(now, p.cut) + KNIFE.gap;
    p.shot = Math.max(p.shot, now + SWAP);
    p.seen = now;
    p.safe = 0;
    [p.yaw, p.pitch] = d;
    const eye = [p.x, p.y + BODY.eye, p.z];
    const when = seenAt(at, now);
    let near = KNIFE.far;
    let hit = null;
    for (const q of this.people.values()) {
      if (q === p || q.hp <= 0) continue;
      const w = this.was(q, when);
      const [x, z] = [w[0] - p.x, w[2] - p.z];
      const far = Math.hypot(x, z);
      const turn = Math.atan2(x, z) - d[0];
      if (far > near || Math.abs(w[1] - p.y) > 1.5) continue;
      if (far > 0.3 && Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > KNIFE.wide) continue;
      if (!seen(this.map, eye, [w[0], w[1] + 1, w[2]])) continue;
      [near, hit] = [far, q];
    }
    this.out({ t: 'chem', id, hit: hit?.id ?? 0 });
    if (hit) this.wound(hit, p.id, KNIFE.hurt, now, 'dao');
  }
  /** Ném bom. Đường bay tính trọn ngay lúc ném, tới giờ thì nổ ở chỗ đã tính. */
  bomb(id, d, now) {
    const p = this.ready(id, d);
    if (!p || p.bombs < 1 || now < p.threw + BOMB.gap - 60) return;
    p.bombs--;
    p.threw = now;
    p.seen = now;
    p.safe = 0;
    [p.yaw, p.pitch] = d;
    const eye = [cm(p.x), cm(p.y + BODY.eye), cm(p.z)];
    const way = [cm(d[0]), cm(d[1])];
    const b = this.map.lob(eye, aim(...way));
    const n = this.next++;
    this.bombs.push({ n, by: id, p: b.p.map(cm), at: now + b.n * FLY * 1000 });
    this.out({ t: 'bom', n, id, p: eye, d: way, at: now, left: p.bombs });
  }
  /** Bom nổ: ai trong tầm mà không có gì chắn thì mất máu, càng gần càng nặng, kể cả người ném. */
  blast(b, now) {
    this.out({ t: 'no', n: b.n, p: b.p });
    const o = [b.p[0], b.p[1] + 0.2, b.p[2]];
    for (const q of [...this.people.values()]) {
      if (q.hp <= 0) continue;
      const high = Math.max(q.y, Math.min(q.y + BODY.tall, b.p[1]));
      const flat = Math.max(0, Math.hypot(q.x - b.p[0], q.z - b.p[2]) - BODY.hit);
      const far = Math.hypot(flat, high - b.p[1]);
      if (far >= BOMB.wide) continue;
      if (![0.4, 1, 1.7].some((h) => seen(this.map, o, [q.x, q.y + h, q.z]))) continue;
      this.wound(q, b.by, Math.round(BOMB.hurt * (1 - (0.8 * far) / BOMB.wide)), now, 'bom');
    }
  }

  /** Người chơi bắn theo hướng d = [yaw, pitch]; `at` là giờ của khung hình họ đang nhìn. */
  fire(id, d, at, now) {
    const p = this.ready(id, d);
    if (!p) return;
    const gun = GUNS[p.gun];
    this.refill(p, now);
    // cho sớm một chút vì mạng lúc nhanh lúc chậm, nhưng tính dồn nên không bắn nhanh hơn nhịp được
    if (p.load || p.ammo < 1 || now < p.shot - 60) return;
    p.shot = Math.max(now, p.shot) + gun.gap;
    p.cut = Math.max(p.cut, now + SWAP);
    p.seen = now;
    [p.yaw, p.pitch] = d;
    const ways = scatter(gun, p.ammo).map(([x, y]) => [d[0] + x, d[1] + y]);
    p.ammo--;
    this.shoot(p, ways, gun, seenAt(at, now), now);
    if (!p.ammo) this.load(p, now);
  }
  refill(p, now) {
    if (!p.load || now < p.load) return;
    p.load = 0;
    p.ammo = GUNS[p.gun].clip;
  }
  /** Bắn các tia theo `ways` (đều là [ngang, dọc]); trúng nhiều tia vào một người thì cộng lại. */
  shoot(p, ways, gun, when, now) {
    p.safe = 0;
    const o = [p.x, p.y + BODY.eye, p.z];
    const hurt = new Map();
    const heads = new Set();
    const rays = ways.map(([yaw, pitch]) => {
      const d = aim(yaw, pitch);
      let far = this.map.ray(o, d, gun.far);
      let hit = null;
      let head = false;
      for (const q of this.people.values()) {
        if (q === p || q.hp <= 0 || (p.bot && q.bot)) continue;
        const w = this.was(q, when);
        const t = rayBody(o, d, w, far);
        if (t !== null) [far, hit, head] = [t, q, o[1] + d[1] * t - w[1] >= HEAD];
      }
      if (hit) hurt.set(hit, (hurt.get(hit) ?? 0) + (head ? gun.head : gun.hurt));
      if (head && gun.head > gun.hurt) heads.add(hit);
      return { d: [cm(yaw), cm(pitch)], far: cm(far), hit: hit?.id ?? 0 };
    });
    const [first, ...more] = rays;
    this.out({ t: 'ban', id: p.id, ...first, ammo: p.ammo, ...(more.length && { more }) });
    for (const [q, n] of hurt) this.wound(q, p.id, n, now, 'sung', heads.has(q));
  }
  /** Trừ khiên trước rồi tới máu; hết máu thì tính điểm cho người đánh, tự hạ mình thì không. */
  wound(q, by, hurt, now, how, head = false) {
    if (now < q.safe) return;
    const p = this.people.get(by);
    const full = p && p !== q && now < p.twice ? hurt * POWER.twice : hurt;
    const soak = Math.min(q.armor, full);
    q.armor -= soak;
    q.hp = Math.max(0, q.hp - full + soak);
    this.out({
      t: 'trung',
      id: q.id,
      by,
      hp: q.hp,
      how,
      ...(head && { head: 1 }),
      ...(soak && { soak, armor: q.armor }),
    });
    if (q.hp) return;
    q.deaths++;
    q.back = now + RULES.dead;
    if (p && p !== q) {
      p.kills++;
      if (!p.bot && p.hp > 0) p.hp = Math.min(RULES.hp, p.hp + RULES.prize);
    }
    this.out({ t: 'ha', id: q.id, by, back: q.back, how });
    this.out({ t: 'diem', score: this.score() });
  }
  /** Chỗ người này đứng vào lúc `t`. */
  was(q, t) {
    const i = q.trail.findIndex((k) => k.at >= t);
    if (i < 0) return [q.x, q.y, q.z];
    const b = q.trail[i];
    const a = q.trail[i - 1] ?? b;
    const k = b.at > a.at ? (t - a.at) / (b.at - a.at) : 0;
    return a.p.map((v, n) => v + (b.p[n] - v) * k);
  }

  /** Một nhịp của phòng. Trả về những người đứng yên quá lâu để nơi gọi đóng kết nối. */
  tick(now) {
    const dt = Math.min(0.2, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (now >= this.ends) this.turn(now);
    for (const b of this.bombs.filter((k) => now >= k.at)) this.blast(b, now);
    this.bombs = this.bombs.filter((k) => now < k.at);
    for (const p of this.people.values()) {
      this.refill(p, now);
      if (p.hp <= 0) {
        if (now >= p.back) this.spawn(p, now);
      } else if (p.bot) this.think(p, dt, now);
    }
    for (const p of this.people.values()) {
      this.heal(p, now);
      this.take(p, now);
    }
    const list = [];
    for (const p of this.people.values()) {
      if (p.hp > 0) {
        p.trail.push({ at: now, p: [p.x, p.y, p.z] });
        while (p.trail[0].at < now - BACK - 100) p.trail.shift();
      }
      list.push([p.id, ...this.place(p), p.hp, this.marks(p, now)]);
    }
    this.out({ t: 'n', at: now, list });
    return [...this.people.values()]
      .filter((p) => !p.bot && now - p.seen > RULES.idle)
      .map((p) => p.id);
  }
  /** Dấu hiệu để người khác thấy, cộng lại: 1 đang được che, 2 gấp đôi sát thương, 4 có khiên, 8 chạy nhanh. */
  marks = (p, now) =>
    (now < p.safe ? 1 : 0) + (now < p.twice ? 2 : 0) + (p.armor ? 4 : 0) + (now < p.fast ? 8 : 0);
  /** Lên tới vật phẩm mạnh thì được dùng ngay; robot không lấy. */
  take(p, now) {
    const { kind, at } = this.gift;
    const [x, y, z] = this.map.gift;
    if (p.bot || p.hp <= 0 || this.phase !== 'dau' || now < at) return;
    if (Math.hypot(p.x - x, p.z - z) >= POWER.near || Math.abs(p.y - y) > 1) return;
    const until = now + POWER.last;
    if (kind === 0) p.twice = until;
    else if (kind === 1) p.armor = POWER.armor;
    else p.fast = until;
    this.gift = { kind: (kind + 1) % POWERS.length, at: now + POWER.back };
    this.out({ t: 'qua', id: p.id, kind, until, gift: this.gift });
  }
  /** Đứng lên hộp máu khi đang bị thương thì được hồi. */
  heal(p, now) {
    if (p.bot || p.hp <= 0 || p.hp >= RULES.hp) return;
    const i = this.map.packs.findIndex(
      ([x, z], k) => now >= this.packs[k] && Math.hypot(p.x - x, p.z - z) < HEAL.near,
    );
    if (i < 0) return;
    p.hp = Math.min(RULES.hp, p.hp + HEAL.hp);
    this.packs[i] = now + HEAL.back;
    this.out({ t: 'mau', i, id: p.id, hp: p.hp, back: this.packs[i] });
  }
  /** Hết trận thì nghỉ, hết nghỉ thì xóa điểm và vào trận mới. */
  turn(now) {
    const over = this.phase === 'dau';
    this.phase = over ? 'nghi' : 'dau';
    this.ends = now + (over ? RULES.rest : RULES.play);
    if (over) this.clean(this.ends);
    else this.go(now);
    this.out({ t: 'tran', ...this.clock(now), score: this.score() });
    if (over) return;
    for (const p of this.people.values()) Object.assign(p, { kills: 0, deaths: 0, hp: 0 });
    for (const p of this.people.values()) this.spawn(p, now);
    this.out({ t: 'diem', score: this.score() });
  }

  /** Robot đi theo các điểm nối nhau, thấy người thì dừng một nhịp rồi bắn, có lúc trượt. */
  think(p, dt, now) {
    if (this.phase !== 'dau') return;
    const eye = [p.x, BODY.eye, p.z];
    let prey = null;
    let near = BOT.see;
    for (const q of this.people.values()) {
      if (q.bot || q.hp <= 0 || now < q.safe) continue;
      const v = [q.x - p.x, q.y + 1 - BODY.eye, q.z - p.z];
      const d = Math.hypot(...v);
      if (d < 0.01 || d >= near) continue;
      if (
        this.map.ray(
          eye,
          v.map((k) => k / d),
        ) < d
      )
        continue;
      [near, prey] = [d, q];
    }
    if (prey?.id !== p.prey) {
      p.prey = prey?.id ?? 0;
      p.spot = now;
    }
    if (prey) {
      p.yaw = Math.atan2(prey.x - p.x, prey.z - p.z);
      p.pitch = Math.atan2(prey.y + 1 - BODY.eye, Math.hypot(prey.x - p.x, prey.z - p.z));
      if (now - p.spot > BOT.react && now >= p.shot) {
        p.shot = now + BOT.gap * (0.8 + this.random() * 0.6);
        const off = () => (this.random() - 0.5) * 2 * BOT.miss;
        this.shoot(p, [[p.yaw + off(), p.pitch + off()]], BOT.gun, now, now);
      }
    }
    if (p.to < 0) p.to = this.nearest(p);
    if (p.to < 0) return;
    const [x, z] = this.map.nodes[p.to];
    const d = Math.hypot(x - p.x, z - p.z);
    const step = BOT.speed * (prey ? 0.5 : 1) * dt;
    if (d <= step) {
      [p.x, p.z] = [x, z];
      const ways = this.map.links[p.to].filter((k) => k !== p.from);
      p.from = p.to;
      p.to = ways[Math.floor(this.random() * ways.length)] ?? p.from;
      return;
    }
    p.x += ((x - p.x) / d) * step;
    p.z += ((z - p.z) / d) * step;
    if (!prey) p.yaw = Math.atan2(x - p.x, z - p.z);
  }
  nearest(p) {
    let best = -1;
    let bd = Infinity;
    this.map.nodes.forEach(([x, z], i) => {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < bd && this.map.clear([p.x, p.z], [x, z], BODY.r)) [bd, best] = [d, i];
    });
    return best;
  }
}
