/** Thử ba chế độ mới bằng đồng hồ giả, rồi thử phòng tự tạo, quyền chủ phòng và cấp độ với `npm run dev` đang mở. */
import assert from 'node:assert/strict';
import { BODY, GUNS, MAPS } from './src/san.js';
import { RULES, Tran } from './src/tran.js';
import * as P from './src/phong.js';

const LOOK = [1, 2, 3, 0];
const test = (name, run) => {
  run();
  console.log('✓', name);
};
function make(cfg, people) {
  const log = [];
  const ended = [];
  let s = 7;
  const g = new Tran(
    (m, id) => log.push({ ...m, to: id }),
    () => (s = (s * 16807) % 2147483647) / 2147483647,
    0,
    { ...P.QUICK, map: 0, ...cfg },
    (list) => ended.push(list),
  );
  const w = { g, log, ended, now: 1e6 };
  w.ps = Array.from({ length: people }, (_, i) => g.join('P' + i, LOOK, w.now));
  w.wait = (ms) => {
    for (const end = w.now + ms; w.now < end;) {
      w.now = Math.min(end, w.now + 50);
      for (const p of g.people.values()) p.seen = w.now;
      g.tick(w.now);
    }
  };
  w.of = (t) => log.filter((m) => m.t === t);
  w.bots = () => g.list((p) => p.bot);
  w.kill = (p, q, how = 'sung', head = false) => {
    q.safe = q.armor = 0;
    g.wound(q, p.id, 999, w.now, how, head);
  };
  w.put = (p, x, z) => Object.assign(p, { x, y: 0, z, trail: [], safe: 0 });
  w.aim = (p, q) => {
    const [x, z] = [q.x - p.x, q.z - p.z];
    return [Math.atan2(x, z), Math.atan2(1 - BODY.eye, Math.hypot(x, z) - BODY.hit)];
  };
  return w;
}

