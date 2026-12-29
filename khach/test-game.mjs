/** Thử phòng game: luật chơi bằng đồng hồ giả, rồi nối thật vào `npm run dev` đang mở. */
import assert from 'node:assert/strict';
import {
  aim,
  BODY,
  BOMB,
  FAR,
  FLY,
  GUNS,
  HEAL,
  KNIFE,
  LOW,
  PAD,
  POWER,
  MAPS,
  MOVE,
  rayBody,
  scatter,
  toss,
} from './src/san.js';
import { RULES, Tran } from './src/tran.js';

const LOOK = [1, 2, 3, 0];
const GUN = GUNS[0];
const [MAP] = MAPS;
const tests = [];
const test = (name, run) => tests.push([name, run]);

/** Một trận với đồng hồ giả, số ngẫu nhiên cố định; mặc định không có robot. */
/** Điểm này nằm trong vật cản nào không. */
const BLOCKED = (map, x, y, z) =>
  map.blocks.some((b) => y < b.h && Math.abs(x - b.x) < b.hw && Math.abs(z - b.z) < b.hd);
function make(people = 2, bots = false, map = 0) {
  const log = [];
  let s = 7;
  const g = new Tran(
    (m, id) => log.push({ ...m, to: id }),
    () => (s = (s * 16807) % 2147483647) / 2147483647,
    map,
  );
  if (!bots) g.crowd = () => {};
  const w = { g, log, now: 1e6 };
  w.ps = Array.from({ length: people }, (_, i) => g.join('P' + i, LOOK, w.now));
  w.wait = (ms) => {
    for (const end = w.now + ms; w.now < end;) {
      w.now = Math.min(end, w.now + 50);
      g.tick(w.now);
    }
  };
  w.put = (p, x, z) => Object.assign(p, { x, y: 0, z, trail: [], safe: 0 });
  /** Bắn vào giữa thân. */
  w.shoot = (p, q) => {
    const [x, y, z] = [q.x - p.x, q.y + 1 - p.y - BODY.eye, q.z - p.z];
    const flat = Math.hypot(x, z) - BODY.hit;
    g.fire(p.id, [Math.atan2(x, z), Math.atan2(y, flat)], w.now, w.now);
  };
  w.of = (t) => log.filter((m) => m.t === t);
  return w;
}

