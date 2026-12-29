/**
 * Phòng game bắn súng: mỗi phòng là một Durable Object giữ một trận trong bộ nhớ.
 * Luật chơi ở tran.js, bản đồ ở san.js, luật tạo phòng ở phong.js, danh sách phòng ở sanh.js, cấp độ ở bang.js.
 *
 * Có hai loại phòng: phòng chung (chung-1 đến chung-5) vào là đánh ngay, và phòng khách tự tạo có mã sáu ký tự,
 * bắt đầu bằng phòng chờ. Thiết lập của phòng tự tạo được lưu lại nên phòng vẫn còn sau khi máy chủ khởi động lại.
 *
 * Khách gửi {t:'vao', name, look, gun, key, skin} một lần, rồi {t:'di', p:[x, y, z, ngang, dọc]} khi đi,
 * {t:'ban', d:[ngang, dọc], at} khi bắn (`at` là giờ trong tin 'n' của khung hình đang vẽ), {t:'nap'} để nạp đạn,
 * {t:'chem', d, at} để chém, {t:'bom', d} để ném bom, {t:'sung', gun} để chọn súng cho lần hồi sinh sau.
 * {t:'mau', skin} để đổi màu súng.
 * Trong phòng tự tạo có thêm {t:'san', ok} báo sẵn sàng, và riêng chủ phòng: {t:'dau'} bắt đầu, {t:'cho'} về phòng chờ,
 * {t:'sua', cfg} sửa phòng, {t:'moi', n} mời một người ra.
 *
 * Nhận {t:'chao'} khi vào được trận, {t:'n', at, list:[[id, x, y, z, ngang, dọc, máu, dấu hiệu]]} 20 lần mỗi giây,
 * {t:'phong'} mỗi khi phòng tự tạo có thay đổi, {t:'thuong'} khi được cộng kinh nghiệm, và các tin của tran.js.
 *
 * Mã đóng kết nối: 4000 đứng yên quá lâu, 4003 hết chỗ, 4004 không có phòng, 4005 bị mời ra, 4006 chờ quá lâu,
 * 4007 nhập sai mã quá nhiều.
 */
import { DurableObject } from 'cloudflare:workers';
import { createHash } from 'node:crypto';
import { isLook, tidy } from './ten.js';
import { GUNS, MAPS } from './san.js';
import { isCode, isKey, QUICK, SEATS, SKINS, tidyRoom } from './phong.js';
import { Tran } from './tran.js';

/** Số phòng chung mở cùng lúc: chặn trên cho lượng máy chủ phải dùng. */
const ROOMS = 5;
const TICK = 50;
/** Nối vào mà không ghi tên thì sau chừng này bị đóng, để không giữ chỗ (ms). */
const WAIT = 5000;
/** Phòng chờ quá lâu mà chưa bắt đầu thì đóng; phòng trống thì giữ lại một lúc cho người rớt mạng quay về (ms). */
const LOBBY = 300e3;
const EMPTY = 60e3;
/** Nhịp báo tình hình cho sảnh (ms). */
const REPORT = 30e3;
/** Dù đổi liên tục cũng chỉ báo sảnh cách nhau chừng này: mỗi lần báo là một lượt gọi tính vào hạn mức (ms). */
const CALM = 2e3;
/**
 * Số tin nhận mỗi giây: đi 15, tiểu liên bắn 10 và báo chỗ đứng kèm theo 10, còn lại để dư. Quá mức thì bỏ qua, vì mạng khựng vài giây rồi tin dồn về
 * cùng lúc là chuyện thường; quá FLOOD mới là cố tình và bị đóng.
 */
const RATE = 60;
const FLOOD = 300;

const hash = (key) => createHash('sha256').update(key).digest('hex');
const sanh = (env) => env.SANH_GAME.getByName('sanh');
const bang = (env) => env.BANG_GAME.getByName('bang');
const ipOf = (req) => req.headers.get('CF-Connecting-IP') ?? '';

