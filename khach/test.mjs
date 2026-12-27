/** Thử sổ khách: chạy `npm run dev` ở cửa sổ khác rồi `npm test`. */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isSign, tidy, tidyWish } from './src/ten.js';

for (const s of [
  'Nam',
  'Nguyễn Thị Ánh',
  'Lê Đủ',
  'Các Lon',
  'Mr. T',
  'Anh Dũng 99',
  "O'Neil",
  'Như Ngọc',
])
  assert.ok(tidy(s), s);
for (const s of [
  '',
  'A',
  '   ',
  '0868256755',
  'web.com',
  'a'.repeat(21),
  '<b>x</b>',
  'thằng lồn',
  'đ.m',
  '12',
  'www nha',
])
  assert.equal(tidy(s), null, s);
assert.equal(tidy('  Bảo   An '), 'Bảo An');

for (const s of [
  '',
  'Chúc anh Tuấn nhiều sức khỏe!',
  'Nhà đẹp quá 😍, 10 điểm',
  'Các bạn đủ giỏi rồi. Vui lắm',
])
  assert.equal(tidyWish(s), s);
for (const s of [
  'a'.repeat(81),
  'gọi 0868 256 755',
  'vào abc.com nhé',
  'http://x',
  'đồ lồn!',
  '<i>a',
])
  assert.equal(tidyWish(s), null, s);
assert.ok(isSign('00001a2b.00aa'));
assert.ok(!isSign('0000<') && !isSign('0000'.repeat(300)));

const URL_ = process.env.KHACH ?? 'ws://localhost:8787/api/khach';
const open = async () => {
  const ws = new WebSocket(URL_, { headers: { Origin: 'http://localhost:4330' } });
  const got = [];
  ws.onmessage = (e) => got.push(e.data === 'pong' ? 'pong' : JSON.parse(e.data));
  await new Promise(
    (ok, no) => ((ws.onopen = ok), (ws.onerror = () => no(new Error('không nối được')))),
  );
  const until = async (f) => {
    for (let i = 0; i < 60; i++) {
      const m = got.findLast(f);
      if (m) return m;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error('chờ quá lâu: ' + f);
  };
  return { ws, got, until, say: (m) => ws.send(JSON.stringify(m)) };
};
const a = await open();
const b = await open();
const first = await a.until((m) => m.t === 'so');
const key = randomUUID();
b.say({ t: 'vao', key, name: 'Bảo An', look: [1, 2, 3, 0] });
const me = await b.until((m) => m.t === 'moi');
const seen = await a.until((m) => m.t === 'so' && m.list[0]?.id === me.id);
assert.deepEqual(
  [seen.list[0].name, seen.list[0].on, seen.total],
  ['Bảo An', true, first.total + 1],
);
assert.ok(!JSON.stringify(seen).includes(key), 'không được lộ mã khách');
// ghi lại cùng tên: không thành khách mới
b.say({ t: 'vao', key, name: 'Bảo An', look: [1, 2, 3, 0] });
await new Promise((r) => setTimeout(r, 300));
assert.equal((await a.until((m) => m.t === 'so')).total, first.total + 1);
for (const [bad, why] of [
  [{ t: 'vao', key, name: 'đéo', look: [0, 0, 0, 0] }, 'ten'],
  [{ t: 'vao', key, name: 'An', look: [9, 0, 0, 0] }, 'sai'],
  [{ t: 'vao', key: 'x', name: 'An', look: [0, 0, 0, 0] }, 'sai'],
]) {
  b.got.length = 0;
  b.say(bad);
  assert.equal((await b.until((m) => m.t === 'loi')).why, why);
}
b.say({ t: 'chuc', wish: 'Chúc nhà mới vui vẻ', sign: '00001a2b.00aa0b0c' });
await b.until((m) => m.t === 'luu');
await a.until((m) => m.t === 'so' && m.list[0]?.wish === 'Chúc nhà mới vui vẻ' && m.list[0].sign);
a.say({ t: 'chuc', wish: 'chưa ghi tên', sign: '' });
assert.equal((await a.until((m) => m.t === 'loi')).why, 'sai');
// đi lại trong phòng: người khác thấy, người ra thì biến mất, vị trí sai thì bị từ chối
b.say({ t: 'di', look: [1, 2, 3, 0], p: [1, 0, 2, 0, 0] });
const seenB = await a.until((m) => m.t === 'toi' && m.name === 'Bảo An');
b.say({ t: 'di', look: [1, 2, 3, 0], p: [2, 0, 2, 0, 1] });
await a.until((m) => m.t === 'di' && m.c === seenB.c && m.p[0] === 2 && m.p[4] === 1);
const late = await open();
assert.equal((await late.until((m) => m.t === 'phong')).list.find((p) => p.c === seenB.c).p[0], 2);
late.ws.close();
b.say({ t: 'di', look: [1, 2, 3, 0], p: [999, 0, 2, 0, 0] });
assert.equal((await b.until((m) => m.t === 'loi' && m.of === 'di')).why, 'sai');
b.say({ t: 'di', p: null });
await a.until((m) => m.t === 'roi' && m.c === seenB.c);
b.ws.send('ping');
await b.until((m) => m === 'pong');
b.ws.close();
await a.until((m) => m.t === 'so' && m.list[0]?.id === me.id && !m.list[0].on);
// ghi tên dồn dập thì bị chặn
a.got.length = 0;
for (let i = 0; i < 9; i++)
  a.say({ t: 'vao', key: randomUUID(), name: 'Dồn dập', look: [0, 0, 0, 0] });
assert.equal((await a.until((m) => m.t === 'loi')).why, 'nhanh');
a.ws.close();

// chủ nhà: khóa sai thì không xóa được, khóa đúng thì xóa lời chúc rồi xóa khách
const c = await open();
c.say({ t: 'xoa', id: me.id, all: true });
assert.equal((await c.until((m) => m.t === 'loi')).of, 'xoa');
c.say({ t: 'chu', key: 'x'.repeat(48) });
await c.until((m) => m.t === 'loi' && m.of === 'chu');
if (process.env.CHU_NHA) {
  const { total } = await c.until((m) => m.t === 'so');
  c.say({ t: 'chu', key: process.env.CHU_NHA });
  await c.until((m) => m.t === 'chu');
  c.say({ t: 'xoa', id: me.id });
  await c.until((m) => m.t === 'so' && m.list.some((p) => p.id === me.id && !p.wish && !p.sign));
  c.say({ t: 'xoa', id: me.id, all: true });
  const end = await c.until((m) => m.t === 'so' && !m.list.some((p) => p.id === me.id));
  assert.equal(end.total, total - 1);
}
c.ws.close();
if (URL_.startsWith('ws:')) {
  const http = URL_.replace('ws', 'http');
  assert.equal((await fetch(http)).status, 403);
  assert.equal((await fetch(http, { headers: { Origin: 'https://ke-xau.com' } })).status, 403);
}
console.log('ổn');
process.exit(0);