test('bản đồ: chỗ hồi sinh, hộp máu và đường robot đều thông, trên mọi bản đồ', () => {
  assert.equal(new Set(MAPS.map((m) => m.name)).size, 3);
  for (const m of MAPS) {
    for (const [x, z] of [...m.nodes, ...m.packs])
      assert.ok(!m.blocked(x, z, BODY.r), `${m.name} ${x},${z}`);
    const seen = new Set([0]);
    for (const i of seen) m.links[i].forEach((k) => seen.add(k));
    assert.equal(seen.size, m.nodes.length, m.name);
    m.links.forEach((l, i) => l.forEach((k) => assert.ok(m.links[k].includes(i))));
    assert.deepEqual([m.spawns.length, m.packs.length], [RULES.seats, 4]);
    // vật phẩm mạnh nằm trên nóc, đứng nhặt được
    const [x, y, z] = m.gift;
    assert.ok(y > 1 && !m.blocked(x, z, BODY.r, y), m.name);
  }
});
test('bản đồ: bị đẩy ra thì không còn kẹt', () => {
  for (const m of MAPS)
    for (let x = -24; x <= 24; x += 0.37)
      for (let z = -17; z <= 17; z += 0.37)
        for (const y of [0, 0.7, 1.1, 2.2]) {
          const p = { x, y, z };
          m.push(p);
          assert.ok(!m.blocked(p.x, p.z, BODY.r - 0.01, y), `${m.name} ${x},${z} -> ${p.x},${p.z}`);
        }
});
/** Đi bằng đúng cách của trình duyệt (walk trong main.ts), báo máy chủ 15 lần mỗi giây; trả về đường đã đi. */
const run = (w, p, [dx, dz], secs, hop = () => true) => {
  const { map } = w.g;
  const c = { x: p.x, y: p.y, z: p.z };
  const way = [];
  let rise = 0;
  let quiet = 0;
  for (let t = 0; t < secs; t += 1 / 60) {
    w.now += 1000 / 60;
    c.x += dx * MOVE.speed * (1 / 60);
    c.z += dz * MOVE.speed * (1 / 60);
    map.push(c);
    const floor = map.under(c.x, c.z, BODY.r, c.y);
    let landed = false;
    if (c.y > floor || rise > 0 || hop(t, c) || (!floor && map.pad(c.x, c.z))) {
      if (c.y <= floor && rise <= 0) {
        const pad = !floor && map.pad(c.x, c.z);
        rise = pad ? PAD.push : MOVE.jump;
        if (pad) w.g.move(p.id, [c.x, c.y, c.z, 0, 0], w.now);
      }
      rise -= MOVE.fall / 60;
      c.y += rise / 60;
      if (c.y <= floor) {
        c.y = floor;
        rise = 0;
        landed = true;
      }
    }
    quiet += 1 / 60;
    if (landed || quiet >= 1 / 15) {
      quiet = 0;
      w.g.move(p.id, [c.x, c.y, c.z, 0, 0], w.now);
      way.push([p.x, p.y, p.z]);
    }
  }
  return way;
};
test('nhảy: qua và đứng lên được mọi vật cản thấp, vật cao thì chặn, máy chủ không kéo về', () => {
  for (const [i, m] of MAPS.entries())
    for (const b of m.blocks)
      for (const [dx, dz] of [
        [1, 0],
        [0, 1],
      ]) {
        const w = make(1, false, i);
        const [a] = w.ps;
        const from = (dx ? b.hw : b.hd) + 1.1;
        const [x, z] = [b.x - dx * from, b.z - dz * from];
        // chỗ có bệ nhảy thì xét ở bài riêng
        if (m.blocked(x, z, BODY.r) || m.pad(x, z)) continue;
        w.put(a, x, z);
        const way = run(w, a, [dx, dz], 1.2);
        const over = way.some(([px, , pz]) => dx * (px - b.x) + dz * (pz - b.z) > 0);
        const name = `${m.name} ${b.x},${b.z}`;
        assert.equal(over, b.h < LOW, name);
        assert.equal(w.of('ve').length, 0, name);
      }
});
test('nhảy: đứng yên trên nóc được bao lâu cũng được, bước khỏi mép thì rơi xuống sàn', () => {
  const w = make(1);
  const [a] = w.ps;
  // vật cản thấp ở (5, 4.5), rộng 2,4 sâu 1
  w.put(a, 5, 2.9);
  let up = false;
  run(w, a, [0, 1], 0.27, () => !up && (up = true));
  run(w, a, [0, 0], 3, () => false);
  assert.ok(Math.abs(a.y - 1.1) < 1e-9, 'đứng trên nóc: ' + a.y);
  run(w, a, [1, 0], 0.8, () => false);
  assert.equal(a.y, 0);
  assert.ok(a.x > 6.5);
  assert.equal(w.of('ve').length, 0);
  // từ trên nóc nhảy tiếp thì cao hơn, nhưng vật cao vẫn chặn
  w.put(a, 5, 4.5);
  Object.assign(a, { y: 1.1, base: 1.1 });
  let first = true;
  const way = run(w, a, [0, 0], 1.2, () => first && !(first = false));
  assert.ok(Math.max(...way.map((p) => p[1])) > 2.4);
  assert.equal(w.of('ve').length, 0);
});
test('nhảy: đi xuyên vật thấp, đứng lơ lửng, bay cao quá đều bị kéo về', () => {
  const w = make(1);
  const [a] = w.ps;
  const back = (to, why) => {
    const was = [a.x, a.z];
    w.now += 1000;
    w.g.move(a.id, [...to, 0, 0], w.now);
    assert.deepEqual([a.x, a.z], was, why);
  };
  w.put(a, 5, 3.4);
  back([5, 0, 4.5], 'vào trong vật thấp');
  back([5, 0, 5.6], 'xuyên qua vật thấp');
  back([5, 0.8, 5.6], 'nhảy chưa tới nóc');
  w.put(a, -2.6, 0);
  back([0, 1.6, 0], 'lên nóc vật cao');
  w.put(a, -16, 0);
  back([-16, 1.8, 0.1], 'cao hơn sức nhảy');
  for (let i = 0; i < 40; i++) w.g.move(a.id, [-16, 1.1, 0, 0, 0], (w.now += 50));
  assert.equal(a.y, 0, 'cao bằng nóc nhưng dưới chân không có gì thì rơi');
  // đứng trên nóc rồi bước ra ngoài mà không rơi
  w.put(a, 5, 4.5);
  Object.assign(a, { y: 1.1, base: 1.1 });
  let z = 4.5;
  for (let i = 0; i < 60; i++) w.g.move(a.id, [5, 1.1, (z += 0.1), 0, 0], (w.now += 50));
  assert.equal(a.y, 0, 'không đi bộ trên không được');
});
test('bệ nhảy: chỗ đặt hợp lệ, hất lên được nóc cao gần đó, đi tiếp trên nóc và rơi xuống đều êm', () => {
  for (const [i, m] of MAPS.entries()) {
    assert.equal(m.pads.length, 4);
    for (const [x, z] of m.pads) {
      const name = `${m.name} ${x},${z}`;
      assert.ok(!m.blocked(x, z, BODY.r), name);
      for (const [a, b] of [...m.spawns, ...m.packs])
        assert.ok(Math.hypot(a - x, b - z) > 1.5, name);
      let landed = 0;
      for (let k = 0; k < 16; k++)
        // giữ phím chạy từng này giây rồi thả giữa chừng, như người lái để đáp xuống nóc
        for (const hold of [0.5, 0.7, 0.9, 1.1]) {
          const way = [Math.sin((k * Math.PI) / 8), Math.cos((k * Math.PI) / 8)];
          const w = make(1, false, i);
          const [a] = w.ps;
          w.put(a, x, z);
          const path = [
            ...run(w, a, way, hold, () => false),
            ...run(w, a, [0, 0], 1.2, () => false),
          ];
          if (a.y > LOW && a.y === m.under(a.x, a.z, BODY.r, a.y)) landed++;
          // bước tiếp khỏi mép thì rơi xuống sàn
          run(w, a, way, 2.5, () => false);
          assert.ok(Math.max(...path.map((p) => p[1])) > 3.4, name + ' bị hất lên');
          assert.equal(w.of('ve').length, 0, `${name} hướng ${k} giữ ${hold}`);
        }
      assert.ok(landed, name + ' lên được nóc');
    }
  }
});
test('bệ nhảy: không ở gần bệ thì không bay cao được, bay mãi cũng bị kéo xuống', () => {
  const w = make(1);
  const [a] = w.ps;
  w.put(a, -16, 0);
  w.g.move(a.id, [-16, 3.5, 0, 0, 0], (w.now += 200));
  assert.equal(a.y, 0);
  const [x, z] = MAPS[0].pads[0];
  w.put(a, x, z);
  w.g.move(a.id, [x, 5, z, 0, 0], (w.now += 200));
  assert.equal(a.y, 0, 'cao hơn sức bệ');
  for (let i = 0; i < 60; i++) w.g.move(a.id, [x, 3.9, z, 0, 0], (w.now += 50));
  assert.equal(a.y, 0, 'treo trên bệ mãi không được');
  // rời bệ, chạm sàn rồi thì hết được bay cao
  w.put(a, x, z);
  w.g.move(a.id, [x, 0, z, 0, 0], (w.now += 100));
  w.g.move(a.id, [x - 2.5, 0, z, 0, 0], (w.now += 600));
  w.g.move(a.id, [x - 4, 0, z, 0, 0], (w.now += 400));
  assert.equal(a.x, x - 4);
  w.g.move(a.id, [x - 4, 3, z, 0, 0], (w.now += 200));
  assert.equal(a.y, 0);
});
test('đổi bản đồ: mỗi trận một cái rồi xoay vòng, ai cũng hồi sinh đúng chỗ của bản đồ mới', () => {
  const w = make(2, true);
  w.ps.forEach((p) => (p.seen = Infinity));
  assert.equal(w.g.no, 0);
  for (const want of [1, 2, 0]) {
    w.wait(RULES.play);
    const rest = w.of('tran').at(-1);
    assert.deepEqual([rest.phase, rest.map], ['nghi', (want + 2) % 3], 'lúc nghỉ vẫn bản đồ cũ');
    w.wait(RULES.rest);
    const next = w.of('tran').at(-1);
    assert.deepEqual([next.phase, next.map, next.packs], ['dau', want, [0, 0, 0, 0]]);
    for (const p of w.g.people.values())
      assert.ok(!MAPS[want].blocked(p.x, p.z, BODY.r - 0.01), MAPS[want].name);
  }
  w.g.hello(w.ps[0], w.now);
  assert.equal(w.of('chao').at(-1).map, 0);
  // phòng trống rồi có người vào lại: sang bản đồ kế
  w.ps.forEach((p) => w.g.leave(p.id, w.now));
  w.g.join('Mới', LOOK, w.now);
  assert.equal(w.g.no, 1);
});
test('hai phòng chơi hai bản đồ cùng lúc thì không lẫn nhau', () => {
  const [a, b] = [make(1, false, 0), make(1, false, 1)];
  assert.deepEqual([a.g.map.name, b.g.map.name], ['Sân đêm', 'Kho hàng']);
  a.put(a.ps[0], -16, 0);
  b.put(b.ps[0], -14, 0);
  for (const w of [a, b]) w.g.move(w.ps[0].id, [-16, 0, 0.1, 0, 0], (w.now += 1000));
  assert.deepEqual([a.ps[0].z, b.ps[0].z], [0.1, 0]);
});
test('đường đạn: tường chặn, vật thấp thì qua đầu, sàn và trần', () => {
  const eye = (x, z) => [x, BODY.eye, z];
  assert.equal(MAP.ray(eye(-16, 0), [1, 0, 0]), 6.5);
  assert.equal(MAP.ray(eye(5, 2), [0, 0, 1]), 12);
  assert.equal(MAP.ray([5, 0.5, 2], [0, 0, 1]), 2);
  assert.equal(MAP.ray(eye(-16, 0), [0, -1, 0]), BODY.eye);
  assert.equal(MAP.ray(eye(-16, 0), [0, 1, 0]), FAR);
  assert.ok(Math.abs(rayBody([0, 1, 0], [0, 0, 1], [0, 0, 5]) - (5 - BODY.hit)) < 1e-9);
  assert.equal(rayBody([0, 1, 0], [0, 0, -1], [0, 0, 5]), null);
  assert.equal(rayBody([0, 1, 0], [0, 0, 1], [0.5, 0, 5]), null);
  assert.equal(rayBody([0, 2.5, 0], [0, 0, 1], [0, 0, 5]), null);
  assert.equal(rayBody([0, 1, 0], [0, 0, 1], [0, 1.2, 5]), null);
});

