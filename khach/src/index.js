/**
 * Sổ khách của Nhà của Tuấn: ghi tên khách vào nhà và báo ngay cho mọi người đang xem.
 *
 * Mỗi khách mở một WebSocket. Gửi {t:'vao', key, name, look} để ghi tên, {t:'chuc', wish, sign} để
 * lưu lời chúc và chữ ký; nhận {t:'so', ...} mỗi
 * khi danh sách đổi. Không lưu địa chỉ IP; `key` là mã ngẫu nhiên nằm trong trình duyệt của khách,
 * không gửi cho ai khác.
 *
 * Khách ở trong phòng gửi {t:'di', look, p:[x, y, z, hướng, ghế]} khi đi lại, p rỗng là ra khỏi phòng;
 * người khác nhận {t:'toi'} khi có người vào, {t:'di'} khi họ đi, {t:'roi'} khi họ rời. Vị trí không lưu lại.
 *
 * Chủ nhà gửi {t:'chu', key} khớp với khóa bí mật CHU_NHA (tạo bằng `npm run khoa`), rồi
 * {t:'xoa', id, all} để xóa lời chúc và chữ ký, hoặc xóa cả khách (all: true).
 */
import { DurableObject } from 'cloudflare:workers';
import { createHash, timingSafeEqual } from 'node:crypto';
import { enterGame, gameApi } from './game.js';
import { isLook, isSign, tidy, tidyWish } from './ten.js';

export { BangGame } from './bang.js';
export { PhongGame } from './game.js';
export { SanhGame } from './sanh.js';

const HOSTS = /^(www\.)?tuanmentor\.com$|^localhost$|^127\.0\.0\.1$/;
/** Số khách gửi về cho trang, và số khách giữ lại trong sổ. */
const SHOW = 30;
const KEEP = 500;
/** Số nhân vật cùng hiện trong phòng, và số lần báo vị trí tối đa mỗi giây của một khách. */
const ROOM = 30;
const RATE = 15;
const isPlace = (p) =>
  Array.isArray(p) &&
  p.length === 5 &&
  p.every((v) => Number.isFinite(v) && Math.abs(v) < 20) &&
  Number.isInteger(p[4]);
const HALF_HOUR = 30 * 60e3;
const hash = (s) => createHash('sha256').update(s).digest();

export default {
  fetch(req, env) {
    let from = '';
    try {
      from = new URL(req.headers.get('Origin') ?? '').hostname;
    } catch {
      // không có Origin: không phải trình duyệt mở từ trang này
    }
    if (!HOSTS.test(from)) return new Response('Không được phép', { status: 403 });
    const { pathname } = new URL(req.url);
    if (req.method === 'POST' && pathname.startsWith('/api/game/'))
      return gameApi(req, env, pathname);
    if (req.headers.get('Upgrade') !== 'websocket')
      return new Response('Cần WebSocket', { status: 426 });
    if (pathname === '/api/game') return enterGame(req, env);
    return env.SO_KHACH.getByName('nha').fetch(req);
  },
};

