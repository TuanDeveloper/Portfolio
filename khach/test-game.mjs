/** Thử phòng game: luật chơi bằng đồng hồ giả, rồi nối thật vào `npm run dev` đang mở. */
import assert from 'node:assert/strict';
import {
  blocked,
  BODY,
  GUN,
  LINKS,
  MOVE,
  NODES,
  push,
  rayBody,
  rayField,
  SPAWNS,
} from './src/san.js';
import { RULES, Tran } from './src/tran.js';

const LOOK = [1, 2, 3, 0];
const tests = [];
const test = (name, run) => tests.push([name, run]);

/** Một trận với đồng hồ giả, số ngẫu nhiên cố định; mặc định không có robot. */
function make(people = 2, bots = false) {
  const log = [];
  let s = 7;
  const g = new Tran(
    (m, id) => log.push({ ...m, to: id }),
    () => (s = (s * 16807) % 2147483647) / 2147483647,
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
  w.shoot = (p, q) => g.fire(p.id, [Math.atan2(q.x - p.x, q.z - p.z), -0.1], w.now, w.now);
  w.of = (t) => log.filter((m) => m.t === t);
  return w;
}

test('bản đồ: chỗ hồi sinh và đường robot đều thông', () => {
  for (const [x, z] of [...SPAWNS, ...NODES]) assert.ok(!blocked(x, z, BODY.r), `${x},${z}`);
  const seen = new Set([0]);
  for (const i of seen) LINKS[i].forEach((k) => seen.add(k));
  assert.equal(seen.size, NODES.length);
  LINKS.forEach((l, i) => l.forEach((k) => assert.ok(LINKS[k].includes(i))));
});
test('bản đồ: bị đẩy ra thì không còn kẹt', () => {
  for (let x = -20; x <= 20; x += 0.37)
    for (let z = -16; z <= 16; z += 0.37) {
      const p = { x, z };
      push(p);
      assert.ok(!blocked(p.x, p.z, BODY.r - 0.01), `${x},${z} -> ${p.x},${p.z}`);
    }
});
test('đường đạn: tường chặn, vật thấp thì qua đầu, sàn và trần', () => {
  const eye = (x, z) => [x, BODY.eye, z];
  assert.equal(rayField(eye(-16, 0), [1, 0, 0]), 6.5);
  assert.equal(rayField(eye(5, 2), [0, 0, 1]), 12);
  assert.equal(rayField([5, 0.5, 2], [0, 0, 1]), 2);
  assert.equal(rayField(eye(-16, 0), [0, -1, 0]), BODY.eye);
  assert.equal(rayField(eye(-16, 0), [0, 1, 0]), GUN.far);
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
  assert.equal(w.of('nap')[0].to, a.id);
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
test('robot: không đi xuyên vật cản, bắn trúng người vừa phải', () => {
  const w = make(1, true);
  const [a] = w.ps;
  for (let i = 0; i < 20 * 170; i++) {
    a.seen = w.now;
    w.wait(50);
    for (const p of w.g.people.values())
      if (p.bot && p.hp > 0) assert.ok(!blocked(p.x, p.z, BODY.r - 0.01), `${p.x},${p.z}`);
  }
  const hurt = w.of('trung').length;
  const died = a.deaths;
  assert.ok(
    w.of('trung').every((m) => m.id === a.id),
    'robot không bắn nhau',
  );
  assert.ok(hurt > 10, 'robot có bắn trúng: ' + hurt);
  assert.ok(died < 25, 'đứng yên cũng không chết liên tục: ' + died);
  console.log(`  đứng yên gần 3 phút: trúng ${hurt} phát, hạ ${died} lần`);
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