test('phòng: thiết lập sai thì bị từ chối, mã không có ký tự dễ nhầm', () => {
  const ok = { name: 'Lớp Web', open: false, map: 1, seats: 6, mins: 5, bots: false, mode: 2 };
  assert.deepEqual(P.tidyRoom({ ...ok, thua: 1 }, 3), ok);
  for (const bad of [
    { name: 'web.com' },
    { name: 'x'.repeat(30) },
    { open: 1 },
    { map: 3 },
    { map: -2 },
    { map: 0.5 },
    { seats: 100 },
    { mins: 60 },
    { mode: 4 },
    { mode: 'length' },
    { bots: null },
  ])
    assert.equal(P.tidyRoom({ ...ok, ...bad }, 3), null, JSON.stringify(bad));
  assert.equal(P.tidyRoom(null, 3), null);
  const all = new Set(Array.from({ length: 500 }, P.newCode));
  assert.equal(all.size, 500);
  for (const c of all) assert.ok(P.isCode(c), c);
  for (const c of ['K7M4Q', 'K7M4QO', 'k7m4qp', 'K7M4QPP', '', '../abc'])
    assert.ok(!P.isCode(c), c);
});
test('cấp độ: mốc cấp khớp hai chiều, điểm một trận có trần', () => {
  for (let n = 1; n < 40; n++) {
    assert.equal(P.levelOf(P.xpFor(n)), n);
    if (n > 1) assert.equal(P.levelOf(P.xpFor(n) - 1), n - 1);
  }
  const r = { kills: 3, bots: 2, full: true, win: true };
  assert.equal(P.xpOf(r), 108);
  assert.equal(
    P.xpOf({ kills: 0, bots: 0, full: true, win: false }),
    0,
    'đứng không thì không được gì',
  );
  assert.equal(P.xpOf({ ...r, kills: 1000 }), P.XP.most);
  // nửa đêm và đầu tuần theo giờ Việt Nam
  const t = Date.parse('2026-12-28T00:00:00+07:00');
  assert.equal(P.dayOf(t) - P.dayOf(t - 1), 1);
  assert.equal(P.weekOf(t) - P.weekOf(t - 1), 1);
  assert.equal(P.weekOf(t + 6 * 86400e3), P.weekOf(t));
  for (let d = 0; d < 9; d++) assert.equal(new Set(P.questsOf(d).map((q) => q.text)).size, 3);
});
test('thiết lập: giữ một bản đồ, thời gian, số chỗ, có hay không có robot', () => {
  const w = make({ map: 2, mins: 5, seats: 2, bots: false }, 2);
  assert.equal(w.g.join('thừa', LOOK, w.now), null);
  assert.equal(w.bots().length, 0);
  assert.equal(w.g.ends, w.now + 300e3);
  w.wait(300e3 + RULES.rest + 100);
  assert.deepEqual([w.g.phase, w.g.no], ['dau', 2]);
  assert.equal(make({ seats: 2 }, 1).bots().length, 1, 'phòng hai người thì chỉ thêm một robot');
});
test('đấu đội: chia đều, robot bù cho đủ hai bên', () => {
  const w = make({ mode: P.DOI }, 5);
  assert.deepEqual(w.g.sizes(), [3, 2]);
  const all = (t) => w.g.list((p) => p.team === t).length;
  assert.deepEqual([all(0), all(1)], [3, 3]);
  const one = make({ mode: P.DOI }, 1);
  assert.deepEqual([one.bots().filter((b) => b.team === 0).length, one.bots().length], [1, 3]);
  // hai người cùng đội rời đi thì trận sau chia lại
  w.g.list((p) => !p.bot && p.team === 1).forEach((p) => w.g.leave(p.id, w.now));
  assert.deepEqual(w.g.sizes(), [3, 0]);
  w.wait(180e3 + RULES.rest + 100);
  assert.deepEqual(w.g.sizes(), [2, 1]);
  assert.equal(w.of('doi').length, 1);
});
test('đấu đội: súng, dao, bom đều không hại đồng đội, đạn đi xuyên qua đồng đội', () => {
  const w = make({ mode: P.DOI, bots: false }, 3);
  const [a, b, c] = w.ps;
  assert.deepEqual([a.team, b.team, c.team], [0, 1, 0]);
  w.put(a, -16, -12);
  w.put(c, -16, -10.8);
  w.put(b, -16, -9.6);
  w.g.fire(a.id, w.aim(a, b), w.now, w.now);
  assert.deepEqual([c.hp, b.hp], [100, 80]);
  w.wait(400);
  w.g.stab(a.id, w.aim(a, c), w.now, w.now);
  assert.equal(c.hp, 100);
  w.g.blast({ n: 1, by: a.id, who: a, p: [-16, 0.2, -10.8] }, w.now);
  assert.equal(c.hp, 100);
  assert.ok(b.hp < 80 && a.hp < 100, 'trúng địch và cả người ném');
  // người ném đã rời phòng thì bom vẫn không hại đồng đội cũ
  w.g.leave(a.id, w.now);
  w.g.blast({ n: 2, by: a.id, who: a, p: [-16, 0.2, -10.8] }, w.now);
  assert.equal(c.hp, 100);
});
test('đấu đội: tính điểm chung, đội thắng gồm cả robot, hòa thì không ai thắng', () => {
  const w = make({ mode: P.DOI }, 2);
  const [a, b] = w.ps;
  w.g.think = () => {};
  w.kill(a, b);
  w.wait(3100);
  w.kill(
    w.bots().find((p) => p.team === 0),
    b,
  );
  assert.deepEqual(w.g.sides, [2, 0]);
  w.wait(180e3);
  const end = w.of('tran').at(-1);
  assert.ok(end.win.includes(a.id) && !end.win.includes(b.id) && end.win.length === 2);
  assert.deepEqual(
    w.ended[0].map((r) => [r.id, r.kills, r.win]),
    [
      [a.id, 1, true],
      [b.id, 0, false],
    ],
  );
  w.wait(RULES.rest);
  assert.deepEqual(w.g.sides, [0, 0]);
  assert.deepEqual(w.g.winners(), []);
});
test('đua lên súng: đổi súng mỗi hai mạng, bậc dao không bắn được, đủ mười mạng thì hết trận', () => {
  const w = make({ mode: P.DUA, bots: false }, 2);
  const [a, b] = w.ps;
  assert.equal(a.gun, 1);
  w.g.pick(a.id, 3);
  const guns = [];
  for (let i = 0; i < 10; i++) {
    assert.equal(w.g.phase, 'dau');
    w.kill(a, b);
    guns.push(a.gun);
    w.wait(RULES.dead + 100);
  }
  assert.deepEqual(guns, [1, 0, 0, 2, 2, 3, 3, 3, 3, 3]);
  assert.deepEqual(
    w.of('len').map((m) => m.step),
    [1, 2, 3, 4],
  );
  assert.equal(w.g.phase, 'nghi');
  assert.deepEqual(w.of('tran').at(-1).win, [a.id]);
  w.wait(RULES.rest);
  assert.deepEqual([a.gun, a.kills, w.g.phase], [1, 0, 'dau']);
  // bậc dao
  a.kills = 8;
  w.g.spawn(a, w.now);
  assert.deepEqual([a.gun, a.bombs], [3, 0]);
  const shots = w.of('ban').length;
  w.g.fire(a.id, [0, 0], w.now, w.now);
  w.g.bomb(a.id, [0, 0], w.now);
  assert.equal(w.of('ban').length, shots);
  assert.equal(w.of('bom').length, 0);
});
test('đua lên súng: robot dừng ở bậc cuối, không thắng được', () => {
  const w = make({ mode: P.DUA }, 1);
  const [bot] = w.bots();
  for (let i = 0; i < 15; i++) {
    w.kill(bot, w.ps[0]);
    w.ps[0].hp = 100;
  }
  assert.equal(bot.kills, 8);
  w.g.tick(w.now + 50);
  assert.equal(w.g.phase, 'dau');
});
test('chống robot: năm đợt, robot ngã thì không trở lại, qua đợt cuối có trùm là thắng', () => {
  const w = make({ mode: P.MAY, mins: 10 }, 2);
  w.g.think = () => {};
  const [a] = w.ps;
  assert.equal(w.bots().length, 0);
  for (let n = 1; n <= P.WAVES; n++) {
    w.wait(6000);
    assert.equal(w.g.dot.n, n);
    assert.ok(w.bots().length >= 3, 'đợt ' + n);
    assert.equal(
      w.bots().some((b) => b.full > 100),
      n === P.WAVES,
    );
    if (n === 1) {
      assert.equal(w.g.dot.lives, 8);
      // người không đánh trúng người, robot không đánh trúng robot
      const [p, q] = w.ps;
      w.put(p, -16, -12);
      w.put(q, -16, -10);
      w.g.fire(p.id, w.aim(p, q), w.now, w.now);
      assert.equal(q.hp, 100);
    }
    w.bots().forEach((b) => w.kill(a, b));
    assert.equal(w.g.wave().left, 0);
  }
  w.wait(1200);
  const end = w.of('tran').at(-1);
  assert.deepEqual([end.phase, end.win.length], ['nghi', 2]);
  assert.ok(
    end.score.every((s) => w.ps.some((p) => p.id === s.id)),
    'bảng điểm không có robot',
  );
  assert.ok(w.ended[0][0].bots > 15 && w.ended[0][0].kills === 0);
  w.wait(RULES.rest);
  assert.deepEqual([w.g.phase, w.g.dot.n, w.bots().length], ['dau', 0, 0]);
});
test('chống robot: hết mạng chung thì không trở lại, cả phòng ngã là thua', () => {
  const w = make({ mode: P.MAY }, 2);
  w.g.think = () => {};
  const [a, b] = w.ps;
  w.wait(4100);
  const [bot] = w.bots();
  w.g.dot.lives = 1;
  w.kill(bot, a);
  assert.equal(w.g.dot.lives, 0);
  w.wait(RULES.dead + 100);
  assert.equal(a.hp, 100, 'còn mạng nên trở lại');
  w.kill(bot, a);
  w.wait(RULES.dead + 500);
  assert.equal(a.hp, 0);
  assert.equal(w.g.phase, 'dau');
  w.kill(bot, b);
  w.wait(200);
  assert.equal(w.g.phase, 'nghi');
  assert.deepEqual(w.of('tran').at(-1).win, []);
  w.wait(RULES.rest);
  assert.deepEqual([a.hp, b.hp, w.g.phase], [100, 100, 'dau']);
  // mọi người rời đi thì robot cũng nghỉ
  w.wait(4100);
  w.ps.forEach((p) => w.g.leave(p.id, w.now));
  assert.equal(w.g.people.size, 0);
});
test('mọi chế độ, mọi bản đồ: chạy ba phút có robot thật mà không hỏng', () => {
  for (let mode = 0; mode < 4; mode++)
    for (let map = 0; map < MAPS.length; map++) {
      const w = make({ mode, map }, 2);
      w.wait(195e3);
      for (const p of w.g.people.values()) {
        assert.ok([p.x, p.y, p.z, p.hp].every(Number.isFinite), `${mode} ${map}`);
        assert.ok(GUNS[p.gun]);
      }
      JSON.stringify(w.log.at(-1));
      assert.ok(w.of('ban').length > 5, `chế độ ${mode}, bản đồ ${map}: robot có bắn`);
    }
});