test('năm phát thì hạ, tính điểm, ba giây sau hồi sinh', () => {
  const w = make();
  const [a, b] = w.ps;
  w.put(a, -16, -8);
  w.put(b, -16, 0);
  for (let i = 0; i < 5; i++) {
    assert.equal(b.hp, 100 - i * 20);
    w.shoot(a, b);
    w.now += GUN.gap;
  }
  assert.equal(b.hp, 0);
  assert.deepEqual([a.kills, b.deaths, w.of('ha').length], [1, 1, 1]);
  assert.deepEqual(w.of('diem').at(-1).score[0], { id: a.id, kills: 1, deaths: 0 });
  w.wait(RULES.dead - GUN.gap - 100);
  assert.equal(b.hp, 0);
  w.wait(200);
  assert.equal(b.hp, 100);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 15, 'hồi sinh xa đối thủ');
});
test('không bắn xuyên tường được', () => {
  const w = make();
  const [a, b] = w.ps;
  w.put(a, -11, 0);
  w.put(b, -7, 0);
  w.shoot(a, b);
  assert.equal(b.hp, 100);
  assert.equal(w.of('ban')[0].hit, 0);
  assert.ok(Math.abs(w.of('ban')[0].far - 1.5) < 0.02, 'đạn dừng ở mặt tường');
});
test('người đứng trước đỡ đạn cho người đứng sau', () => {
  const w = make(3);
  const [a, b, c] = w.ps;
  w.put(a, -16, -8);
  w.put(b, -16, -2);
  w.put(c, -16, 2);
  w.shoot(a, c);
  assert.deepEqual([b.hp, c.hp], [80, 100]);
});
test('bắn dồn dập vẫn chỉ được đúng nhịp, hết đạn phải nạp', () => {
  const w = make();
  const [a] = w.ps;
  const from = w.now;
  for (; w.now < from + 2000; w.now += 10) w.g.fire(a.id, [0, 0], w.now, w.now);
  assert.ok(w.of('ban').length <= Math.ceil(2060 / GUN.gap) + 1, w.of('ban').length);
  for (; w.now < from + 2900; w.now += 10) w.g.fire(a.id, [0, 0], w.now, w.now);
  assert.equal(w.of('ban').length, GUN.clip);
  assert.equal(w.of('ban').at(-1).ammo, 0);
  assert.deepEqual([w.of('nap')[0].id, w.of('nap')[0].to], [a.id, undefined], 'cả phòng biết');
  w.now += GUN.load;
  w.g.fire(a.id, [0, 0], w.now, w.now);
  assert.equal(w.of('ban').length, GUN.clip + 1);
});
test('tự nạp: đang đầy thì bỏ qua, đang nạp thì không bắn được', () => {
  const w = make();
  const [a] = w.ps;
  w.g.reload(a.id, w.now);
  assert.equal(w.of('nap').length, 0);
  w.g.fire(a.id, [0, 0], w.now, w.now);
  w.now += 500;
  w.g.reload(a.id, w.now);
  w.g.fire(a.id, [0, 0], w.now, w.now);
  assert.equal(w.of('ban').length, 1);
  w.now += GUN.load;
  w.g.tick(w.now);
  assert.equal(a.ammo, GUN.clip);
});
test('đã hết máu thì không đi, không bắn, không trúng thêm', () => {
  const w = make();
  const [a, b] = w.ps;
  w.put(a, -16, -8);
  w.put(b, -16, 0);
  Object.assign(b, { hp: 0, back: w.now + 3000 });
  w.shoot(b, a);
  w.g.move(b.id, [-16, 0, 0.2, 0, 0], w.now + 100);
  w.shoot(a, b);
  assert.deepEqual([a.hp, b.z, b.deaths, w.of('ban').length], [100, 0, 0, 1]);
});
test('vừa hồi sinh thì chưa bị thương, bắn trước thì mất lớp che', () => {
  const w = make();
  const [a, b] = w.ps;
  w.put(a, -16, -8);
  w.put(b, -16, 0);
  b.safe = w.now + 1500;
  w.shoot(a, b);
  assert.equal(b.hp, 100);
  w.shoot(b, a);
  w.now += GUN.gap;
  w.shoot(a, b);
  assert.equal(b.hp, 80);
});