/** Trình duyệt không đọc được mã lỗi HTTP của WebSocket, nên mở rồi đóng với mã riêng. */
function refuse(code) {
  const { 0: client, 1: server } = new WebSocketPair();
  server.accept();
  server.close(code, 'khong vao duoc');
  return new Response(null, { status: 101, webSocket: client });
}

/** `?phong=` là mã phòng tự tạo hoặc tên phòng chung; để trống thì vào phòng chung đầu tiên còn chỗ. */
export async function enterGame(req, env) {
  const code = new URL(req.url).searchParams.get('phong') ?? '';
  const visit = (name, id) => {
    const to = new URL(req.url);
    to.search = '?phong=' + id;
    return env.PHONG_GAME.getByName(name).fetch(new Request(to, req));
  };
  const quick = /^chung-([1-5])$/.exec(code);
  if (!code || quick) {
    for (let i = quick ? +quick[1] : 1; i <= (quick ? +quick[1] : ROOMS); i++) {
      const res = await visit('phong-' + i, 'chung-' + i);
      if (res.status !== 503) return res;
    }
    return refuse(4003);
  }
  const ip = ipOf(req);
  if (!(await sanh(env).may(ip))) return refuse(4007);
  const res = isCode(code) ? await visit('rieng-' + code, code) : null;
  if (res?.status === 101) return res;
  if (res?.status === 503) return refuse(4003);
  await sanh(env).miss(ip);
  return refuse(4004);
}

/** Danh sách phòng, tạo phòng và thành tích. Đều là POST để trình duyệt luôn gửi kèm Origin. */
export async function gameApi(req, env, path) {
  const say = (body, status = 200) =>
    Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  if (Number(req.headers.get('Content-Length') ?? 0) > 1000) return say({ why: 'sai' }, 413);
  let m;
  try {
    const text = await req.text();
    m = text.length > 1000 ? null : JSON.parse(text);
  } catch {
    m = null;
  }
  if (typeof m !== 'object' || !m) return say({ why: 'sai' }, 400);
  if (path === '/api/game/phong') return say({ list: await sanh(env).list() });
  if (path === '/api/game/toi') return say(await bang(env).show(isKey(m.key) ? hash(m.key) : ''));
  if (path === '/api/game/tao') {
    if (!isKey(m.key)) return say({ why: 'sai' }, 400);
    const cfg = tidyRoom(m.cfg, MAPS.length);
    if (!cfg) return say({ why: tidy(m.cfg?.name) ? 'sai' : 'ten' }, 400);
    const r = await sanh(env).create(ipOf(req), hash(m.key), cfg);
    return say(r, r.code ? 200 : 429);
  }
  return say({ why: 'sai' }, 404);
}

export class PhongGame extends DurableObject {
  /** Mỗi kết nối: số trong phòng `n` (chưa ghi tên thì 0), id trong trận (đang chờ thì 0) và nhịp gửi tin. */
  lines = new Map();
  /** id trong trận -> kết nối. */
  seats = new Map();
  timer = 0;
  count = 0;
  /** Mã phòng để báo cho sảnh. */
  code = '';
  /** Phòng tự tạo: {code, cfg, boss, bans}; `boss` là bản băm mã của người tạo. Phòng chung thì để trống. */
  room = null;
  playing = true;
  /** `n` của chủ phòng, lúc bắt đầu chờ và lần báo sảnh gần nhất. */
  host = 0;
  since = 0;
  told = 0;
  /** Có thay đổi chưa báo sảnh. */
  news = false;