// ---------- nối thật ----------
const HOST = process.env.GAME ?? 'localhost:8787';
const Origin = 'http://localhost:4330';
const post = async (path, body, headers = { Origin }) => {
  const res = await fetch(`http://${HOST}/api/game/${path}`, {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  return {
    status: res.status,
    ...(res.headers.get('content-type')?.includes('json') && (await res.json())),
  };
};
const run = Date.now().toString(36);
const key = (n) => `thu-${run}-${n}`.padEnd(24, 'x');
const open = async (code, n, more = {}) => {
  const ws = new WebSocket(`ws://${HOST}/api/game?phong=${code}`, { headers: { Origin } });
  const c = { ws, got: [], code: 0, say: (m) => ws.send(JSON.stringify(m)) };
  ws.onmessage = (e) => c.got.push(JSON.parse(e.data));
  ws.onclose = (e) => (c.code = e.code);
  await new Promise((ok, no) => ((ws.onopen = ok), (ws.onerror = () => no(new Error('lỗi nối')))));
  c.until = async (f, ms = 4000) => {
    for (
      const end = Date.now() + ms;
      Date.now() < end;
      await new Promise((r) => setTimeout(r, 20))
    ) {
      const m = f === 'close' ? c.code : c.got.findLast(f);
      if (m) return m;
    }
    throw new Error('chờ quá lâu: ' + f);
  };
  if (n) c.say({ t: 'vao', name: 'Bạn ' + n, look: LOOK, key: key(n), gun: 0, ...more });
  return c;
};
// chỉ xét tin phòng mới nhất, tin cũ cùng dạng không được tính
const phong =
  (f = () => true) =>
  (m, i, all) =>
    m.t === 'phong' && !all.slice(i + 1).some((o) => o.t === 'phong') && f(m);
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = { name: 'Lớp Web', open: false, map: 1, seats: 4, mins: 3, bots: false, mode: 0 };
const step = (s) => console.log('✓', s);

// trang lạ, tin hỏng
assert.equal((await post('phong', {}, {})).status, 403);
assert.equal((await post('phong', {}, { Origin: 'https://ke-xau.com' })).status, 403);
assert.equal((await post('tao', '{')).status, 400);
assert.equal((await post('tao', 'null')).status, 400);
assert.equal((await post('tao', { key: key(1), cfg, x: 'y'.repeat(1200) })).status, 413);
assert.equal((await post('tao', { key: 'ngan', cfg })).status, 400);
assert.equal((await post('tao', { key: key(1), cfg: { ...cfg, name: 'web.com' } })).why, 'ten');
assert.equal((await post('la', {})).status, 404);
for (const c of ['K7M4QP', 'chung-9', 'abc', '..%2F'])
  assert.equal(await (await open(c, 1)).until('close'), 4004);
step('trang lạ, tin hỏng và mã sai đều bị từ chối');

const { code } = await post('tao', { key: key(1), cfg });
assert.ok(P.isCode(code));
const guest = await open(code, 2);
const g1 = await guest.until(phong());
assert.equal(g1.host, g1.me, 'người vào đầu tiên tạm giữ phòng');
const boss = await open(code, 1);
const b1 = await boss.until(phong((m) => m.list.length === 2));
assert.equal(b1.host, b1.me, 'người tạo phòng vào thì nhận quyền');
assert.deepEqual([b1.playing, b1.cfg.name], [false, 'Lớp Web']);
assert.ok(
  !(await post('phong', {})).list.some((r) => r.code === code),
  'phòng riêng không lộ trong danh sách',
);
assert.ok(!JSON.stringify(boss.got).includes(key(2)), 'không lộ mã của người khác');
for (const m of [
  { t: 'dau' },
  { t: 'sua', cfg: { ...cfg, name: 'Cướp' } },
  { t: 'moi', n: b1.me },
  { t: 'cho' },
])
  guest.say(m);
await nap(300);
assert.deepEqual([boss.code, guest.got.filter((m) => m.t === 'chao').length], [0, 0]);
assert.equal(boss.got.findLast(phong()).cfg.name, 'Lớp Web');
step('phòng riêng: không hiện trong danh sách, khách không dùng được quyền chủ phòng');

guest.say({ t: 'san', ok: true });
await boss.until(phong((m) => m.list.some((p) => p.ready)));
const told = boss.got.filter((m) => m.t === 'phong').length;
for (let i = 0; i < 20; i++) guest.say({ t: 'san', ok: true });
await nap(300);
assert.equal(boss.got.filter((m) => m.t === 'phong').length, told, 'bấm lặp thì không báo lại');
boss.say({ t: 'sua', cfg: { ...cfg, name: 'http://x' } });
await boss.until((m) => m.t === 'loi');
boss.say({ t: 'sua', cfg: { ...cfg, open: true, mode: 1, seats: 2 } });
await guest.until(phong((m) => m.cfg.open && m.cfg.mode === 1 && m.cfg.seats === 2));
// phòng chỉ báo sảnh tối đa hai giây một lần, nên danh sách có thể tới trễ
let listed;
for (let i = 0; i < 14 && listed?.seats !== 2; i++) {
  if (i) await nap(250);
  listed = (await post('phong', {})).list.find((r) => r.code === code);
}
assert.deepEqual([listed.n, listed.seats, listed.ends, listed.at], [2, 2, 0, undefined]);
assert.equal(await (await open(code, 3)).until('close'), 4003);
boss.say({ t: 'sua', cfg: { ...cfg, seats: 4 } });
await guest.until(phong((m) => m.cfg.seats === 4));
boss.say({ t: 'dau' });
const hi = await guest.until((m) => m.t === 'chao');
assert.deepEqual([hi.map, hi.mode], [1, 0]);
assert.equal((await boss.until((m) => m.t === 'chao')).people.length, 2);
const late = await open(code, 4);
await late.until((m) => m.t === 'chao' && m.people.length === 3);
step('sửa phòng, đủ chỗ thì từ chối, bắt đầu, người tới muộn vào thẳng trận');

const lateNo = late.got.findLast(phong()).me;
boss.say({ t: 'moi', n: lateNo });
assert.equal(await late.until('close'), 4005);
assert.equal(await (await open(code, 4)).until('close'), 4005, 'bị mời ra thì không vào lại được');
boss.say({ t: 'cho' });
await guest.until(phong((m) => !m.playing));
const ticks = guest.got.filter((m) => m.t === 'n').length;
await nap(400);
assert.equal(guest.got.filter((m) => m.t === 'n').length, ticks, 'về phòng chờ thì trận dừng');
boss.ws.close();
const next = await guest.until(phong((m) => m.list.length === 1));
assert.equal(next.host, next.me, 'chủ rời đi thì chuyển quyền');
const again = await open(code, 1);
const re = await again.until(phong((m) => m.list.length === 2));
assert.equal(re.host, re.me, 'người tạo quay lại thì nhận lại quyền');
step('mời ra, về phòng chờ, chuyển và nhận lại quyền');

again.ws.close();
guest.ws.close();
await nap(500);
const back = await open(code, 2);
await back.until(phong((m) => m.list.length === 1));
back.ws.close();
step('cả phòng rớt mạng rồi quay lại vẫn còn phòng');

const quick = await open('chung-3', 5);
await quick.until((m) => m.t === 'chao');
await nap(300);
const q = (await post('phong', {})).list.find((r) => r.code === 'chung-3');
assert.deepEqual([q.n, q.name], [1, 'Phòng chung 3']);
assert.ok(q.ends > Date.now());
quick.ws.close();
const me = await post('toi', { key: key(5) });
assert.deepEqual([me.me.xp, me.quests.length, Array.isArray(me.top)], [0, 3, true]);
assert.ok(!('key' in (me.top[0] ?? {})));
step('phòng chung hiện trong danh sách, xem được thành tích');

let made;
for (let i = 0; i < 12; i++) made = await post('tao', { key: key(1), cfg });
assert.deepEqual([made.status, made.why], [429, 'nhanh'], 'tạo phòng dồn dập thì bị chặn');
for (let i = 0; i < 31; i++) await (await open('ZZZZZ' + (2 + (i % 8)))).until('close');
assert.equal(await (await open('ZZZZZZ')).until('close'), 4007, 'dò mã thì bị chặn');
step('chặn tạo phòng dồn dập và dò mã');
console.log('tạo phòng ổn');
process.exit(0);