test('chạy đúng tốc độ thì được, kể cả khi tin tới dồn cục', () => {
  const w = make(1);
  const [a] = w.ps;
  w.put(a, -16, -12);
  let z = -12;
  for (let i = 0; i < 40; i++) {
    z += MOVE.speed * 0.066;
    // cứ năm tin thì tới cùng lúc
    if (i % 5 === 0) w.now += 330;
    w.g.move(a.id, [-16, 0, z, 0, 0], w.now);
  }
  assert.equal(w.of('ve').length, 0);
  assert.ok(Math.abs(a.z - z) < 1e-9);
});
test('chạy nhanh gấp đôi, nhảy cóc, xuyên tường, ra ngoài sân đều bị kéo về', () => {
  const w = make(1);
  const [a] = w.ps;
  w.put(a, -16, -12);
  let z = -12;
  const from = w.now;
  for (let i = 0; i < 30; i++) {
    w.now += 66;
    z += MOVE.speed * 2 * 0.066;
    w.g.move(a.id, [-16, 0, z, 0, 0], w.now);
  }
  assert.ok(w.of('ve').length > 0);
  assert.ok(a.z + 12 <= ((w.now - from) / 1000) * MOVE.speed * 1.15 + 0.1);
  for (const [x, zz, tx, tz] of [
    [-16, 0, 16, 0],
    [-10, 0, -8, 0],
    [-16, 0, -19, 0],
    [-10, 0, -9.3, 0],
  ]) {
    w.put(a, x, zz);
    a.run = 4;
    w.now += 1000;
    w.g.move(a.id, [tx, 0, tz, 0, 0], w.now);
    assert.deepEqual([a.x, a.z], [x, zz], `${x} -> ${tx}`);
  }
});
test('nhảy thì được, bay hay chui xuống sàn thì không', () => {
  const w = make(1);
  const [a] = w.ps;
  w.put(a, -16, 0);
  let y = 0;
  let v = MOVE.jump;
  let top = 0;
  do {
    w.now += 50;
    v -= MOVE.fall * 0.05;
    y = Math.max(0, y + v * 0.05);
    w.g.move(a.id, [-16, y, 0, 0, 0], w.now);
    top = Math.max(top, a.y);
  } while (y);
  assert.ok(top > 0.8 && a.y === 0);
  assert.equal(w.of('ve').length, 0);
  assert.ok(top > 1.2, 'cao hơn vật cản thấp');
  for (const bad of [3, -1]) {
    w.now += 500;
    w.g.move(a.id, [-16, bad, 0, 0, 0], w.now);
    assert.equal(a.y, 0);
  }
  for (let i = 0; i < 60; i++) w.g.move(a.id, [-16, 1, 0, 0, 0], (w.now += 50));
  assert.equal(a.y, 0, 'lơ lửng mãi thì rơi');
});
test('tin sai kiểu bị bỏ qua, trạng thái không hỏng', () => {
  const w = make(1);
  const [a] = w.ps;
  const was = [a.x, a.y, a.z];
  for (const p of [
    null,
    {},
    [],
    [1, 2],
    [NaN, 0, 0, 0, 0],
    ['1', 0, 0, 0, 0],
    [0, 0, 0, 1e9, 0],
    [null, 0, 0, 0, 0],
  ])
    w.g.move(a.id, p, (w.now += 100));
  for (const d of [null, 'x', [0], [NaN, 0], [0, 9], [{}, 0]]) w.g.fire(a.id, d, w.now, w.now);
  w.g.move(99, [0, 0, 0, 0, 0], w.now);
  w.g.fire(99, [0, 0], w.now, w.now);
  assert.deepEqual([a.x, a.y, a.z], was);
  assert.equal(w.of('ban').length, 0);
  w.g.fire(a.id, [0, 0], 'x', w.now);
  assert.equal(w.of('ban').length, 1);
});
test('bù trễ: trúng chỗ người bắn đang thấy, nhưng chỉ lùi 0,4 giây', () => {
  const run = (ago) => {
    const w = make();
    const [a, b] = w.ps;
    w.put(a, -16, -8);
    w.put(b, -16, 0);
    w.wait(200);
    const saw = w.now;
    // b chạy ngang ra khỏi đường đạn
    for (let i = 0; i < 6 + ago; i++) {
      b.x = Math.min(-11, b.x + 0.5);
      w.wait(50);
    }
    w.g.fire(a.id, [0, -0.1], saw, w.now);
    return b.hp;
  };
  assert.equal(run(0), 80);
  assert.equal(run(6), 100);
});

test('đủ 8 người thì hết chỗ; robot bù cho đủ 4 rồi nhường', () => {
  const w = make(1, true);
  const bots = () => [...w.g.people.values()].filter((p) => p.bot).length;
  assert.equal(bots(), 3);
  const more = [2, 3, 4, 5, 6, 7, 8].map((n) => {
    const p = w.g.join('N' + n, LOOK, w.now);
    assert.equal(bots(), Math.max(0, 4 - n));
    return p;
  });
  assert.equal(w.g.join('thừa', LOOK, w.now), null);
  more.forEach((p) => w.g.leave(p.id, w.now));
  assert.equal(bots(), 3);
  w.g.leave(w.ps[0].id, w.now);
  assert.equal(w.g.people.size, 0);
});
test('hết trận thì ngừng bắn, nghỉ xong xóa điểm; vào lại phòng trống là trận mới', () => {
  const w = make();
  const [a, b] = w.ps;
  a.kills = 3;
  a.seen = b.seen = w.now + 1e9;
  w.wait(RULES.play);
  assert.equal(w.g.phase, 'nghi');
  assert.equal(w.of('tran').at(-1).score[0].kills, 3);
  w.g.fire(a.id, [0, 0], w.now, w.now);
  assert.equal(w.of('ban').length, 0);
  w.wait(RULES.rest);
  assert.deepEqual([w.g.phase, a.kills, a.hp], ['dau', 0, 100]);
  w.wait(5000);
  w.ps.forEach((p) => w.g.leave(p.id, w.now));
  w.now += 3600e3;
  w.g.join('Mới', LOOK, w.now);
  assert.equal(w.g.ends, w.now + RULES.play);
});
test('đứng yên một phút thì bị mời ra, nhúc nhích thì không', () => {
  const w = make();
  const [a, b] = w.ps;
  let out = [];
  for (let i = 0; i < 1210; i++) {
    w.now += 50;
    if (i % 100 === 0) w.g.move(b.id, [b.x, 0, b.z, i / 1000, 0], w.now);
    w.g.move(a.id, [a.x, 0, a.z, a.yaw, 0], w.now);
    out = w.g.tick(w.now);
  }
  assert.deepEqual(out, [a.id]);
});
test('robot: không đi xuyên vật cản, bắn trúng người vừa phải, trên mọi bản đồ', () => {
  for (const [i, m] of MAPS.entries()) {
    const w = make(1, true, i);
    const [a] = w.ps;
    const been = new Set();
    for (let n = 0; n < 20 * 170; n++) {
      a.seen = w.now;
      w.wait(50);
      for (const p of w.g.people.values()) {
        if (!p.bot || p.hp <= 0) continue;
        assert.ok(!m.blocked(p.x, p.z, BODY.r - 0.01), `${m.name} ${p.x},${p.z}`);
        been.add(p.to);
      }
    }
    const hurt = w.of('trung').length;
    const died = a.deaths;
    assert.ok(
      w.of('trung').every((k) => k.id === a.id),
      'robot không bắn nhau',
    );
    assert.ok(hurt > 10, `${m.name}: robot có bắn trúng: ${hurt}`);
    assert.ok(died < 25, `${m.name}: đứng yên cũng không chết liên tục: ${died}`);
    assert.ok(been.size > m.nodes.length * 0.7, `${m.name}: robot đi nhiều nơi: ${been.size}`);
    console.log(`  ${m.name}, đứng yên gần 3 phút: trúng ${hurt} phát, hạ ${died} lần`);
  }
});