  constructor(ctx, env) {
    super(ctx, env);
    this.room = ctx.storage.kv.get('phong') ?? null;
    this.playing = !this.room;
    // phòng ngủ dậy là quên hết, nên bốc thăm bản đồ đầu để người chơi một mình không gặp mãi một cái
    this.game = this.match(QUICK);
  }
  match(cfg) {
    return new Tran(
      (m, id) => this.send(m, id),
      Math.random,
      Math.floor(Math.random() * MAPS.length),
      cfg,
      (list) => {
        this.save(list.map((r) => [this.seats.get(r.id), r]));
        this.report();
      },
    );
  }
  get cfg() {
    return this.room?.cfg ?? QUICK;
  }

  /** Sảnh gọi khi có người tạo phòng. */
  open(code, cfg, boss) {
    this.room = { code, cfg, boss, bans: [] };
    this.playing = false;
    this.keep();
    this.ctx.storage.setAlarm(Date.now() + EMPTY);
  }
  keep() {
    this.ctx.storage.kv.put('phong', this.room);
  }
  /** Phòng tự tạo trống quá lâu thì đóng hẳn. */
  async alarm() {
    if (this.lines.size || !this.room) return;
    const { code } = this.room;
    this.room = null;
    await this.ctx.storage.deleteAll();
    await sanh(this.env).close(code);
  }

  fetch(req) {
    const code = new URL(req.url).searchParams.get('phong') ?? '';
    if (!this.room && !code.startsWith('chung-'))
      return new Response('Không có phòng', { status: 404 });
    if (this.lines.size >= this.cfg.seats) return new Response('Đủ người', { status: 503 });
    this.code = code;
    const { 0: client, 1: server } = new WebSocketPair();
    // phòng có người thì đồng hồ luôn chạy, nên không cần kiểu kết nối ngủ được như sổ khách
    server.accept();
    this.lines.set(server, { n: 0, id: 0, since: Date.now(), at: 0, got: 0 });
    server.addEventListener('message', (e) => this.hear(server, e.data));
    server.addEventListener('close', () => this.drop(server));
    server.addEventListener('error', () => this.drop(server));
    this.timer ||= setInterval(() => this.tick(), TICK);
    return new Response(null, { status: 101, webSocket: client });
  }

  push(ws, msg) {
    try {
      ws?.send(msg);
    } catch {
      // khách vừa rời đi
    }
  }
  send(m, id) {
    const msg = JSON.stringify(m);
    for (const ws of id === undefined ? this.seats.values() : [this.seats.get(id)])
      this.push(ws, msg);
  }
  /** Những người đã ghi tên, theo thứ tự vào phòng. */
  members = () => [...this.lines].filter(([, w]) => w.n);

