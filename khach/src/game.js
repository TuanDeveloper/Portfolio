/**
 * Phòng game bắn súng: mỗi phòng là một Durable Object giữ một trận trong bộ nhớ, không lưu gì lại.
 * Luật chơi ở tran.js, bản đồ ở san.js; file này chỉ lo kết nối.
 *
 * Khách gửi {t:'vao', name, look, gun} một lần, rồi {t:'di', p:[x, y, z, ngang, dọc]} khi đi,
 * {t:'ban', d:[ngang, dọc], at} khi bắn (`at` là giờ trong tin 'n' của khung hình đang vẽ), {t:'nap'} để nạp đạn,
 * {t:'chem', d, at} để chém, {t:'bom', d} để ném bom, {t:'sung', gun} để chọn súng cho lần hồi sinh sau.
 *
 * Nhận {t:'chao'} khi vào được, {t:'n', at, list:[[id, x, y, z, ngang, dọc, máu, đang được che]]} 20 lần mỗi giây,
 * {t:'ve', p} khi bị kéo về chỗ cũ, và 'vao', 'roi', 'song', 'ban', 'trung', 'ha', 'diem', 'tran', 'nap', 'chem', 'bom', 'no', 'mau' theo diễn biến.
 * Tin 'chao' và 'tran' có `map` là số thứ tự trong MAPS.
 * Bị đóng kết nối với mã 4000 là đứng yên quá lâu, 4003 là hết phòng.
 */
import { DurableObject } from 'cloudflare:workers';
import { isLook, tidy } from './ten.js';
import { MAPS } from './san.js';
import { RULES, Tran } from './tran.js';

/** Số phòng mở cùng lúc: chặn trên cho lượng máy chủ phải dùng. */
const ROOMS = 5;
const TICK = 50;
/** Nối vào mà không ghi tên thì sau chừng này bị đóng, để không giữ chỗ (ms). */
const WAIT = 5000;
/**
 * Số tin nhận mỗi giây: đi 15, tiểu liên bắn 10 và báo chỗ đứng kèm theo 10, còn lại để dư. Quá mức thì bỏ qua, vì mạng khựng vài giây rồi tin dồn về
 * cùng lúc là chuyện thường; quá FLOOD mới là cố tình và bị đóng.
 */
const RATE = 60;
const FLOOD = 300;

/** Đưa khách vào phòng đầu tiên còn chỗ, để mọi người gặp nhau. */
export async function enterGame(req, env) {
  for (let i = 1; i <= ROOMS; i++) {
    const res = await env.PHONG_GAME.getByName('phong-' + i).fetch(req);
    if (res.status !== 503) return res;
  }
  // trình duyệt không đọc được mã lỗi HTTP của WebSocket, nên mở rồi đóng với mã riêng
  const { 0: client, 1: server } = new WebSocketPair();
  server.accept();
  server.close(4003, 'het phong');
  return new Response(null, { status: 101, webSocket: client });
}

export class PhongGame extends DurableObject {
  /** Mỗi kết nối: id trong trận (chưa ghi tên thì trống) và nhịp gửi tin. */
  lines = new Map();
  /** id trong trận -> kết nối. */
  seats = new Map();
  timer = 0;
  /** Phòng ngủ dậy là quên hết, nên bốc thăm bản đồ đầu để người chơi một mình không gặp mãi một cái. */
  game = new Tran(
    (m, id) => this.send(m, id),
    Math.random,
    Math.floor(Math.random() * MAPS.length),
  );

  fetch() {
    if (this.lines.size >= RULES.seats) return new Response('Đủ người', { status: 503 });
    const { 0: client, 1: server } = new WebSocketPair();
    // phòng có người thì đồng hồ luôn chạy, nên không cần kiểu kết nối ngủ được như sổ khách
    server.accept();
    this.lines.set(server, { id: 0, since: Date.now(), at: 0, n: 0 });
    server.addEventListener('message', (e) => this.hear(server, e.data));
    server.addEventListener('close', () => this.drop(server));
    server.addEventListener('error', () => this.drop(server));
    this.timer ||= setInterval(() => this.tick(), TICK);
    return new Response(null, { status: 101, webSocket: client });
  }

  send(m, id) {
    const msg = JSON.stringify(m);
    const list = id === undefined ? this.seats.values() : [this.seats.get(id)];
    for (const ws of list)
      try {
        ws?.send(msg);
      } catch {
        // khách vừa rời đi
      }
  }
  /** Bỏ một kết nối; người cuối cùng ra thì tắt đồng hồ để phòng nghỉ. */
  drop(ws, code = 1000, why = '') {
    const who = this.lines.get(ws);
    if (!who) return;
    this.lines.delete(ws);
    this.seats.delete(who.id);
    try {
      ws.close(code, why);
    } catch {
      // đã đóng
    }
    if (who.id) this.game.leave(who.id, Date.now());
    if (this.lines.size) return;
    clearInterval(this.timer);
    this.timer = 0;
  }
  tick() {
    const now = Date.now();
    for (const [ws, who] of this.lines)
      if (!who.id && now - who.since > WAIT) this.drop(ws, 1008, 'cham');
    if (!this.seats.size) return;
    for (const id of this.game.tick(now)) this.drop(this.seats.get(id), 4000, 'dung yen');
  }

  hear(ws, raw) {
    const who = this.lines.get(ws);
    if (!who) return;
    const now = Date.now();
    if (now - who.at > 1000) Object.assign(who, { at: now, n: 0 });
    if (++who.n > FLOOD) return this.drop(ws, 1008, 'nhanh');
    if (who.n > RATE) return;
    if (typeof raw !== 'string' || raw.length > 300) return this.drop(ws, 1009, 'dai');
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return this.drop(ws, 1008, 'sai');
    }
    if (who.id) {
      if (m?.t === 'di') this.game.move(who.id, m.p, now);
      else if (m?.t === 'ban') this.game.fire(who.id, m.d, m.at, now);
      else if (m?.t === 'nap') this.game.reload(who.id, now);
      else if (m?.t === 'chem') this.game.stab(who.id, m.d, m.at, now);
      else if (m?.t === 'bom') this.game.bomb(who.id, m.d, now);
      else if (m?.t === 'sung') this.game.pick(who.id, m.gun);
      return;
    }
    if (m?.t !== 'vao' || !isLook(m.look)) return this.drop(ws, 1008, 'sai');
    // tên không dùng được thì vẫn cho chơi, chỉ không hiện tên đó
    const p = this.game.join(tidy(m.name) ?? 'Khách', m.look, now, m.gun);
    if (!p) return this.drop(ws, 4003, 'het phong');
    who.id = p.id;
    this.seats.set(p.id, ws);
    this.game.hello(p, now);
  }
}