test('súng: chọn lúc vào có ngay, đổi giữa chừng thì chờ hồi sinh, số lạ thành súng trường', () => {
  const w = make(1);
  const [a] = w.ps;
  const b = w.g.join('B', LOOK, w.now, 2);
  assert.deepEqual([b.gun, b.ammo], [2, GUNS[2].clip]);
  w.g.pick(a.id, 3);
  assert.equal(a.gun, 0);
  Object.assign(a, { hp: 0, back: w.now });
  w.wait(50);
  assert.deepEqual([a.gun, a.ammo], [3, GUNS[3].clip]);
  assert.equal(w.of('song').at(-1).gun, 3);
  for (const bad of [-1, 4, 1.5, '1', null, {}, 'name', NaN]) {
    w.g.pick(a.id, bad);
    assert.equal(a.want, 0);
    assert.equal(w.g.join('C', LOOK, w.now, bad).gun, 0);
    w.g.leave(w.g.next - 1, w.now);
  }
  w.g.pick(99, 1);
});
test('mỗi súng: sát thương, nhịp bắn và số viên đúng bảng', () => {
  for (const [i, gun] of GUNS.entries()) {
    const w = make();
    const [a, b] = w.ps;
    w.put(a, -16, -8);
    w.put(b, -16, -6);
    Object.assign(a, { gun: i, ammo: gun.clip });
    w.shoot(a, b);
    const lost = 100 - b.hp;
    if (gun.rays === 1) assert.equal(lost, gun.hurt, gun.name);
    else assert.equal(lost, gun.hurt * gun.rays, 'áp sát thì trúng đủ các tia');
    const from = w.now;
    b.safe = Infinity;
    for (; w.now < from + 3 * gun.gap - 70; w.now += 10) w.shoot(a, b);
    assert.equal(w.of('ban').length, 3, gun.name + ' không nhanh hơn nhịp');
    for (; !w.of('nap').length; w.now += 10) w.shoot(a, b);
    assert.equal(w.of('ban').length, gun.clip, gun.name);
    assert.equal(w.of('nap')[0].ms, gun.load);
  }
});
test('hoa cải: xa thì trúng ít tia, quá tầm thì không trúng; tia tản không vượt độ tản', () => {
  const at = (z) => {
    const w = make();
    const [a, b] = w.ps;
    w.put(a, -16, -8);
    w.put(b, -16, -8 + z);
    Object.assign(a, { gun: 2, ammo: 5 });
    w.shoot(a, b);
    assert.ok(w.of('trung').length <= 1, 'gộp thành một tin');
    return 100 - b.hp;
  };
  assert.ok(at(10) < at(2) && at(10) > 0, `${at(10)} ${at(2)}`);
  assert.equal(at(15), 0);
  for (const gun of GUNS)
    for (let n = 1; n <= gun.clip; n++)
      for (const [x, y] of scatter(gun, n)) assert.ok(Math.hypot(x, y) <= gun.spread + 1e-9);
});
test('dao: trúng trong tầm và phía trước; xa, sau lưng, cách tường, dồn dập đều không', () => {
  const run = (bx, bz, yaw, ax = -16, az = -8) => {
    const w = make();
    const [a, b] = w.ps;
    w.put(a, ax, az);
    w.put(b, bx, bz);
    w.g.stab(a.id, [yaw, 0], w.now, w.now);
    assert.equal(w.of('chem').length, 1);
    return 100 - b.hp;
  };
  assert.equal(run(-16, -6.5, 0), KNIFE.hurt);
  assert.equal(run(-16, -5.8, 0), 0, 'xa');
  assert.equal(run(-16, -6.5, Math.PI), 0, 'sau lưng');
  assert.equal(run(-8.05, 0, Math.PI / 2, -9.95, 0), 0, 'bên kia tường');
  const w = make();
  const [a, b] = w.ps;
  w.put(a, -16, -8);
  w.put(b, -16, -6.5);
  b.safe = Infinity;
  const from = w.now;
  for (; w.now < from + 1700; w.now += 10) w.g.stab(a.id, [0, 0], w.now, w.now);
  assert.equal(w.of('chem').length, 3);
  b.safe = 0;
  w.now += 1000;
  w.g.stab(a.id, [0, 0], w.now, w.now);
  w.now += KNIFE.gap;
  w.g.stab(a.id, [0, 0], w.now, w.now);
  assert.deepEqual([b.hp, a.kills, w.of('ha')[0].how], [0, 1, 'dao']);
});
test('dao và súng: đổi qua lại phải chờ, không ra đòn cùng lúc', () => {
  const w = make();
  const [a, b] = w.ps;
  w.put(a, -16, -8);
  w.put(b, -16, -6.5);
  w.shoot(a, b);
  w.g.stab(a.id, [0, 0], w.now, w.now);
  assert.equal(b.hp, 80);
  w.now += 300;
  w.g.stab(a.id, [0, 0], w.now, w.now);
  w.shoot(a, b);
  assert.equal(b.hp, 25);
});
test('bom: bay không xuyên vật cản hay sân, từ mọi chỗ và mọi hướng', () => {
  for (const m of MAPS)
    for (const [x, z] of m.nodes)
      for (let yaw = -3; yaw < 3.2; yaw += 0.4)
        for (const pitch of [-1.2, -0.3, 0.2, 1.2]) {
          const b = toss([x, BODY.eye, z], aim(yaw, pitch));
          for (let i = 0; i < BOMB.most / 1000 / FLY; i++) {
            m.fly(b);
            const [px, py, pz] = b.p;
            assert.ok(py >= BOMB.r && Math.abs(px) < m.size.x && Math.abs(pz) < m.size.z);
            assert.ok(!BLOCKED(m, px, py, pz), `${m.name} ${b.p}`);
          }
        }
});
test('bom: nổ đúng giờ, gần nặng xa nhẹ, tường chặn, dính cả người ném', () => {
  const w = make(5);
  const [a, near, mid, far, wall] = w.ps;
  w.put(a, -11, -3);
  w.put(near, -11, 0);
  w.put(mid, -11, 2.5);
  w.put(far, -11, 5);
  w.put(wall, -7.5, 0);
  w.g.packs.fill(Infinity);
  w.g.bomb(a.id, [0, 0], w.now);
  assert.equal(w.of('bom')[0].left, 1);
  // đặt chỗ nổ cố định để tính được máu
  w.g.bombs[0].p = [-11, BOMB.r, 0];
  w.g.bombs[0].at = w.now + 500;
  w.wait(450);
  assert.equal(w.of('no').length, 0);
  w.wait(50);
  assert.equal(w.of('no').length, 1);
  assert.equal(near.hp, 100 - BOMB.hurt);
  assert.ok(mid.hp > near.hp && mid.hp < 100, 'giữa: ' + mid.hp);
  assert.deepEqual([far.hp, wall.hp], [100, 100]);
  assert.ok(a.hp < 100, 'người ném cũng dính');
  w.wait(3000);
  assert.equal(w.of('no').length, 1, 'chỉ nổ một lần');
});
test('bom: ném bổng thì cao và vượt tường, luôn nổ sau khi chạm đất', () => {
  for (const m of MAPS)
    for (const [x, z] of m.spawns)
      for (let yaw = -3; yaw < 3.2; yaw += 0.5)
        for (const pitch of [-1.2, 0, 0.5, 0.9, 1.2]) {
          const { p, n } = m.lob([x, BODY.eye, z], aim(yaw, pitch));
          const b = toss([x, BODY.eye, z], aim(yaw, pitch));
          let top = 0;
          let land = 0;
          for (let i = 1; i <= n; i++) {
            m.fly(b);
            top = Math.max(top, b.p[1]);
            if (b.down) land ||= i;
          }
          assert.deepEqual(b.p, p);
          assert.ok(n * FLY * 1000 <= BOMB.most + 1);
          assert.ok(
            land && Math.abs((n - land) * FLY * 1000 - BOMB.fuse) < 20,
            'nổ sau khi chạm đất',
          );
          if (pitch >= 0.5) assert.ok(top > 5, 'cao ' + top);
        }
  // từ sau khối cao 3 m giữa Sân đêm ném sang bên kia
  const { p } = MAPS[0].lob([0, BODY.eye, -5], aim(0, 0.9));
  assert.ok(p[2] > 2, 'rơi bên kia: ' + p);
});
test('trúng đầu: đau hơn và có báo, robot không được cộng', () => {
  for (const [i, gun] of GUNS.entries()) {
    if (gun.rays > 1) continue;
    for (const [high, lost] of [
      [1.6, gun.head],
      [1, gun.hurt],
    ]) {
      const w = make();
      const [a, b] = w.ps;
      w.put(a, -16, -8);
      w.put(b, -16, -4);
      Object.assign(a, { gun: i, ammo: gun.clip });
      const far = 4 - BODY.hit;
      w.g.fire(a.id, [0, Math.atan2(high - BODY.eye, far)], w.now, w.now);
      const hit = w.of('trung')[0];
      assert.equal(100 - b.hp, lost, `${gun.name} ở ${high}`);
      assert.equal(hit.head, lost === gun.head ? 1 : undefined);
    }
  }
});
test('hạ đối thủ thì hồi máu, không quá 100, đã chết thì không', () => {
  for (const [had, want] of [
    [40, 40 + RULES.prize],
    [90, 100],
    [0, 0],
  ]) {
    const w = make();
    const [a, b] = w.ps;
    a.hp = had;
    b.hp = 5;
    b.safe = 0;
    w.g.wound(b, a.id, 20, w.now, 'bom');
    assert.deepEqual([a.hp, a.kills], [want, 1]);
  }
});
test('bom: chỉ hai quả mỗi mạng, ném có nhịp, tự hạ mình không được điểm', () => {
  const w = make();
  const [a, b] = w.ps;
  w.put(a, -16, -8);
  w.put(b, 16, 8);
  for (let i = 0; i < 300; i++) w.g.bomb(a.id, [0, 0], (w.now += 10));
  assert.equal(w.of('bom').length, BOMB.count);
  assert.ok(w.of('bom')[1].at - w.of('bom')[0].at >= BOMB.gap - 60);
  a.hp = 5;
  w.g.bombs = [{ n: 1, by: a.id, p: [a.x, 0.2, a.z], at: w.now }];
  w.wait(50);
  assert.deepEqual([a.hp, a.kills, a.deaths], [0, 0, 1]);
  w.g.bomb(a.id, [0, 0], w.now);
  assert.equal(w.of('bom').length, BOMB.count, 'đã bị hạ thì không ném được');
  w.wait(RULES.dead + 50);
  assert.equal(a.bombs, BOMB.count);
});
test('bom: người ném đã rời phòng hay trận đã hết đều không hỏng', () => {
  const w = make(3);
  const [a, b, c] = w.ps;
  w.put(b, -16, 0);
  b.hp = 10;
  w.g.bombs = [{ n: 1, by: a.id, p: [-16, 0.2, 0], at: w.now + 50 }];
  w.g.leave(a.id, w.now);
  w.wait(50);
  assert.deepEqual([b.hp, b.deaths], [0, 1]);
  w.g.bomb(c.id, [0, 0], w.now);
  w.g.ends = w.now + 50;
  w.wait(3000);
  assert.equal(w.of('no').length, 1, 'hết trận thì bom biến mất');
});
test('hộp máu: chỉ nhặt khi bị thương và đứng sát, chờ mới có lại', () => {
  const w = make();
  const [a, b] = w.ps;
  const [x, z] = MAP.packs[0];
  w.put(b, 16, 12);
  w.put(a, x, z);
  w.wait(100);
  assert.equal(w.of('mau').length, 0, 'đầy máu thì không nhặt');
  w.put(a, x, z + 2);
  a.hp = 30;
  w.wait(100);
  assert.equal(a.hp, 30, 'đứng xa thì không nhặt');
  w.put(a, x, z);
  w.wait(100);
  assert.equal(a.hp, 30 + HEAL.hp);
  w.wait(HEAL.back - 200);
  assert.equal(a.hp, 30 + HEAL.hp, 'chưa có lại');
  w.wait(200);
  assert.equal(a.hp, 100, 'không vượt quá 100');
  assert.equal(w.of('mau').length, 2);
  a.hp = 0;
  a.back = Infinity;
  w.g.packs.fill(0);
  w.wait(100);
  assert.equal(a.hp, 0, 'bị hạ thì hộp máu không cứu được');
});
/** Đặt người lên nóc khối giữa sân. */
const crown = (w, p) => {
  const [x, y, z] = w.g.map.gift;
  w.put(p, x, z);
  Object.assign(p, { y, base: y });
};
/** Chờ có vật phẩm loại `kind` rồi cho p lấy. */
const grab = (w, p, kind) => {
  w.g.gift = { kind, at: w.now };
  crown(w, p);
  w.wait(50);
  assert.equal(w.of('qua').at(-1).kind, kind);
};
test('vật phẩm mạnh: đúng giờ mới có, phải lên nóc giữa sân, lấy xong 45 giây sau có loại khác', () => {
  for (const i of MAPS.keys()) {
    const w = make(2, false, i);
    const [a, b] = w.ps;
    for (const p of w.ps) p.seen = Infinity;
    const start = w.now;
    assert.deepEqual(w.g.gift, { kind: 0, at: start + POWER.first });
    crown(w, a);
    w.put(b, ...MAPS[i].spawns[0]);
    w.wait(POWER.first - 50);
    assert.equal(w.of('qua').length, 0, 'chưa tới giờ');
    // đứng dưới sàn ngay cạnh hoặc ngay bên dưới thì không với tới
    Object.assign(a, { y: 0 });
    w.wait(200);
    assert.equal(w.of('qua').length, 0, 'đứng dưới sàn');
    crown(w, a);
    w.wait(50);
    const [got] = w.of('qua');
    assert.deepEqual([got.id, got.kind, got.until], [a.id, 0, w.now + POWER.last]);
    assert.deepEqual(got.gift, { kind: 1, at: w.now + POWER.back });
    w.wait(POWER.back - 50);
    assert.equal(w.of('qua').length, 1);
    w.wait(50);
    assert.deepEqual(
      w.of('qua').map((m) => m.kind),
      [0, 1],
    );
    w.wait(POWER.back);
    assert.deepEqual(
      w.of('qua').map((m) => m.kind),
      [0, 1, 2],
    );
    // người vừa vào cũng biết bao giờ có cái kế tiếp
    w.g.hello(b, w.now);
    assert.deepEqual(w.of('chao').at(-1).gift, { kind: 0, at: w.now + POWER.back });
  }
});
test('vật phẩm mạnh: robot, người đã bị hạ và lúc nghỉ giữa trận thì không lấy được', () => {
  const w = make(2);
  const [a, b] = w.ps;
  w.g.gift.at = w.now;
  crown(w, a);
  crown(w, b);
  a.bot = true;
  Object.assign(b, { hp: 0, back: Infinity });
  w.g.take(a, w.now);
  w.g.take(b, w.now);
  a.bot = false;
  w.g.phase = 'nghi';
  w.g.take(a, w.now);
  assert.equal(w.of('qua').length, 0);
  // vào trận mới thì hẹn giờ lại từ đầu
  w.g.phase = 'dau';
  w.wait(RULES.play);
  w.wait(RULES.rest);
  const next = w.of('tran').at(-1);
  assert.deepEqual([next.phase, next.gift.at], ['dau', next.now + POWER.first]);
});
test('gấp đôi sát thương: súng, dao và bom đều gấp đôi trong 10 giây, tự dính bom thì không', () => {
  const w = make(2);
  const [a, b] = w.ps;
  grab(w, a, 0);
  const until = a.twice;
  w.put(a, -16, -4);
  w.put(b, -16, 0);
  w.shoot(a, b);
  assert.equal(b.hp, 100 - GUN.hurt * 2);
  b.hp = 100;
  w.g.wound(a, a.id, 30, w.now, 'bom');
  assert.equal(a.hp, 70, 'tự dính bom');
  w.g.wound(a, b.id, 20, w.now, 'sung');
  assert.equal(a.hp, 50, 'người khác bắn mình thì không gấp đôi');
  w.put(a, -16, -1.5);
  w.now += 1000;
  Object.assign(b, { hp: 200 });
  w.g.stab(a.id, [0, 0], w.now, w.now);
  assert.equal(b.hp, 200 - KNIFE.hurt * 2);
  w.now = until;
  b.hp = 100;
  w.shoot(a, b);
  assert.equal(b.hp, 100 - GUN.hurt, 'hết giờ');
});
test('khiên: đỡ trước rồi mới mất máu, báo số còn lại, bị hạ thì mất', () => {
  const w = make(2);
  const [a, b] = w.ps;
  grab(w, a, 1);
  a.safe = 0;
  const hit = (n) => {
    w.g.wound(a, b.id, n, w.now, 'sung');
    const m = w.of('trung').at(-1);
    return [m.hp, m.soak, m.armor];
  };
  assert.equal(w.g.marks(a, w.now), 4);
  assert.deepEqual(hit(20), [100, 20, 30]);
  assert.deepEqual(hit(45), [85, 30, 0]);
  assert.deepEqual(hit(10), [75, undefined, undefined]);
  assert.equal(w.g.marks(a, w.now), 0);
  Object.assign(a, { armor: 50, twice: Infinity, fast: Infinity });
  hit(200);
  assert.equal(a.hp, 0);
  w.wait(RULES.dead + 50);
  assert.deepEqual([a.hp, a.armor, a.twice, a.fast], [100, 0, 0, 0]);
});
test('chạy nhanh: máy chủ cho chạy nhanh hơn đúng lúc đó, hết giờ thì thôi', () => {
  const race = (fast, k) => {
    const w = make(1);
    const [a] = w.ps;
    w.put(a, -16, -12);
    Object.assign(a, { run: 0, moved: w.now, fast: fast && w.now + POWER.last });
    for (let i = 0; i < 45; i++)
      w.g.move(a.id, [-16, 0, cm(a.z + (MOVE.speed * k) / 15), 0, 0], (w.now += 1000 / 15));
    return w;
  };
  const cm = (v) => Math.round(v * 1000) / 1000;
  assert.equal(race(0, 1).of('ve').length, 0);
  assert.equal(race(1, POWER.quick).of('ve').length, 0);
  assert.ok(race(0, POWER.quick).of('ve').length > 0, 'không có vật phẩm thì bị kéo về');
  assert.ok(race(1, POWER.quick * 1.4).of('ve').length > 0, 'nhanh quá mức vật phẩm cho');
  const w = race(1, 1);
  const [a] = w.ps;
  a.fast = w.now - 501;
  assert.equal(w.g.marks(a, w.now), 0);
});
test('dao, bom: tin sai kiểu, đang nghỉ giữa trận hay id lạ đều bị bỏ qua', () => {
  const w = make(1);
  const [a] = w.ps;
  for (const d of [null, 'x', [0], [NaN, 0], [0, 9], [{}, 0], [0, 0, 0]]) {
    w.g.stab(a.id, d, w.now, w.now);
    w.g.bomb(a.id, d, w.now);
  }
  w.g.stab(99, [0, 0], w.now, w.now);
  w.g.bomb(99, [0, 0], w.now);
  w.g.phase = 'nghi';
  w.g.stab(a.id, [0, 0], w.now, w.now);
  w.g.bomb(a.id, [0, 0], w.now);
  assert.equal(w.of('chem').length + w.of('bom').length, 0);
});