  /** Cho mọi người trong phòng tự tạo biết ai đang ở đây và thiết lập phòng. */
  tell() {
    this.report();
    if (!this.room) return;
    const list = this.members().map(([, w]) => ({
      n: w.n,
      id: w.id,
      name: w.name,
      look: w.look,
      ready: !!w.ready,
    }));
    const { code, cfg } = this.room;
    for (const [ws, w] of this.members())
      this.push(
        ws,
        JSON.stringify({
          t: 'phong',
          code,
          cfg,
          host: this.host,
          me: w.n,
          playing: this.playing,
          list,
        }),
      );
  }
  report() {
    const now = Date.now();
    // phòng vừa trống thì đồng hồ sắp tắt nên phải báo ngay, còn lại để tick báo sau
    this.news = this.lines.size > 0 && now - this.told < CALM;
    if (this.news) return;
    this.told = now;
    const { name, open, seats, mode } = this.cfg;
    const live = this.playing && this.seats.size;
    const job = sanh(this.env).report({
      code: this.code,
      quick: !this.room,
      name: this.room ? name : `${name} ${this.code.slice(-1)}`,
      open,
      seats,
      mode,
      n: this.members().length,
      map: live ? this.game.no : this.cfg.map,
      // đang chờ thì 0
      ends: live ? this.game.ends : 0,
    });
    this.ctx.waitUntil(job.catch(() => {}));
  }
  /** Ghi kinh nghiệm: danh sách [kết nối, kết quả]. */
  save(list) {
    const rows = [];
    const to = new Map();
    for (const [ws, r] of list) {
      const who = ws && (this.lines.get(ws) ?? ws.who);
      // mở hai cửa sổ cùng một trình duyệt thì chỉ tính một
      if (!who?.key || to.has(who.key)) continue;
      to.set(who.key, ws);
      rows.push({ key: who.key, name: who.name, r });
    }
    if (!rows.length) return;
    const job = bang(this.env)
      .record(rows, this.cfg.open)
      .then((all) => {
        for (const { key, ...m } of all)
          this.push(to.get(key), JSON.stringify({ t: 'thuong', ...m }));
      })
      .catch((e) => console.error('không ghi được kinh nghiệm', e));
    this.ctx.waitUntil(job);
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
    if (who.id) {
      const did = this.game.leave(who.id, Date.now());
      if (did && who.key && did.kills + did.bots)
        this.save([
          [
            { who, send() {} },
            { ...did, full: false, win: false },
          ],
        ]);
    }
    // chủ phòng rời đi thì người vào sớm nhất thay
    if (who.n === this.host) this.host = this.members()[0]?.[1].n ?? 0;
    if (who.n) this.tell();
    if (this.lines.size) return;
    clearInterval(this.timer);
    this.timer = 0;
    if (!this.room) return;
    this.playing = false;
    this.ctx.storage.setAlarm(Date.now() + EMPTY);
  }
  tick() {
    const now = Date.now();
    for (const [ws, who] of this.lines)
      if (!who.n && now - who.since > WAIT) this.drop(ws, 1008, 'cham');
    if (now - this.told > (this.news ? CALM : REPORT) && this.members().length) this.report();
    if (!this.playing) {
      if (this.members().length && now - this.since > LOBBY)
        for (const [ws] of [...this.lines]) this.drop(ws, 4006, 'cho lau');
      return;
    }
    if (!this.seats.size) return;
    for (const id of this.game.tick(now)) this.drop(this.seats.get(id), 4000, 'dung yen');
  }

  /** Cho một người vào trận đang chạy. */
  enter(ws, who) {
    const now = Date.now();
    const p = this.game.join(who.name, who.look, now, who.gun);
    if (!p) return this.drop(ws, 4003, 'het phong');
    who.id = p.id;
    this.seats.set(p.id, ws);
    this.game.hello(p, now);
    if (who.skin) this.game.paint(p.id, who.skin);
  }
  /** Màu súng đã chọn chỉ có tác dụng khi đủ cấp. */
  async dress(ws, who, skin) {
    if (!Number.isInteger(skin) || !SKINS[skin] || skin === (who.skin ?? 0)) return;
    if (skin && !who.key) return;
    const level = skin ? await bang(this.env).level(who.key) : 1;
    if (level < SKINS[skin].level || !this.lines.has(ws)) return;
    who.skin = skin;
    if (who.id) this.game.paint(who.id, skin);
  }