export class SoKhach extends DurableObject {
  /** Số lần ghi tên gần đây của từng địa chỉ, chỉ nằm trong bộ nhớ tạm. */
  recent = new Map();
  /** Nhịp báo vị trí của từng kết nối. */
  beat = new WeakMap();

  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS khach(
      id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT UNIQUE, name TEXT, look TEXT, at INTEGER,
      wish TEXT NOT NULL DEFAULT '', sign TEXT NOT NULL DEFAULT '')`);
    // tổng số khách từng ghé, trừ những người chủ nhà đã xóa
    this.kv = ctx.storage.kv;
    if (this.kv.get('tong') === undefined)
      this.kv.put('tong', this.sql.exec('SELECT COUNT(*) AS n FROM khach').one().n);
    this.sql.exec('CREATE INDEX IF NOT EXISTS theo_gio ON khach(at)');
    // giữ kết nối sống mà không phải đánh thức sổ
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  fetch(req) {
    if (this.ctx.getWebSockets().length > 2000) return new Response('Đông khách', { status: 503 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    // `c` là tên tạm của kết nối, để phân biệt cả khi một người mở hai cửa sổ
    const c = crypto.randomUUID().slice(0, 8);
    server.serializeAttachment({ c, ip: req.headers.get('CF-Connecting-IP') ?? '' });
    server.send(this.book());
    server.send(JSON.stringify({ t: 'phong', list: this.room().map(this.face) }));
    return new Response(null, { status: 101, webSocket: client });
  }

  /** Toàn bộ những gì bảng điện tử cần. */
  book(gone) {
    const here = new Set();
    for (const ws of this.ctx.getWebSockets())
      if (ws !== gone) here.add(ws.deserializeAttachment()?.id);
    here.delete(undefined);
    const list = this.sql
      .exec(
        'SELECT id, name, look, at, wish, sign FROM khach ORDER BY at DESC, id DESC LIMIT ?',
        SHOW,
      )
      .toArray()
      .map((r) => ({ ...r, look: JSON.parse(r.look), on: here.has(r.id) }));
    const total = this.kv.get('tong');
    return JSON.stringify({ t: 'so', now: Date.now(), total, here: here.size, list });
  }
  tell(gone) {
    const msg = this.book(gone);
    for (const ws of this.ctx.getWebSockets())
      if (ws !== gone)
        try {
          ws.send(msg);
        } catch {
          // khách vừa rời đi
        }
  }
  /** Những người đang có mặt trong phòng. */
  room = () =>
    this.ctx
      .getWebSockets()
      .map((ws) => ws.deserializeAttachment())
      .filter((w) => w?.p);
  face = ({ c, name, look, p }) => ({ c, name: name ?? '', look, p });
  /** Báo cho mọi người trừ `ws`. */
  cast(ws, m) {
    const msg = JSON.stringify(m);
    for (const w of this.ctx.getWebSockets())
      if (w !== ws)
        try {
          w.send(msg);
        } catch {
          // khách vừa rời đi
        }
  }
  move(ws, m, no) {
    const now = Date.now();
    const b = this.beat.get(ws) ?? { at: now, n: 0 };
    if (now - b.at > 1000) Object.assign(b, { at: now, n: 0 });
    this.beat.set(ws, b);
    const who = ws.deserializeAttachment();
    if (m.p === null) {
      if (!who.p) return;
      ws.serializeAttachment({ ...who, p: undefined });
      return this.cast(ws, { t: 'roi', c: who.c });
    }
    if (++b.n > RATE) return;
    if (!isPlace(m.p) || !isLook(m.look)) return no('sai');
    if (!who.p && this.room().length >= ROOM) return;
    const next = { ...who, look: m.look, p: m.p };
    ws.serializeAttachment(next);
    const same = who.p && who.look.join() === m.look.join();
    this.cast(ws, same ? { t: 'di', c: who.c, p: m.p } : { t: 'toi', ...this.face(next) });
  }
  /** Mỗi địa chỉ ghi tên mới hoặc đổi tên tối đa 8 lần trong 10 phút. */
  busy(ip) {
    const now = Date.now();
    if (this.recent.size > 5000) this.recent.clear();
    const list = (this.recent.get(ip) ?? []).filter((t) => now - t < 600e3);
    if (list.length >= 8) return true;
    this.recent.set(ip, [...list, now]);
    return false;
  }

  webSocketMessage(ws, raw) {
    let m;
    const no = (why) => ws.send(JSON.stringify({ t: 'loi', of: m?.t, why }));
    if (typeof raw !== 'string' || raw.length > 1500) return ws.close(1009, 'dài quá');
    try {
      m = JSON.parse(raw);
    } catch {
      return no('sai');
    }
    if (m?.t === 'chuc') return this.wish(ws, m, no);
    if (m?.t === 'di') return this.move(ws, m, no);
    if (m?.t === 'chu') return this.owner(ws, m, no);
    if (m?.t === 'xoa') return this.remove(ws, m, no);
    if (m?.t !== 'vao') return no('sai');
    const { key, look } = m;
    if (!/^[\w-]{20,40}$/.test(key) || !isLook(look)) return no('sai');
    const name = tidy(m.name);
    if (!name) return no('ten');

    const now = Date.now();
    const was = this.sql
      .exec('SELECT id, name, look, at FROM khach WHERE key = ?', key)
      .toArray()[0];
    const dress = JSON.stringify(look);
    const same = was && was.name === name && was.look === dress;
    const who = ws.deserializeAttachment();
    // mất mạng rồi nối lại, hoặc tải lại trang: không tính là lượt ghé mới
    if (!same && this.busy(who.ip)) return no('nhanh');
    if (!was) {
      this.sql.exec(
        'INSERT INTO khach(key, name, look, at) VALUES(?,?,?,?)',
        key,
        name,
        dress,
        now,
      );
      this.kv.put('tong', this.kv.get('tong') + 1);
      this.sql.exec('DELETE FROM khach WHERE id <= (SELECT MAX(id) FROM khach) - ?', KEEP);
    } else if (!same || now - was.at > HALF_HOUR)
      this.sql.exec('UPDATE khach SET name=?, look=?, at=? WHERE id=?', name, dress, now, was.id);
    const { id } = this.sql.exec('SELECT id FROM khach WHERE key = ?', key).one();
    const next = { ...who, id, name };
    ws.serializeAttachment(next);
    if (who.p && who.name !== name) this.cast(ws, { t: 'toi', ...this.face(next) });
    ws.send(JSON.stringify({ t: 'moi', id, name }));
    this.tell();
  }

  wish(ws, m, no) {
    const { id, ip } = ws.deserializeAttachment();
    if (!id || !isSign(m.sign)) return no('sai');
    const wish = tidyWish(m.wish);
    if (wish === null) return no('chuc');
    if (this.busy('chuc ' + ip)) return no('nhanh');
    this.sql.exec('UPDATE khach SET wish=?, sign=? WHERE id=?', wish, m.sign, id);
    ws.send(JSON.stringify({ t: 'luu' }));
    this.tell();
  }

  /** Nhận chủ nhà: khóa phải khớp CHU_NHA. Thử sai nhiều lần thì bị chặn. */
  owner(ws, m, no) {
    const real = this.env.CHU_NHA ?? '';
    const who = ws.deserializeAttachment();
    const ok =
      real.length >= 32 &&
      typeof m.key === 'string' &&
      timingSafeEqual(hash(m.key), hash(real)) &&
      (this.recent.get('chu ' + who.ip)?.length ?? 0) < 8;
    if (!ok) {
      this.busy('chu ' + who.ip);
      return no('sai');
    }
    ws.serializeAttachment({ ...who, owner: true });
    ws.send(JSON.stringify({ t: 'chu' }));
  }
  remove(ws, m, no) {
    if (!ws.deserializeAttachment().owner || !Number.isInteger(m.id)) return no('sai');
    if (m.all === true) {
      const { rowsWritten } = this.sql.exec('DELETE FROM khach WHERE id = ?', m.id);
      if (rowsWritten) this.kv.put('tong', Math.max(0, this.kv.get('tong') - 1));
      // người đó còn mở trang thì không tính là đang ở trong nhà nữa
      for (const w of this.ctx.getWebSockets()) {
        const { id, name: _, ...rest } = w.deserializeAttachment() ?? {};
        if (id !== m.id) continue;
        w.serializeAttachment(rest);
        if (rest.p) this.cast(w, { t: 'toi', ...this.face(rest) });
      }
    } else this.sql.exec("UPDATE khach SET wish='', sign='' WHERE id = ?", m.id);
    this.tell();
  }

  webSocketClose(ws) {
    const who = ws.deserializeAttachment();
    if (who?.p) this.cast(ws, { t: 'roi', c: who.c });
    if (who?.id) this.tell(ws);
  }
  webSocketError(ws) {
    this.webSocketClose(ws);
  }
}