for (const [name, run] of tests)
  try {
    run();
    console.log('✓', name);
  } catch (e) {
    console.error('✗', name);
    throw e;
  }

// ---------- nối thật ----------
const URL_ = process.env.GAME ?? 'ws://localhost:8787/api/game';
const open = async (hello = { t: 'vao', name: 'Bảo An', look: LOOK }) => {
  const ws = new WebSocket(URL_, { headers: { Origin: 'http://localhost:4330' } });
  const got = [];
  const c = {
    ws,
    got,
    code: 0,
    say: (m) => ws.send(typeof m === 'string' ? m : JSON.stringify(m)),
  };
  ws.onmessage = (e) => got.push(JSON.parse(e.data));
  ws.onclose = (e) => (c.code = e.code);
  await new Promise(
    (ok, no) => ((ws.onopen = ok), (ws.onerror = () => no(new Error('không nối được')))),
  );
  c.until = async (f, ms = 3000) => {
    for (
      const end = Date.now() + ms;
      Date.now() < end;
      await new Promise((r) => setTimeout(r, 20))
    ) {
      const m = f === 'close' ? c.code : got.findLast(f);
      if (m) return m;
    }
    throw new Error('chờ quá lâu: ' + f);
  };
  if (hello) c.say(hello);
  return c;
};
const a = await open();
const hi = await a.until((m) => m.t === 'chao');
assert.equal(hi.people.length, 4);
assert.ok(MAPS[hi.map], 'tin chào có bản đồ');
assert.equal(hi.people.find((p) => p.id === hi.me).name, 'Bảo An');
const b = await open({ t: 'vao', name: 'web.com', look: LOOK });
const hiB = await b.until((m) => m.t === 'chao');
assert.equal(hiB.people.find((p) => p.id === hiB.me).name, 'Khách', 'tên xấu thì thành Khách');
await a.until((m) => m.t === 'vao' && m.id === hiB.me);
// đi một bước, người kia thấy
const [x, , z] = hiB.p;
const inward = z > 0 ? -1 : 1;
b.say({ t: 'di', p: [x, 0, z + inward * 0.1, 1, 0] });
await a.until(
  (m) => m.t === 'n' && m.list.some((r) => r[0] === hiB.me && Math.abs(r[3] - z) > 0.05),
);
b.say({ t: 'di', p: [x, 0, z + inward * 10, 1, 0] });
await b.until((m) => m.t === 've');
b.say({ t: 'ban', d: [0, 0], at: Date.now() });
await a.until((m) => m.t === 'ban' && m.id === hiB.me);
assert.deepEqual([hiB.packs.length, hiB.people.find((p) => p.id === hiB.me).gun], [4, 0]);
await new Promise((r) => setTimeout(r, 300));
b.say({ t: 'chem', d: [0, 0], at: Date.now() });
b.say({ t: 'bom', d: [0, 0] });
await a.until((m) => m.t === 'chem' && m.id === hiB.me);
const thrown = await a.until((m) => m.t === 'bom' && m.id === hiB.me);
await a.until((m) => m.t === 'no' && m.n === thrown.n);
const from = a.got.filter((m) => m.t === 'n').length;
await new Promise((r) => setTimeout(r, 1000));
const rate = a.got.filter((m) => m.t === 'n').length - from;
assert.ok(rate >= 15 && rate <= 25, 'nhịp mỗi giây: ' + rate);