  hear(ws, raw) {
    const who = this.lines.get(ws);
    if (!who) return;
    const now = Date.now();
    if (now - who.at > 1000) Object.assign(who, { at: now, got: 0 });
    if (++who.got > FLOOD) return this.drop(ws, 1008, 'nhanh');
    if (who.got > RATE) return;
    if (typeof raw !== 'string' || raw.length > 300) return this.drop(ws, 1009, 'dai');
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return this.drop(ws, 1008, 'sai');
    }
    if (!who.n) return this.greet(ws, who, m, now);
    if (m?.t === 'sung') {
      if (GUNS[m.gun]) who.gun = m.gun;
      if (who.id) this.game.pick(who.id, m.gun);
      return;
    }
    if (m?.t === 'mau') {
      // mỗi lần đổi phải hỏi bảng cấp độ, nên chỉ nhận một lần mỗi giây
      if (now - (who.dyed ?? 0) < 1000) return;
      who.dyed = now;
      this.ctx.waitUntil(this.dress(ws, who, m.skin).catch(() => {}));
      return;
    }
    if (this.room && this.command(ws, who, m, now)) return;
    if (!who.id) return;
    if (m?.t === 'di') this.game.move(who.id, m.p, now);
    else if (m?.t === 'ban') this.game.fire(who.id, m.d, m.at, now);
    else if (m?.t === 'nap') this.game.reload(who.id, now);
    else if (m?.t === 'chem') this.game.stab(who.id, m.d, m.at, now);
    else if (m?.t === 'bom') this.game.bomb(who.id, m.d, now);
  }
  /** Tin đầu tiên: ghi tên. */
  greet(ws, who, m, now) {
    if (m?.t !== 'vao' || !isLook(m.look)) return this.drop(ws, 1008, 'sai');
    const key = isKey(m.key) ? hash(m.key) : '';
    const { room } = this;
    if (key && room?.bans.includes(key)) return this.drop(ws, 4005, 'moi ra');
    Object.assign(who, {
      n: ++this.count,
      // tên không dùng được thì vẫn cho chơi, chỉ không hiện tên đó
      name: tidy(m.name) ?? 'Khách',
      look: m.look,
      gun: GUNS[m.gun] ? m.gun : 0,
      key,
    });
    if (room) {
      // người tạo phòng quay lại thì nhận lại quyền
      const boss = this.members().some(([, w]) => w.n === this.host && w.key === room.boss);
      if (!this.host || (key === room.boss && !boss)) this.host = who.n;
      this.since = now;
    }
    if (this.playing) this.enter(ws, who);
    if (this.lines.has(ws)) this.tell();
    this.ctx.waitUntil(this.dress(ws, who, m.skin).catch(() => {}));
  }
  /** Lệnh của phòng tự tạo; trả về true nếu đã xử lý. Quyền chủ phòng kiểm tra ở đây. */
  command(ws, who, m, now) {
    if (m?.t === 'san') {
      const ok = m.ok === true;
      if (ok !== !!who.ready) {
        who.ready = ok;
        this.tell();
      }
      return true;
    }
    if (!['dau', 'cho', 'sua', 'moi'].includes(m?.t)) return false;
    if (who.n !== this.host) return true;
    if (m.t === 'dau' && !this.playing) {
      this.game = this.match(this.cfg);
      this.playing = true;
      for (const [w, o] of this.members()) this.enter(w, o);
      this.tell();
    } else if (m.t === 'cho' && this.playing) {
      this.halt(now);
      this.tell();
    } else if (m.t === 'sua' && !this.playing) {
      const cfg = tidyRoom(m.cfg, MAPS.length);
      if (!cfg) {
        this.push(ws, JSON.stringify({ t: 'loi', why: 'ten' }));
        return true;
      }
      // không để ai đang ngồi bị thừa ra
      cfg.seats = SEATS.find((s) => s >= Math.max(cfg.seats, this.lines.size));
      this.room.cfg = cfg;
      this.keep();
      this.tell();
    } else if (m.t === 'moi') {
      const [to, out] = this.members().find(([, w]) => w.n === m.n) ?? [];
      if (!to || out === who) return true;
      if (out.key && out.key !== this.room.boss && out.key !== who.key) {
        this.room.bans = [...this.room.bans, out.key].slice(-50);
        this.keep();
      }
      this.drop(to, 4005, 'moi ra');
    }
    return true;
  }
  /** Dừng trận, cả phòng về lại phòng chờ. */
  halt(now) {
    const left = [];
    for (const [ws, w] of this.members()) {
      if (w.id) left.push([ws, this.game.leave(w.id, now)]);
      Object.assign(w, { id: 0, ready: false });
    }
    this.seats.clear();
    this.playing = false;
    this.since = now;
    this.save(
      left
        .filter(([, r]) => r && r.kills + r.bots)
        .map(([ws, r]) => [ws, { ...r, full: false, win: false }]),
    );
  }
}
