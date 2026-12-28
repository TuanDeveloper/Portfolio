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
  blocked,
  BODY,
  clear,
  GUN,
  LINKS,
  MOVE,
  NODES,
  rayBody,
  rayField,
  SPAWNS,
} from './san.js';

export const RULES = {
  /** Một trận, nghỉ giữa hai trận, chờ hồi sinh, không bị bắn sau khi hồi sinh (ms). */
  play: 180e3,
  rest: 10e3,
  dead: 3000,
  safe: 1500,
  hp: 100,
  hurt: 20,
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
const HOP = MOVE.jump ** 2 / (2 * MOVE.fall);
const AIR = (2 * MOVE.jump) / MOVE.fall;
/** Robot: chậm hơn và bắn yếu hơn người. */
const BOT = { speed: 3.4, see: 17, react: 650, gap: 750, hurt: 8, miss: 0.075 };

const num = (v, max) => Number.isFinite(v) && Math.abs(v) <= max;
const cm = (v) => Math.round(v * 100) / 100;

export class Tran {
  people = new Map();
  phase = 'dau';
  ends = 0;
  last = 0;
  next = 1;

  constructor(out, random = Math.random) {
    this.out = out;
    this.random = random;
  }

  get humans() {
    return [...this.people.values()].filter((p) => !p.bot).length;
  }
  face = ({ id, name, look, bot }) => ({ id, name, look, bot });
  clock = (now) => ({ phase: this.phase, ends: this.ends, now });
  score = () =>
    [...this.people.values()]
      .map(({ id, kills, deaths }) => ({ id, kills, deaths }))
      .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || a.id - b.id);

  /** Thêm một người; trả về null nếu hết chỗ. */
  join(name, look, now) {
    if (this.humans >= RULES.seats) return null;
    // phòng đang trống: trận bắt đầu khi người đầu tiên bước vào
    if (!this.humans) {
      this.phase = 'dau';
      this.ends = now + RULES.play;
      this.last = now;
    }
    const p = this.add(name, look, false, now);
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
  add(name, look, bot, now) {
    const p = { id: this.next++, name, look, bot, kills: 0, deaths: 0, seen: now };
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
    const [x, z] = SPAWNS.map((s) => [far(s), this.random(), s]).sort(
      (a, b) => b[0] - a[0] || a[1] - b[1],
    )[0][2];
    Object.assign(p, {
      x,
      y: 0,
      z,
      yaw: Math.atan2(-x, -z),
      pitch: 0,
      hp: RULES.hp,
      back: 0,
      safe: now + RULES.safe,
      ammo: GUN.clip,
      load: 0,
      shot: 0,
      // quãng đường còn được đi, cộng dần theo thời gian
      run: 0,
      moved: now,
      air: 0,
      told: 0,
      trail: [],
      // robot: điểm đang tới, điểm vừa rời, mục tiêu và lúc nhìn thấy
      to: -1,
      from: -1,
      prey: 0,
      spot: 0,
    });
    this.out({ t: 'song', id: p.id, p: this.place(p) });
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
    p.run = Math.min(BURST, p.run + ((now - p.moved) / 1000) * MOVE.speed * SLACK);
    p.moved = now;
    const d = Math.hypot(x - p.x, z - p.z);
    const up = y > 0.02;
    const long = up && p.air && now - p.air > AIR * 1000 + 350;
    if (
      d > p.run + 0.05 ||
      y < -0.02 ||
      y > HOP + 0.1 ||
      long ||
      blocked(x, z, BODY.r - 0.07) ||
      !clear([p.x, p.z], [x, z], 0.1)
    ) {
      // vẫn nhận hướng nhìn, chỉ không nhận chỗ đứng
      p.yaw = yaw;
      p.pitch = pitch;
      if (long) p.y = 0;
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
    Object.assign(p, { x, y: Math.max(0, y), z, yaw, pitch });
  }

  reload(id, now) {
    const p = this.people.get(id);
    if (!p || p.hp <= 0 || p.load || p.ammo === GUN.clip) return;
    p.seen = now;
    this.load(p, now);
  }
  load(p, now) {
    p.load = now + GUN.load;
    this.out({ t: 'nap', ms: GUN.load }, p.id);
  }

  /** Người chơi bắn theo hướng d = [yaw, pitch]; `at` là giờ của khung hình họ đang nhìn. */
  fire(id, d, at, now) {
    const p = this.people.get(id);
    if (!p || p.hp <= 0 || this.phase !== 'dau') return;
    if (!Array.isArray(d) || d.length !== 2 || !num(d[0], 7) || !num(d[1], 1.5)) return;
    this.refill(p, now);
    // cho sớm một chút vì mạng lúc nhanh lúc chậm, nhưng tính dồn nên không bắn nhanh hơn nhịp được
    if (p.load || p.ammo < 1 || now < p.shot - 60) return;
    p.shot = Math.max(now, p.shot) + GUN.gap;
    p.seen = now;
    p.ammo--;
    [p.yaw, p.pitch] = d;
    const when = Number.isFinite(at) ? Math.min(now, Math.max(now - BACK, at)) : now;
    this.shoot(p, d[0], d[1], RULES.hurt, when, now);
    if (!p.ammo) this.load(p, now);
  }
  refill(p, now) {
    if (!p.load || now < p.load) return;
    p.load = 0;
    p.ammo = GUN.clip;
  }
  shoot(p, yaw, pitch, hurt, when, now) {
    p.safe = 0;
    const o = [p.x, p.y + BODY.eye, p.z];
    const d = aim(yaw, pitch);
    let far = rayField(o, d);
    let hit = null;
    for (const q of this.people.values()) {
      if (q === p || q.hp <= 0 || (p.bot && q.bot)) continue;
      const t = rayBody(o, d, this.was(q, when), far);
      if (t !== null) [far, hit] = [t, q];
    }
    const ray = { id: p.id, d: [cm(yaw), cm(pitch)], far: cm(far), hit: hit?.id ?? 0 };
    this.out({ t: 'ban', ...ray, ammo: p.ammo });
    if (!hit || now < hit.safe) return;
    hit.hp = Math.max(0, hit.hp - hurt);
    this.out({ t: 'trung', id: hit.id, by: p.id, hp: hit.hp });
    if (hit.hp) return;
    hit.deaths++;
    hit.back = now + RULES.dead;
    p.kills++;
    this.out({ t: 'ha', id: hit.id, by: p.id, back: hit.back });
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
    for (const p of this.people.values()) {
      this.refill(p, now);
      if (p.hp <= 0) {
        if (now >= p.back) this.spawn(p, now);
      } else if (p.bot) this.think(p, dt, now);
    }
    const list = [];
    for (const p of this.people.values()) {
      if (p.hp > 0) {
        p.trail.push({ at: now, p: [p.x, p.y, p.z] });
        while (p.trail[0].at < now - BACK - 100) p.trail.shift();
      }
      list.push([p.id, ...this.place(p), p.hp, now < p.safe ? 1 : 0]);
    }
    this.out({ t: 'n', at: now, list });
    return [...this.people.values()]
      .filter((p) => !p.bot && now - p.seen > RULES.idle)
      .map((p) => p.id);
  }
  /** Hết trận thì nghỉ, hết nghỉ thì xóa điểm và vào trận mới. */
  turn(now) {
    const over = this.phase === 'dau';
    this.phase = over ? 'nghi' : 'dau';
    this.ends = now + (over ? RULES.rest : RULES.play);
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
        rayField(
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
        this.shoot(p, p.yaw + off(), p.pitch + off(), BOT.hurt, now, now);
      }
    }
    if (p.to < 0) p.to = this.nearest(p);
    if (p.to < 0) return;
    const [x, z] = NODES[p.to];
    const d = Math.hypot(x - p.x, z - p.z);
    const step = BOT.speed * (prey ? 0.5 : 1) * dt;
    if (d <= step) {
      [p.x, p.z] = [x, z];
      const ways = LINKS[p.to].filter((k) => k !== p.from);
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
    NODES.forEach(([x, z], i) => {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < bd && clear([p.x, p.z], [x, z], BODY.r)) [bd, best] = [d, i];
    });
    return best;
  }
}