// tin hỏng, quá dài, dồn dập, không ghi tên: đều bị đóng, phòng vẫn chạy
for (const [hello, code] of [
  ['{', 1008],
  [{ t: 'vao', name: 'An', look: [9, 0, 0, 0] }, 1008],
  [{ t: 'ban', d: [0, 0] }, 1008],
  ['x'.repeat(301), 1009],
]) {
  const c = await open(hello);
  assert.equal(await c.until('close'), code);
}
// mạng khựng rồi dồn 100 tin về thì không sao, dội liên tục thì bị đóng
const spam = await open();
for (let i = 0; i < 100; i++) spam.say({ t: 'nap' });
await new Promise((r) => setTimeout(r, 300));
assert.equal(spam.code, 0);
for (let i = 0; i < 300; i++) spam.say({ t: 'nap' });
assert.equal(await spam.until('close'), 1008);
const mute = await open(null);
assert.equal(await mute.until('close', 8000), 1008);

// đủ 8 người thì người thứ 9 sang phòng khác
const rest = [];
for (let i = 0; i < 6; i++) rest.push(await open());
await rest[5].until((m) => m.t === 'chao' && m.people.length === 8);
const ninth = await open();
const other = await ninth.until((m) => m.t === 'chao');
assert.equal(other.people.length, 4, 'phòng mới: một người và ba robot');
b.ws.close();
await a.until((m) => m.t === 'roi' && m.id === hiB.me);
const back = await open();
await back.until((m) => m.t === 'chao' && m.people.length === 8);
// mọi phòng đều đầy
const fill = [];
for (let i = 0; i < 31; i++) fill.push(await open());
await fill[30].until((m) => m.t === 'chao');
const none = await open(null);
assert.equal(await none.until('close'), 4003);
for (const c of [a, back, ninth, none, ...rest, ...fill]) c.ws.close();

if (URL_.startsWith('ws:')) {
  const http = URL_.replace('ws', 'http');
  for (const Origin of ['', 'https://ke-xau.com'])
    assert.equal((await fetch(http, { headers: Origin ? { Origin } : {} })).status, 403);
}
console.log('phòng game ổn');
process.exit(0);
